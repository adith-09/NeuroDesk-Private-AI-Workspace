"""
NeuroDesk API server (FastAPI).

Run:  python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
Docs: http://127.0.0.1:8000/docs

Requires a local Ollama server with the models in settings (default llama3.2:3b and
nomic-embed-text). If Ollama is down, AI endpoints answer 503 with a clear message
and everything else keeps working.
"""
import json
import os
import shutil
import threading
import time
import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel

import llm
import rag_engine
from ai_service import ai_service
from code_runner import execute_user_code, run_live_gemm_benchmark
from context_engine import context_engine
from database import DATA_DIR, get_connection, init_db
from desktop_scanner import scan_real_desktop_windows
from knowledge_graph import knowledge_graph_service
from memory_service import memory_service
from rag_engine import extract_text_from_file
from sample_data import seed_sample_data

app = FastAPI(
    title="NeuroDesk Backend API",
    description="Private, on-device AI workspace. All AI runs locally through Ollama.",
    version="2.0.0",
)

# Only the NeuroDesk UI may call this API from a browser. This matters because
# /api/coding/execute runs Python code: with "*" any website you visit could call it.
ALLOWED_ORIGINS = os.environ.get(
    "NEURODESK_ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
).split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = os.path.join(DATA_DIR, "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
MAX_UPLOAD_BYTES = 25 * 1024 * 1024
ALLOWED_EXTS = {"pdf", "docx", "pptx", "txt", "md", "markdown", "csv", "json", "py", "js", "ts"}


@app.exception_handler(llm.LLMUnavailable)
def llm_unavailable_handler(_: Request, exc: llm.LLMUnavailable):
    """Any endpoint that needs the model returns a clear 503 instead of a crash."""
    return JSONResponse(status_code=503, content={"detail": str(exc), "ai_offline": True})


# ==================== BACKGROUND AI JOBS ====================
# Documents that were seeded or uploaded while Ollama was off have no real AI analysis
# yet (ai_generated = 0). This worker analyses + indexes them when the model is available.

job_state: Dict[str, Any] = {"running": False, "current": None, "done": 0, "total": 0, "error": None}
job_lock = threading.Lock()


def process_document(doc_id: str, with_study: bool = True) -> None:
    conn = get_connection()
    row = conn.execute("SELECT id, filename, raw_text FROM documents WHERE id = ?", (doc_id,)).fetchone()
    conn.close()
    if not row:
        return
    text = row["raw_text"] or ""
    insights = ai_service.analyze_document(row["filename"], text)
    rag_engine.index_text("document", doc_id, text)

    conn = get_connection()
    conn.execute(
        """UPDATE documents SET summary = ?, key_points_json = ?, study_notes = ?, topics_json = ?,
                  ai_generated = 1 WHERE id = ?""",
        (insights["summary"], json.dumps(insights["key_points"]), insights["study_notes"],
         json.dumps(insights["topics"]), doc_id),
    )
    conn.commit()
    conn.close()
    if with_study:
        generate_study_materials(doc_id)


def generate_study_materials(doc_id: str) -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT filename, raw_text FROM documents WHERE id = ?", (doc_id,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Document not found")
    flashcards = ai_service.generate_flashcards(row["filename"], row["raw_text"] or "")
    quiz = ai_service.generate_quiz(row["filename"], row["raw_text"] or "")
    conn = get_connection()
    conn.execute("DELETE FROM study_materials WHERE document_id = ?", (doc_id,))
    for kind, content in (("flashcards", flashcards), ("quiz", quiz)):
        conn.execute(
            """INSERT INTO study_materials (id, document_id, material_type, content_json, created_at)
               VALUES (?, ?, ?, ?, datetime('now'))""",
            (f"sm-{uuid.uuid4().hex[:8]}", doc_id, kind, json.dumps(content)),
        )
    conn.commit()
    conn.close()
    return {"flashcards": flashcards, "quiz": quiz}


