"""
Knowledge graph built from what is actually stored in NeuroDesk.

Nodes
  Research  - every indexed document
  Concept   - topics the LLM extracted from documents (documents.topics_json)
  Memory    - saved memories / past questions
  Code      - code snippets you've had reviewed
  Hardware  - this PC and the local model

Edges
  document --covers--> topic           (from LLM topic extraction)
  memory   --mentions--> topic         (topic phrase appears in the memory text)
  memory   --asked_about--> document   (memory was created by asking that document)
  model    --runs_on--> this PC, model --reviewed--> code snippet

Two documents that share a topic become connected through it, which is the useful part:
you can see which papers talk about the same things.
"""
import json
from collections import Counter
from typing import Any, Dict, List, Optional

import llm
import system_info
from database import get_connection

COLORS = {"Research": "#10b981", "Concept": "#f59e0b", "Memory": "#f43f5e", "Code": "#8b5cf6", "Hardware": "#06b6d4"}


class KnowledgeGraphService:
    def get_graph_data(self, filter_type: Optional[str] = None) -> Dict[str, Any]:
        conn = get_connection()
        docs = [dict(r) for r in conn.execute("SELECT id, filename, summary, topics_json FROM documents").fetchall()]
        mems = [dict(r) for r in conn.execute("SELECT id, query, answer, context_tag FROM memories ORDER BY timestamp DESC LIMIT 40").fetchall()]
        code = [dict(r) for r in conn.execute("SELECT id, title, explanation FROM code_snippets ORDER BY created_at DESC LIMIT 10").fetchall()]
        conn.close()

        nodes: Dict[str, Dict[str, Any]] = {}
        links: List[Dict[str, Any]] = []

        def add_node(nid: str, name: str, group: str, desc: str, ntype: str):
            if nid not in nodes:
                nodes[nid] = {"id": nid, "name": name, "type": ntype, "group": group,
                              "color": COLORS[group], "desc": desc}

        def add_link(s: str, t: str, rel: str, strength: float = 0.6):
            links.append({"source": s, "target": t, "relation": rel, "strength": strength})

        hw = system_info.hardware_profile()
        add_node("hw-pc", hw["cpu_name"], "Hardware",
                 f"This PC: {hw['logical_cores']} threads, {hw['ram_total_gb']} GB RAM"
                 + (f", {hw['gpu_name']}" if hw["gpu_name"] else ""), "hardware")
        model = llm.chat_model()
        add_node("hw-model", model, "Hardware", "Local language model served by Ollama", "runtime")
        add_link("hw-model", "hw-pc", "runs_on", 0.9)

        topic_ids: Dict[str, str] = {}
        for d in docs:
            did = f"doc-{d['id']}"
            add_node(did, d["filename"], "Research", (d.get("summary") or "")[:220], "paper")
            for t in json.loads(d.get("topics_json") or "[]"):
                key = t.lower()
                tid = topic_ids.setdefault(key, f"topic-{len(topic_ids) + 1}")
                add_node(tid, t, "Concept", f"Topic extracted from documents by {model}", "concept")
                add_link(did, tid, "covers", 0.8)

        doc_by_name = {d["filename"].lower(): f"doc-{d['id']}" for d in docs}
        for m in mems:
            mid = f"mem-{m['id']}"
            text = f"{m['query']} {m['answer']}".lower()
            add_node(mid, (m["query"][:42] + "…") if len(m["query"]) > 42 else m["query"], "Memory",
                     m["answer"][:220], "memory")
            for key, tid in topic_ids.items():
                if key in text:
                    add_link(mid, tid, "mentions", 0.5)
            for tag in (m.get("context_tag") or "").split(","):
                did = doc_by_name.get(tag.strip().lower())
                if did:
                    add_link(mid, did, "asked_about", 0.7)

        for c in code:
            cid = f"code-{c['id']}"
            add_node(cid, c["title"], "Code", (c.get("explanation") or "")[:220], "code")
            add_link("hw-model", cid, "reviewed", 0.4)

        # Drop memories that connect to nothing, to keep the picture readable.
        degree = Counter([l["source"] for l in links] + [l["target"] for l in links])
        nodes = {k: v for k, v in nodes.items() if v["group"] != "Memory" or degree[k] > 0}
        for n in nodes.values():
            n["val"] = min(36, 16 + 3 * degree[n["id"]])

        node_list = list(nodes.values())
        link_list = [l for l in links if l["source"] in nodes and l["target"] in nodes]
        if filter_type and filter_type != "all":
            node_list = [n for n in node_list if n["group"].lower() == filter_type.lower()]
            ids = {n["id"] for n in node_list}
            link_list = [l for l in link_list if l["source"] in ids and l["target"] in ids]
        return {"nodes": node_list, "links": link_list}


knowledge_graph_service = KnowledgeGraphService()
