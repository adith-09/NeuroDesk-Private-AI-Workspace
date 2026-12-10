"""
Episodic AI memory.

Each memory is a (question, answer) pair from past work. Search is semantic: memories
are embedded into vectors (see rag_engine.index_text) so "that serverless timeout bug"
can find a memory about "AWS Lambda 504 errors" even with no shared keywords.
The answer card is then written by the local LLM from the retrieved memories.

Every question asked in Documents / Ask is also saved here automatically, so the
memory grows from real use.
"""
import re
import uuid
from datetime import datetime
from typing import Any, Dict, List

import llm
import rag_engine
from database import get_connection


def _memory_text(m: Dict[str, Any]) -> str:
    return f"{m.get('query', '')}\n{m.get('answer', '')}\nTag: {m.get('context_tag', '')}"


class MemoryService:
    def _all(self) -> List[Dict[str, Any]]:
        conn = get_connection()
        rows = [dict(r) for r in conn.execute("SELECT * FROM memories ORDER BY timestamp DESC").fetchall()]
        conn.close()
        return rows

    def ensure_indexed(self, memories: List[Dict[str, Any]]) -> None:
        for m in memories:
            if not rag_engine.is_indexed("memory", m["id"]):
                rag_engine.index_text("memory", m["id"], _memory_text(m), chunk_size=400)

    def search_memories(self, query: str) -> Dict[str, Any]:
        all_memories = self._all()
        query = (query or "").strip()
        if not query:
            return {
                "query": "",
                "total_results": len(all_memories),
                "results": all_memories,
                "ai_synthesis": f"{len(all_memories)} memories stored locally on this PC. Ask a question to search them by meaning.",
                "search_mode": "list",
            }

        try:
            self.ensure_indexed(all_memories)
            hits = rag_engine.semantic_search(query, "memory", top_k=12)
            best: Dict[str, float] = {}
            for h in hits:
                best[h["owner_id"]] = max(best.get(h["owner_id"], -1), h["score"])
            by_id = {m["id"]: m for m in all_memories}
            # 0.45 cosine similarity is a reasonable "related" threshold for nomic-embed-text
            results = [
                {**by_id[mid], "relevance_score": round(score, 3)}
                for mid, score in sorted(best.items(), key=lambda kv: -kv[1])
                if mid in by_id and score >= 0.45
            ][:6]
            synthesis = self._synthesize(query, results)
            mode = "semantic"
        except llm.LLMUnavailable as e:
            results = self._keyword_search(query, all_memories)
            synthesis = f"Local AI engine offline, so this is a plain keyword match. ({e})"
            mode = "keyword"

        return {
            "query": query,
            "total_results": len(results),
            "results": results,
            "ai_synthesis": synthesis,
            "search_mode": mode,
        }

    def _synthesize(self, query: str, results: List[Dict[str, Any]]) -> str:
        if not results:
            return "No related memories found for that question."
        mem_text = "\n\n".join(
            f"[{i + 1}] {m['timestamp']} ({m.get('context_tag', '')})\nQ: {m['query']}\nA: {m['answer']}"
            for i, m in enumerate(results[:5])
        )
        out = llm.generate(
            f"My past notes:\n\n{mem_text}\n\nQuestion: {query}\n\n"
            "Answer the question in 2-4 sentences using only these notes. Mention dates when relevant "
            "and cite notes like [1]. Use **bold** for the key fact.",
            system="You are a personal memory assistant. Use only the notes provided.",
            task="memory-synthesis", max_tokens=300,
        )
        return out["text"].strip()

    @staticmethod
    def _keyword_search(query: str, memories: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        q = set(re.findall(r"\w+", query.lower()))
        scored = []
        for m in memories:
            words = set(re.findall(r"\w+", _memory_text(m).lower()))
            overlap = len(q & words)
            if overlap:
                scored.append({**m, "relevance_score": overlap})
        return sorted(scored, key=lambda x: -x["relevance_score"])[:6]

    def add_memory(self, query: str, answer: str, context_tag: str, category: str) -> str:
        mem_id = f"mem-{uuid.uuid4().hex[:8]}"
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        conn = get_connection()
        conn.execute(
            """INSERT INTO memories (id, query, answer, context_tag, category, timestamp, metadata_json)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (mem_id, query, answer, context_tag, category, timestamp, "{}"),
        )
        conn.commit()
        conn.close()
        try:
            rag_engine.index_text("memory", mem_id, _memory_text(
                {"query": query, "answer": answer, "context_tag": context_tag}), chunk_size=400)
        except llm.LLMUnavailable:
            pass  # will be indexed lazily on the next search
        return mem_id


memory_service = MemoryService()