def run_pending_ai_jobs() -> None:
    if not job_lock.acquire(blocking=False):
        return  # already running
    try:
        # Wait (up to 30 min) for Ollama and the models: in Docker the backend can start
        # while the ollama-pull container is still downloading them.
        deadline = time.time() + 30 * 60
        while True:
            st = llm.status()
            if st["online"] and st["chat_model_ready"] and st["embed_model_ready"]:
                break
            job_state["error"] = st["error"] or "Waiting for models to finish downloading…"
            if time.time() > deadline:
                return
            time.sleep(10)
        conn = get_connection()
        pending = [r["id"] for r in conn.execute("SELECT id FROM documents WHERE COALESCE(ai_generated,0) = 0").fetchall()]
        conn.close()
        job_state.update(running=True, done=0, total=len(pending), error=None)
        for doc_id in pending:
            job_state["current"] = doc_id
            try:
                process_document(doc_id)
            except Exception as e:  # keep going with the other documents
                job_state["error"] = f"{doc_id}: {e}"
            job_state["done"] += 1
        memory_service.ensure_indexed(memory_service._all())
    except Exception as e:
        job_state["error"] = str(e)
    finally:
        job_state.update(running=False, current=None)
        job_lock.release()


def start_background_jobs():
    threading.Thread(target=run_pending_ai_jobs, daemon=True).start()


@app.on_event("startup")
def startup_event():
    init_db()
    conn = get_connection()
    count = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
    conn.close()
    if count == 0:
        seed_sample_data()
    start_background_jobs()


# ==================== AI ENGINE STATUS ====================

@app.get("/api/ai/status")
def ai_status():
    st = llm.status()
    st["background_job"] = job_state
    st["usage"] = llm.usage_stats()
    return st


@app.post("/api/ai/process-pending")
def ai_process_pending():
    """Analyse any documents that don't have real AI output yet (runs in background)."""
    start_background_jobs()
    return {"status": "started", "job": job_state}


@app.get("/api/ai/model")
def ai_model_details():
    return ai_service.get_model_inspector()


# ==================== 1. DASHBOARD & TELEMETRY ====================

@app.get("/api/dashboard")
def get_dashboard_data():
    telemetry = ai_service.get_telemetry()
    context = context_engine.get_active_context()

    conn = get_connection()
    recent_docs = [dict(r) for r in conn.execute(
        "SELECT id, filename, file_type, file_size, summary, upload_date FROM documents ORDER BY upload_date DESC LIMIT 6").fetchall()]
    recent_projects = [dict(r) for r in conn.execute(
        "SELECT id, title, created_at FROM research_projects ORDER BY created_at DESC LIMIT 3").fetchall()]
    total_memories = conn.execute("SELECT COUNT(*) FROM memories").fetchone()[0]
    total_docs = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
    total_chunks = conn.execute("SELECT COUNT(*) FROM chunks").fetchone()[0]
    conn.close()

    usage = telemetry["usage"]
    productivity = {
        "documents_indexed": total_docs,
        "vector_chunks": total_chunks,
        "ai_calls": usage["total_calls"],
        "on_device_tokens_generated": usage["total_output_tokens"],
        "avg_tokens_per_sec": usage["avg_tokens_per_sec"],
        "cloud_data_sent_bytes": 0,  # true by construction: the model is on localhost
    }

    return {
        "telemetry": telemetry,
        "active_workspace": context["workspace"],
        "active_items_count": context["active_items_count"],
        "active_items": context["items"][:4],
        "proactive_suggestions": context["proactive_suggestions"],
        "productivity": productivity,
        "recent_documents": recent_docs,
        "recent_projects": recent_projects,
        "total_memories": total_memories,
    }


@app.get("/api/npu/telemetry")
@app.get("/api/telemetry")
def get_telemetry():
    return ai_service.get_telemetry()


# ==================== 2. CONTEXT ENGINE ====================

@app.get("/api/context")
def get_context():
    return context_engine.get_active_context()


class ContextToggleRequest(BaseModel):
    item_id: str
    is_active: bool


@app.post("/api/context/toggle")
def toggle_context_item(req: ContextToggleRequest):
    context_engine.switch_active_context(req.item_id, req.is_active)
    return {"status": "success", "item_id": req.item_id, "is_active": req.is_active}


class ContextSimulateRequest(BaseModel):
    app_name: str
    window_title: str
    file_path: str
    document_type: str
    content_preview: str


