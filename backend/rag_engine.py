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
