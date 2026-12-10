import os
import re
from typing import List, Dict, Any, Optional

try:
    import fitz  # PyMuPDF
except ImportError:
    fitz = None

try:
    import docx
except ImportError:
    docx = None

try:
    import pptx
except ImportError:
    pptx = None


def extract_text_from_file(file_path: str, file_ext: str) -> str:
    """Extract plain text from PDF, DOCX, PPTX, or TXT/MD files."""
    file_ext = file_ext.lower().replace(".", "")
    
    if file_ext == "pdf":
        if fitz:
            text_parts = []
            doc = fitz.open(file_path)
            for page_num in range(len(doc)):
                page = doc[page_num]
                text = page.get_text()
                if text.strip():
                    text_parts.append(f"--- Page {page_num + 1} ---\n{text.strip()}")
            doc.close()
            return "\n\n".join(text_parts)
        else:
            return "PDF parser PyMuPDF not available."

    elif file_ext in ["docx", "doc"]:
        if docx:
            doc = docx.Document(file_path)
            paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
            return "\n\n".join(paragraphs)
        else:
            return "DOCX parser not available."

    elif file_ext in ["pptx", "ppt"]:
        if pptx:
            prs = pptx.Presentation(file_path)
            slide_texts = []
            for idx, slide in enumerate(prs.slides):
                slide_content = []
                for shape in slide.shapes:
                    if hasattr(shape, "text") and shape.text.strip():
                        slide_content.append(shape.text.strip())
                if slide_content:
                    slide_texts.append(f"--- Slide {idx + 1} ---\n" + "\n".join(slide_content))
            return "\n\n".join(slide_texts)
        else:
            return "PPTX parser not available."

    elif file_ext in ["txt", "md", "markdown", "csv", "json", "py", "js", "ts"]:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            return f.read()

    return "Unsupported file format."


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> List[Dict[str, Any]]:
    """Splits text into overlapping semantic chunks."""
    paragraphs = re.split(r'\n\s*\n', text)
    chunks = []
    current_chunk = []
    current_length = 0
    chunk_index = 0

    for para in paragraphs:
        para = para.strip()
        if not para:
            continue
        words = para.split()
        if current_length + len(words) > chunk_size and current_chunk:
            chunk_content = " ".join(current_chunk)
            chunks.append({
                "chunk_id": chunk_index,
                "text": chunk_content,
                "token_count": len(chunk_content.split())
            })
            chunk_index += 1
            # keep overlap
            current_chunk = current_chunk[-overlap:] if len(current_chunk) > overlap else current_chunk
            current_length = len(current_chunk)

        current_chunk.extend(words)
        current_length += len(words)

    if current_chunk:
        chunk_content = " ".join(current_chunk)
        chunks.append({
            "chunk_id": chunk_index,
            "text": chunk_content,
            "token_count": len(chunk_content.split())
        })

    return chunks


# ---------------------------------------------------------------------------
# Semantic vector index (real RAG)
#
# 1. Split text into ~250-word chunks.
# 2. Ask the local embedding model to turn each chunk into a vector.
# 3. Store vectors in SQLite (table `chunks`).
# 4. At question time, embed the question and rank chunks by cosine similarity.
# ---------------------------------------------------------------------------

def index_text(owner_type: str, owner_id: str, text: str, chunk_size: int = 250, overlap: int = 40) -> int:
    """(Re)build the vector index for one document or memory. Returns number of chunks."""
    import numpy as np
    import llm
    from database import get_connection

    pieces = [c["text"] for c in chunk_text(text, chunk_size=chunk_size, overlap=overlap) if c["text"].strip()]
    if not pieces:
        return 0
    # nomic-embed-text expects a task prefix for best quality
    vectors = llm.embed([f"search_document: {p}" for p in pieces])
    model = llm.embed_model()

    conn = get_connection()
    conn.execute("DELETE FROM chunks WHERE owner_type = ? AND owner_id = ?", (owner_type, owner_id))
    conn.executemany(
        "INSERT INTO chunks (owner_type, owner_id, chunk_index, text, embed_model, vector) VALUES (?, ?, ?, ?, ?, ?)",
        [
            (owner_type, owner_id, i, p, model, np.asarray(v, dtype=np.float32).tobytes())
            for i, (p, v) in enumerate(zip(pieces, vectors))
        ],
    )
    conn.commit()
    conn.close()
    return len(pieces)


def is_indexed(owner_type: str, owner_id: str) -> bool:
    import llm
    from database import get_connection
    conn = get_connection()
    row = conn.execute(
        "SELECT COUNT(*) FROM chunks WHERE owner_type = ? AND owner_id = ? AND embed_model = ?",
        (owner_type, owner_id, llm.embed_model()),
    ).fetchone()
    conn.close()
    return row[0] > 0


def semantic_search(query: str, owner_type: str, owner_ids: Optional[List[str]] = None,
                    top_k: int = 5) -> List[Dict[str, Any]]:
    """Return the top_k chunks most similar in meaning to `query`."""
    import numpy as np
    import llm
    from database import get_connection

    conn = get_connection()
    sql = "SELECT owner_id, chunk_index, text, vector FROM chunks WHERE owner_type = ? AND embed_model = ?"
    params: list = [owner_type, llm.embed_model()]
    if owner_ids:
        sql += f" AND owner_id IN ({','.join('?' * len(owner_ids))})"
        params += owner_ids
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    if not rows:
        return []

    q = np.asarray(llm.embed([f"search_query: {query}"])[0], dtype=np.float32)
    mat = np.stack([np.frombuffer(r["vector"], dtype=np.float32) for r in rows])
    # cosine similarity = dot product of unit vectors
    sims = (mat @ q) / (np.linalg.norm(mat, axis=1) * np.linalg.norm(q) + 1e-8)
    order = np.argsort(-sims)[:top_k]
    return [
        {
            "owner_id": rows[i]["owner_id"],
            "chunk_index": rows[i]["chunk_index"],
            "text": rows[i]["text"],
            "score": round(float(sims[i]), 4),
        }
        for i in order
    ]


def search_chunks(query: str, chunks: List[Dict[str, Any]], top_k: int = 3) -> List[Dict[str, Any]]:
    """Lightweight local BM25/keyword scoring for instant on-device retrieval."""
    query_terms = set(re.findall(r'\w+', query.lower()))
    scored_chunks = []

    for c in chunks:
        chunk_terms = re.findall(r'\w+', c["text"].lower())
        if not chunk_terms:
            continue
        score = sum(1 for term in chunk_terms if term in query_terms)
        # density bonus
        density = score / len(chunk_terms)
        total_score = score + (density * 10)
        scored_chunks.append({**c, "score": total_score})

    scored_chunks.sort(key=lambda x: x["score"], reverse=True)
    return scored_chunks[:top_k]