@app.post("/api/context/simulate-switch")
def simulate_context_switch(req: ContextSimulateRequest):
    item_id = context_engine.add_context_item(
        req.app_name, req.window_title, req.file_path, req.document_type, req.content_preview
    )
    return {"status": "success", "item_id": item_id, "context": context_engine.get_active_context()}


@app.post("/api/context/scan-desktop")
def scan_desktop_context():
    """Scans the real windows open on this Windows PC and adds them to the context."""
    real_apps = scan_real_desktop_windows()
    if real_apps:
        conn = get_connection()
        conn.execute("DELETE FROM context_items WHERE id LIKE 'real-app-%'")
        for idx, a in enumerate(real_apps[:6]):
            conn.execute(
                """INSERT OR REPLACE INTO context_items (id, workspace_id, app_name, window_title, file_path,
                   document_type, content_preview, is_active, last_updated)
                   VALUES (?, 'ws-1', ?, ?, '', ?, ?, 1, datetime('now'))""",
                (f"real-app-{idx + 1}", a["process_name"], a["window_title"], a["document_type"], a["content_preview"]),
            )
        conn.commit()
        conn.close()
    return {"status": "success", "detected_count": len(real_apps), "apps": real_apps,
            "context": context_engine.get_active_context()}


# ==================== 3. DOCUMENTS ====================

def _doc_row_to_dict(r) -> Dict[str, Any]:
    d = dict(r)
    d["key_points"] = json.loads(d.pop("key_points_json", None) or "[]")
    d["topics"] = json.loads(d.pop("topics_json", None) or "[]")
    return d


@app.get("/api/documents")
def list_documents():
    conn = get_connection()
    rows = conn.execute(
        """SELECT id, filename, file_type, file_size, summary, key_points_json, topics_json, ai_generated, upload_date
           FROM documents ORDER BY upload_date DESC""").fetchall()
    conn.close()
    return [_doc_row_to_dict(r) for r in rows]


@app.get("/api/documents/{doc_id}")
def get_document(doc_id: str):
    conn = get_connection()
    doc_row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
    if not doc_row:
        conn.close()
        raise HTTPException(status_code=404, detail="Document not found")
    doc = _doc_row_to_dict(doc_row)
    flashcards, quiz = [], []
    for m in conn.execute("SELECT material_type, content_json FROM study_materials WHERE document_id = ?", (doc_id,)).fetchall():
        if m["material_type"] == "flashcards":
            flashcards = json.loads(m["content_json"])
        elif m["material_type"] == "quiz":
            quiz = json.loads(m["content_json"])
    conn.close()
    # No on-the-fly generation here: that is slow, so the UI calls /study explicitly.
    return {"document": doc, "flashcards": flashcards, "quiz": quiz}


