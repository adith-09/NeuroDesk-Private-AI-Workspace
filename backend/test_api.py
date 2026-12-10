"""
End-to-end API tests for NeuroDesk. Run with the backend up:

    python backend/test_api.py            # everything (needs Ollama + models)
    python backend/test_api.py --no-ai    # only the parts that don't need the model

Unlike the old suite, these check real behaviour: e.g. we upload a document containing a
made-up fact and check that the RAG answer actually contains that fact.
"""
import json
import sys
import time
import urllib.error
import urllib.request
import uuid

BASE = "http://127.0.0.1:8000"
passed, failed = 0, 0


def call(method, path, body=None, raw=False, timeout=600):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        payload = r.read()
        return payload if raw else json.loads(payload)


def upload(filename, content):
    boundary = uuid.uuid4().hex
    body = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{filename}\"\r\n"
        f"Content-Type: text/plain\r\n\r\n{content}\r\n--{boundary}--\r\n"
    ).encode()
    req = urllib.request.Request(BASE + "/api/documents/upload", data=body,
                                 headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.loads(r.read())


def check(name, fn):
    global passed, failed
    t0 = time.time()
    try:
        detail = fn()
        passed += 1
        print(f"[PASS] {name} ({time.time() - t0:.1f}s){': ' + detail if detail else ''}")
    except Exception as e:
        failed += 1
        msg = e.read().decode()[:300] if isinstance(e, urllib.error.HTTPError) else repr(e)
        print(f"[FAIL] {name}: {msg}")


# ------------------------------------------------------------------ no model needed

def t_telemetry():
    t = call("GET", "/api/telemetry")
    assert t["hardware"]["cpu_name"] and t["live"]["ram_total_gb"] > 0
    return f"{t['hardware']['cpu_name']}, CPU {t['live']['cpu_percent']}%, GPU={t['hardware']['gpu_name']}"


def t_documents():
    docs = call("GET", "/api/documents")
    assert isinstance(docs, list)
    return f"{len(docs)} documents"


def t_execute():
    r = call("POST", "/api/coding/execute", {"code": "print(sum(i*i for i in range(100)))"})
    assert r["status"] == "success" and "328350" in r["stdout"]
    return f"{r['duration_ms']} ms"


def t_gemm():
    r = call("POST", "/api/benchmark/live-gemm", {"matrix_size": 512})
    assert r["cpu_gflops"] > 0 and "npu_estimated_ms" not in r
    return f"{r['cpu_gflops']} GFLOPS (CPU, measured)"


def t_sm2():
    card = f"test-{uuid.uuid4().hex[:6]}"
    first = call("POST", "/api/study/grade-flashcard", {"card_id": card, "grade": "good"})
    second = call("POST", "/api/study/grade-flashcard", {"card_id": card, "grade": "good"})
    again = call("POST", "/api/study/grade-flashcard", {"card_id": card, "grade": "again"})
    assert first["next_review"] == "1 day" and second["next_review"] == "6 days" and again["next_review"] == "10 minutes"
    return "1 day -> 6 days -> reset to 10 minutes"


def t_graph():
    g = call("GET", "/api/graph")
    assert any(n["group"] == "Hardware" for n in g["nodes"])
    return f"{len(g['nodes'])} nodes, {len(g['links'])} links"


def t_scenario():
    assert call("POST", "/api/scenarios/apply", {"scenario_id": "researcher"})["status"] == "success"


def t_cors():
    req = urllib.request.Request(BASE + "/api/documents", headers={"Origin": "https://evil.example"})
    with urllib.request.urlopen(req) as r:
        assert r.headers.get("access-control-allow-origin") is None
    return "foreign origins get no CORS header"


# ------------------------------------------------------------------ real model

FACT = "The access code for the Greenhouse-7 lab is HERON-4471."


def t_ai_status():
    s = call("GET", "/api/ai/status")
    assert s["online"] and s["chat_model_ready"] and s["embed_model_ready"], s.get("error")
    return f"{s['chat_model']} + {s['embed_model']}"


state = {}


def t_upload_and_analyze():
    text = (
        "Greenhouse-7 Operations Manual\n\n"
        "The Greenhouse-7 facility grows tomatoes and basil using hydroponics. Temperature is kept at 24 C "
        "and humidity at 65 percent. Nutrient solution is replaced every 10 days.\n\n"
        f"{FACT} Only the night supervisor, Priya Raman, may change it.\n\n"
        "Pests are controlled with ladybugs rather than pesticides. Yield last season was 4.2 tonnes."
    )
    r = upload("greenhouse_manual_test.txt", text)
    assert r["status"] == "success", r.get("ai_error")
    state["doc"] = r["document_id"]
    assert len(r["summary"]) > 40 and len(r["key_points"]) >= 2
    return r["summary"][:90] + "…"


def t_rag_answer():
    raw = call("POST", "/api/ask", {"question": "What is the access code for the Greenhouse-7 lab?",
                                    "document_ids": [state["doc"]], "save_to_memory": False}, raw=True)
    events = [json.loads(l) for l in raw.decode().splitlines() if l.strip()]
    answer = "".join(e["text"] for e in events if e["type"] == "token")
    stats = next(e["stats"] for e in events if e["type"] == "done")
    assert "HERON-4471" in answer, answer
    return f"answer contains HERON-4471 ({stats['tokens_per_sec']} tok/s)"


def t_study():
    r = call("POST", f"/api/documents/{state['doc']}/study")
    assert len(r["flashcards"]) >= 3 and len(r["quiz"]) >= 3
    for q in r["quiz"]:
        assert 0 <= q["correct_index"] < len(q["options"])
    return f"{len(r['flashcards'])} flashcards, {len(r['quiz'])} quiz questions"


def t_code_review():
    r = call("POST", "/api/coding/analyze", {"code": "def f(x)\n    return x +", "language": "python"})
    assert any(b["title"] == "Syntax Error" for b in r["bugs"])
    return f"{len(r['bugs'])} findings incl. parser-detected syntax error"


def t_memory_semantic():
    r = call("GET", "/api/memory?q=" + urllib.request.quote("serverless function timing out"))
    assert r["search_mode"] == "semantic"
    return f"{r['total_results']} results; top: {r['results'][0]['query'][:50] if r['results'] else '-'}"


def t_research():
    docs = call("GET", "/api/documents")
    ids = [d["id"] for d in docs[:2]]
    r = call("POST", "/api/research/compare", {"paper_ids": ids})
    assert len(r["matrix"]) == 5 and "References" in r["literature_review"]
    return f"themes: {', '.join(r['common_themes'][:3])}"


def t_cleanup():
    call("DELETE", f"/api/documents/{state['doc']}")


if __name__ == "__main__":
    print("== Core (no model needed)")
    for name, fn in [("Hardware telemetry", t_telemetry), ("Documents list", t_documents),
                     ("Python execution", t_execute), ("CPU GEMM benchmark", t_gemm),
                     ("SM-2 spaced repetition", t_sm2), ("Knowledge graph", t_graph),
                     ("Scenario switch", t_scenario), ("CORS locked to UI", t_cors)]:
        check(name, fn)

    if "--no-ai" not in sys.argv:
        print("\n== Local AI (Ollama)")
        check("AI engine ready", t_ai_status)
        check("Upload + AI analysis", t_upload_and_analyze)
        if "doc" in state:
            check("RAG answer cites real fact", t_rag_answer)
            check("Flashcards + quiz generation", t_study)
        check("Code review (AST + LLM)", t_code_review)
        check("Semantic memory search", t_memory_semantic)
        check("Research comparison", t_research)
        if "doc" in state:
            check("Delete test document", t_cleanup)

    print(f"\n{passed} passed, {failed} failed")
    sys.exit(1 if failed else 0)