@app.post("/api/documents/upload")
async def upload_document(file: UploadFile = File(...)):
    filename = os.path.basename(file.filename or "document.txt")
    ext = os.path.splitext(filename)[1].replace(".", "").lower()
    if ext not in ALLOWED_EXTS:
        raise HTTPException(status_code=400, detail=f"Unsupported file type .{ext}")

    doc_id = f"doc-{uuid.uuid4().hex[:8]}"
    save_path = os.path.join(UPLOAD_DIR, f"{doc_id}_{filename}")
    with open(save_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    file_size = os.path.getsize(save_path)
    if file_size > MAX_UPLOAD_BYTES:
        os.remove(save_path)
        raise HTTPException(status_code=413, detail="File larger than 25 MB")

    raw_text = extract_text_from_file(save_path, ext)
    if not raw_text or not raw_text.strip() or raw_text.endswith("not available.") or raw_text == "Unsupported file format.":
        os.remove(save_path)
        raise HTTPException(status_code=422, detail="No text could be extracted from this file (is it a scanned image PDF?)")

    conn = get_connection()
    conn.execute(
        """INSERT INTO documents (id, filename, file_type, file_size, raw_text, summary, key_points_json,
                                  ai_generated, upload_date)
           VALUES (?, ?, ?, ?, ?, ?, '[]', 0, datetime('now'))""",
        (doc_id, filename, ext, file_size, raw_text, "Waiting for the local AI engine to analyse this document."),
    )
    conn.commit()
    conn.close()

    ai_ok, ai_error = True, None
    try:
        process_document(doc_id, with_study=False)  # study materials are generated on demand
    except llm.LLMUnavailable as e:
        ai_ok, ai_error = False, str(e)

    conn = get_connection()
    doc = _doc_row_to_dict(conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone())
    conn.close()

    context_engine.add_context_item("NeuroDesk Document Assistant", filename, save_path, "Research Document",
                                    (doc["summary"] or "")[:120])
    return {
        "status": "success" if ai_ok else "saved_without_ai",
        "document_id": doc_id,
        "filename": filename,
        "words": len(raw_text.split()),
        "summary": doc["summary"],
        "key_points": doc["key_points"],
        "ai_error": ai_error,
    }


@app.post("/api/documents/{doc_id}/study")
def create_study_materials(doc_id: str):
    """Generate flashcards + quiz for a document with the local model."""
    return generate_study_materials(doc_id)


@app.post("/api/documents/{doc_id}/reanalyze")
def reanalyze_document(doc_id: str):
    process_document(doc_id, with_study=False)
    return get_document(doc_id)


@app.delete("/api/documents/{doc_id}")
def delete_document(doc_id: str):
    conn = get_connection()
    conn.execute("DELETE FROM study_materials WHERE document_id = ?", (doc_id,))
    conn.execute("DELETE FROM chunks WHERE owner_type = 'document' AND owner_id = ?", (doc_id,))
    cur = conn.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
    conn.commit()
    conn.close()
    for f in os.listdir(UPLOAD_DIR):
        if f.startswith(f"{doc_id}_"):
            os.remove(os.path.join(UPLOAD_DIR, f))
    if not cur.rowcount:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"status": "deleted", "id": doc_id}


# ==================== 3b. ASK YOUR DOCUMENTS (RAG, streamed) ====================

class AskRequest(BaseModel):
    question: str
    document_ids: Optional[List[str]] = None  # None = search all documents
    history: Optional[List[Dict[str, str]]] = None
    save_to_memory: bool = True


@app.post("/api/ask")
def ask_documents(req: AskRequest):
    """
    Retrieval-augmented generation:
      1. make sure the documents are in the vector index,
      2. find the most relevant passages for the question,
      3. stream the model's answer, which cites those passages.
    Response is NDJSON (one JSON object per line) so the UI can show tokens as they arrive.
    """
    question = req.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question is empty")

    conn = get_connection()
    if req.document_ids:
        rows = conn.execute(
            f"SELECT id, filename, raw_text FROM documents WHERE id IN ({','.join('?' * len(req.document_ids))})",
            req.document_ids).fetchall()
    else:
        rows = conn.execute("SELECT id, filename, raw_text FROM documents").fetchall()
    conn.close()
    names = {r["id"]: r["filename"] for r in rows}

    for r in rows:  # index lazily (raises LLMUnavailable -> 503 before streaming starts)
        if not rag_engine.is_indexed("document", r["id"]):
            rag_engine.index_text("document", r["id"], r["raw_text"] or "")

    hits = rag_engine.semantic_search(question, "document", owner_ids=list(names), top_k=5)
    passages = [{"source": names.get(h["owner_id"], h["owner_id"]), **h} for h in hits]
    messages = ai_service.build_rag_messages(question, passages, req.history)

    def stream():
        yield json.dumps({"type": "sources", "sources": [
            {"n": i + 1, "document_id": p["owner_id"], "filename": p["source"],
             "text": p["text"][:500], "score": p["score"]} for i, p in enumerate(passages)]}) + "\n"
        answer = []
        try:
            for ev in llm.stream_chat(messages, task="ask"):
                if "token" in ev:
                    answer.append(ev["token"])
                    yield json.dumps({"type": "token", "text": ev["token"]}) + "\n"
                elif ev.get("done"):
                    if req.save_to_memory:
                        tag = ", ".join(sorted({p["source"] for p in passages})[:3]) or "Documents"
                        memory_service.add_memory(question, "".join(answer).strip(), tag, "Document Q&A")
                    yield json.dumps({"type": "done", "stats": ev["stats"]}) + "\n"
        except llm.LLMUnavailable as e:
            yield json.dumps({"type": "error", "detail": str(e)}) + "\n"

    return StreamingResponse(stream(), media_type="application/x-ndjson")


# ==================== 4. RESEARCH HUB ====================

@app.get("/api/research")
def get_research_data():
    conn = get_connection()
    row = conn.execute("SELECT * FROM research_projects ORDER BY created_at DESC LIMIT 1").fetchone()
    docs = [dict(r) for r in conn.execute("SELECT id, filename, summary, upload_date FROM documents").fetchall()]
    conn.close()
    project = None
    if row:
        project = dict(row)
        project["papers"] = json.loads(project.get("papers_json") or "[]")
        project["comparison_matrix"] = json.loads(project.get("comparison_matrix_json") or "[]")
        project["common_themes"] = json.loads(project.get("common_themes_json") or "[]")
    return {"active_project": project, "available_papers": docs}


class ResearchCompareRequest(BaseModel):
    paper_ids: List[str]
    title: Optional[str] = "Multi-Paper Literature Synthesis"


def _compare_and_save(paper_ids: List[str], title: str) -> Dict[str, Any]:
    conn = get_connection()
    papers = []
    for pid in paper_ids:
        r = conn.execute("SELECT id, filename, raw_text FROM documents WHERE id = ?", (pid,)).fetchone()
        if r:
            papers.append({"id": r["id"], "title": r["filename"], "text": r["raw_text"] or ""})
    conn.close()
    if len(papers) < 2:
        raise HTTPException(status_code=400, detail="Select at least 2 existing documents to compare")

    result = ai_service.compare_papers(papers)
    proj_id = f"rp-{uuid.uuid4().hex[:8]}"
    conn = get_connection()
    conn.execute(
        """INSERT INTO research_projects (id, title, papers_json, literature_review, comparison_matrix_json,
                                          common_themes_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, datetime('now'))""",
        (proj_id, title, json.dumps([p["title"] for p in papers]), result["literature_review"],
         json.dumps(result["matrix"]), json.dumps(result["common_themes"])),
    )
    conn.commit()
    conn.close()
    return {"project_id": proj_id, "title": title, **result}


@app.post("/api/research/compare")
def compare_research_papers(req: ResearchCompareRequest):
    return _compare_and_save(req.paper_ids, req.title or "Multi-Paper Literature Synthesis")


# ==================== 5. CODING ASSISTANT ====================

@app.get("/api/coding")
def get_coding_session():
    conn = get_connection()
    row = conn.execute("SELECT * FROM code_snippets ORDER BY created_at DESC LIMIT 1").fetchone()
    conn.close()
    if row:
        item = dict(row)
        item["bugs"] = json.loads(item.get("bugs_json") or "[]")
        item["optimizations"] = json.loads(item.get("optimizations_json") or "[]")
        return item
    return {"title": "snippet.py", "language": "python", "code": "# Paste your code here\n",
            "explanation": "", "bugs": [], "optimizations": []}


class CodeAnalysisRequest(BaseModel):
    code: str
    language: Optional[str] = "python"
    title: Optional[str] = "workspace_snippet.py"


@app.post("/api/coding/analyze")
def analyze_code_snippet(req: CodeAnalysisRequest):
    if not req.code.strip():
        raise HTTPException(status_code=400, detail="No code provided")
    analysis = ai_service.analyze_code(req.code, req.language or "python")
    snip_id = f"cs-{uuid.uuid4().hex[:8]}"
    conn = get_connection()
    conn.execute(
        """INSERT INTO code_snippets (id, title, language, code, explanation, bugs_json, optimizations_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))""",
        (snip_id, req.title, req.language, req.code, analysis["explanation"],
         json.dumps(analysis["bugs"]), json.dumps(analysis["optimizations"])),
    )
    conn.commit()
    conn.close()
    return {"id": snip_id, **analysis}


class PseudocodeRequest(BaseModel):
    pseudocode: str
    target_lang: Optional[str] = "python"


@app.post("/api/coding/pseudocode")
def convert_pseudocode(req: PseudocodeRequest):
    return {"target_lang": req.target_lang,
            "generated_code": ai_service.convert_pseudocode(req.pseudocode, req.target_lang or "python")}


class CodeExecuteRequest(BaseModel):
    code: str


@app.post("/api/coding/execute")
def run_code_sandbox(req: CodeExecuteRequest):
    """Runs Python in a subprocess with a 5 s timeout. NOT a security sandbox: local use only."""
    return execute_user_code(req.code)


# ==================== 6. KNOWLEDGE GRAPH ====================

@app.get("/api/graph")
def get_knowledge_graph(group: Optional[str] = None):
    return knowledge_graph_service.get_graph_data(group)


# ==================== 7. AI MEMORY ====================

@app.get("/api/memory")
def search_memory(q: Optional[str] = ""):
    return memory_service.search_memories(q or "")


class AddMemoryRequest(BaseModel):
    query: str
    answer: str
    context_tag: Optional[str] = "General"
    category: Optional[str] = "User Interaction"


@app.post("/api/memory")
def add_memory(req: AddMemoryRequest):
    return {"status": "success",
            "id": memory_service.add_memory(req.query, req.answer, req.context_tag or "General", req.category or "User Interaction")}


@app.delete("/api/memory/{mem_id}")
def delete_memory(mem_id: str):
    conn = get_connection()
    conn.execute("DELETE FROM chunks WHERE owner_type = 'memory' AND owner_id = ?", (mem_id,))
    conn.execute("DELETE FROM memories WHERE id = ?", (mem_id,))
    conn.commit()
    conn.close()
    return {"status": "deleted", "id": mem_id}


# ==================== 8. SETTINGS ====================

@app.get("/api/settings")
def get_settings():
    conn = get_connection()
    settings = {r["key"]: r["value"] for r in conn.execute("SELECT key, value FROM settings").fetchall()}
    conn.close()
    settings.setdefault("ollama_chat_model", llm.DEFAULT_CHAT_MODEL)
    settings.setdefault("ollama_embed_model", llm.DEFAULT_EMBED_MODEL)
    st = llm.status()
    return {"settings": settings, "installed_models": st["installed_models"], "ai_online": st["online"],
            "ai_error": st["error"]}


class UpdateSettingsRequest(BaseModel):
    settings: Dict[str, str]


@app.post("/api/settings")
def update_settings(req: UpdateSettingsRequest):
    st = llm.status()
    installed = {m["name"] for m in st["installed_models"]}
    for key in ("ollama_chat_model", "ollama_embed_model"):
        val = req.settings.get(key)
        if val and st["online"] and val not in installed and f"{val}:latest" not in installed:
            raise HTTPException(status_code=400, detail=f"Model '{val}' is not installed. Run: ollama pull {val}")
    conn = get_connection()
    for k, v in req.settings.items():
        conn.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", (k, v))
    conn.commit()
    conn.close()
    return {"status": "success", "updated": req.settings}


@app.post("/api/seed")
def reset_seed():
    seed_sample_data()
    start_background_jobs()
    return {"status": "success", "message": "Database reset to sample data; AI analysis running in background"}


# ==================== 9. BENCHMARKS & SCENARIOS ====================

@app.get("/api/benchmark")
@app.post("/api/benchmark/llm")
def get_benchmark():
    """Measures the local model right now (time-to-first-token, tokens/sec)."""
    return ai_service.run_llm_benchmark()


class GemmBenchmarkRequest(BaseModel):
    matrix_size: Optional[int] = 1024


@app.post("/api/benchmark/live-gemm")
def run_gemm_benchmark(req: GemmBenchmarkRequest):
    return run_live_gemm_benchmark(req.matrix_size or 1024)


@app.get("/api/npu/tensor-graph")
def get_tensor_graph():
    """Kept for compatibility: now returns real details of the loaded model."""
    return ai_service.get_model_inspector()


class ScenarioApplyRequest(BaseModel):
    scenario_id: str


@app.post("/api/scenarios/apply")
def apply_scenario(req: ScenarioApplyRequest):
    """Loads a sample workspace (demo personas). Use 'Scan Desktop' for your real windows."""
    return {"status": "success", "scenario_id": req.scenario_id,
            "context": context_engine.apply_persona_scenario(req.scenario_id)}


# ==================== 10. MISSION CONTROL (approved actions) ====================

def build_ambient_actions():
    context = context_engine.get_active_context()
    items = [i for i in context["items"] if i.get("is_active")]
    drafts = [i for i in items if any(w in (i.get("window_title") or "").lower() for w in ("draft", "proposal", "manuscript"))]
    conn = get_connection()
    doc_count = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
    recent_docs = [r["filename"] for r in conn.execute("SELECT filename FROM documents ORDER BY upload_date DESC LIMIT 3").fetchall()]
    last_code = conn.execute("SELECT title FROM code_snippets ORDER BY created_at DESC LIMIT 1").fetchone()
    conn.close()

    actions = []
    if doc_count >= 2:
        actions.append({
            "id": "compare-research",
            "title": "Build a research comparison",
            "description": "Compare your most recent documents and draft a literature review with the local model.",
            "destination": "/research",
            "estimated_seconds": 40,
            "scope": ["Read the text of up to 3 recent documents", "Save a comparison project locally"],
            "evidence": recent_docs,
            "risk": "Runs locally. Nothing is shared or published.",
        })
    if drafts:
        actions.append({
            "id": "citation-review",
            "title": "Find sources for the open draft",
            "description": "Pick out claims in the draft that need a citation and search your documents for support.",
            "destination": "/documents",
            "estimated_seconds": 20,
            "scope": ["Read the draft's preview text", "Search your indexed documents"],
            "evidence": [drafts[0]["window_title"]],
            "risk": "Suggestions only. The draft is not modified.",
        })
    if last_code:
        actions.append({
            "id": "code-review",
            "title": "Re-review your last code snippet",
            "description": "Run the local model's bug and performance review on the most recent snippet.",
            "destination": "/coding",
            "estimated_seconds": 20,
            "scope": ["Read the saved snippet", "Generate review notes"],
            "evidence": [last_code["title"]],
            "risk": "No code is executed or changed.",
        })
    return actions


@app.get("/api/mission-control")
def get_mission_control():
    conn = get_connection()
    history = []
    for row in conn.execute("SELECT * FROM action_ledger ORDER BY created_at DESC LIMIT 8").fetchall():
        record = dict(row)
        record["scope"] = json.loads(record.pop("scope_json"))
        record["evidence"] = json.loads(record.pop("evidence_json"))
        history.append(record)
    conn.close()
    return {
        "actions": build_ambient_actions(),
        "history": history,
        "privacy": {
            "processing": "Local model via Ollama on this PC",
            "egress": "No request leaves the machine",
            "consent": "Every action requires an explicit approval",
        },
    }


class AmbientActionRequest(BaseModel):
    action_id: str


@app.post("/api/mission-control/approve")
def approve_ambient_action(req: AmbientActionRequest):
    action = next((a for a in build_ambient_actions() if a["id"] == req.action_id), None)
    if not action:
        raise HTTPException(status_code=404, detail="Action is no longer available for the active workspace")
    ledger_id = f"act-{uuid.uuid4().hex[:8]}"
    conn = get_connection()
    conn.execute(
        """INSERT INTO action_ledger (id, action_id, title, status, scope_json, evidence_json, created_at)
           VALUES (?, ?, ?, 'approved', ?, ?, datetime('now'))""",
        (ledger_id, action["id"], action["title"], json.dumps(action["scope"]), json.dumps(action["evidence"])),
    )
    conn.commit()
    conn.close()
    return {"status": "approved", "ledger_id": ledger_id, "action": action}


def _execute_action(action_id: str) -> str:
    conn = get_connection()
    if action_id == "compare-research":
        ids = [r["id"] for r in conn.execute("SELECT id FROM documents ORDER BY upload_date DESC LIMIT 3").fetchall()]
        conn.close()
        res = _compare_and_save(ids, "Mission Control comparison")
        return f"Comparison project {res['project_id']} created from {len(ids)} documents. Themes: {', '.join(res['common_themes'])}."
    if action_id == "citation-review":
        item = conn.execute(
            """SELECT window_title, content_preview FROM context_items WHERE is_active = 1 AND
               (lower(window_title) LIKE '%draft%' OR lower(window_title) LIKE '%proposal%' OR lower(window_title) LIKE '%manuscript%')
               LIMIT 1""").fetchone()
        conn.close()
        if not item:
            return "No draft is open any more."
        claim = item["content_preview"] or item["window_title"]
        hits = rag_engine.semantic_search(claim, "document", top_k=3) if claim else []
        conn = get_connection()
        names = {r["id"]: r["filename"] for r in conn.execute("SELECT id, filename FROM documents").fetchall()}
        conn.close()
        if not hits or hits[0]["score"] < 0.5:
            return f"No supporting source found in your documents for: \"{claim[:160]}\""
        lines = [f"- {names.get(h['owner_id'], h['owner_id'])} (similarity {h['score']}): \"{h['text'][:160]}…\"" for h in hits]
        return f"Possible sources for \"{claim[:120]}\":\n" + "\n".join(lines)
    if action_id == "code-review":
        row = conn.execute("SELECT code, language, title FROM code_snippets ORDER BY created_at DESC LIMIT 1").fetchone()
        conn.close()
        if not row:
            return "No code snippet saved."
        res = ai_service.analyze_code(row["code"], row["language"] or "python")
        titles = ", ".join(b["title"] for b in res["bugs"][:4])
        return f"Reviewed {row['title']}: {res['hardware_rating']} Findings: {titles}."
    conn.close()
    return "Unknown action."


@app.post("/api/mission-control/{ledger_id}/run")
def run_ambient_action(ledger_id: str):
    conn = get_connection()
    row = conn.execute("SELECT * FROM action_ledger WHERE id = ?", (ledger_id,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Approval record not found")
    if row["status"] != "approved":
        raise HTTPException(status_code=409, detail="This action has already run")
    result = _execute_action(row["action_id"])
    conn = get_connection()
    conn.execute("UPDATE action_ledger SET status = 'completed', completed_at = datetime('now'), result = ? WHERE id = ?",
                 (result, ledger_id))
    conn.commit()
    conn.close()
    return {"status": "completed", "ledger_id": ledger_id, "result": result}


# ==================== 11. SPACED REPETITION (SM-2) ====================

class FlashcardGradeRequest(BaseModel):
    card_id: str
    grade: str  # again, hard, good, easy


@app.post("/api/study/grade-flashcard")
def grade_flashcard(req: FlashcardGradeRequest):
    """
    SuperMemo SM-2: each card keeps an ease factor (EF), an interval and a repetition count.
      quality q in 0..5 (again=1, hard=3, good=4, easy=5)
      q < 3  -> start over: repetitions = 0, interval = 1 day (we use 10 min for 'again')
      q >= 3 -> interval = 1, then 6, then previous_interval * EF
      EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)), never below 1.3
    """
    q = {"again": 1, "hard": 3, "good": 4, "easy": 5}.get(req.grade.lower())
    if q is None:
        raise HTTPException(status_code=400, detail="grade must be again, hard, good or easy")
    conn = get_connection()
    row = conn.execute("SELECT * FROM flashcard_reviews WHERE card_id = ?", (req.card_id,)).fetchone()
    ef, interval, reps = (row["ease_factor"], row["interval_days"], row["repetitions"]) if row else (2.5, 0.0, 0)

    if q < 3:
        reps, interval = 0, 10 / (24 * 60)  # 10 minutes
    else:
        reps += 1
        interval = 1 if reps == 1 else 6 if reps == 2 else round(interval * ef, 1)
    new_ef = max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
    due = datetime.now() + timedelta(days=interval)

    conn.execute(
        """INSERT OR REPLACE INTO flashcard_reviews (card_id, ease_factor, interval_days, repetitions, due_at, last_grade, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, datetime('now'))""",
        (req.card_id, new_ef, interval, reps, due.strftime("%Y-%m-%d %H:%M"), req.grade.lower()),
    )
    conn.commit()
    conn.close()
    human = "10 minutes" if interval < 1 else f"{interval:g} day" + ("" if interval == 1 else "s")
    return {
        "card_id": req.card_id,
        "grade": req.grade,
        "next_review": human,
        "due_at": due.strftime("%Y-%m-%d %H:%M"),
        "ease_factor": round(new_ef, 2),
        "ease_factor_delta": round(new_ef - ef, 2),
        "repetitions": reps,
        "status": "Scheduled locally (SM-2)",
    }
