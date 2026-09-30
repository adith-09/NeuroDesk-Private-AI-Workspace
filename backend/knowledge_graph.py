import json
from typing import Dict, Any, List, Optional
from database import get_connection

class KnowledgeGraphService:
    """
    Constructs an interactive relationship map connecting concepts, topics,
    research papers, code modules, and hardware architectures.
    """
    def __init__(self):
        pass

    def get_graph_data(self, filter_type: Optional[str] = None) -> Dict[str, Any]:
        """Returns node-link graph data formatted for interactive canvas/svg rendering."""
        nodes = [
            # Technology & Hardware
            {"id": "node-snapdragon", "name": "Snapdragon X Elite", "type": "hardware", "group": "Hardware", "val": 35, "color": "#06b6d4", "desc": "ARM64 SoC with 45 TOPS Hexagon NPU & 12 Oryon cores"},
            {"id": "node-npu", "name": "Qualcomm Hexagon NPU", "type": "hardware", "group": "Hardware", "val": 30, "color": "#06b6d4", "desc": "Dedicated low-power neural accelerator supporting INT4/FP16 models"},
            {"id": "node-directml", "name": "DirectML / QNN", "type": "runtime", "group": "Hardware", "val": 22, "color": "#38bdf8", "desc": "Windows ML & Qualcomm Neural Processing SDK runtimes"},

            # Research Papers & CleanTech
            {"id": "node-paper-1", "name": "Solid-State Cathode Dynamics.pdf", "type": "paper", "group": "Research", "val": 28, "color": "#10b981", "desc": "Analysis of lithium-sulfur cathode degradation mechanisms in EV cells"},
            {"id": "node-paper-2", "name": "Electrolyte Interface Stability.pdf", "type": "paper", "group": "Research", "val": 26, "color": "#10b981", "desc": "Study of garnet-type LLZO solid electrolytes for thermal stability"},
            {"id": "node-paper-3", "name": "Recycling Lithium Hydrometallurgy.pdf", "type": "paper", "group": "Research", "val": 25, "color": "#10b981", "desc": "Closed-loop hydrometallurgical recovery of cobalt and lithium"},

            # Core Scientific Concepts
            {"id": "node-cathode", "name": "Cathode Degradation", "type": "concept", "group": "Concept", "val": 24, "color": "#f59e0b", "desc": "Structural micro-cracking and impedance growth during high-rate cycling"},
            {"id": "node-electrolyte", "name": "LLZO Solid Electrolytes", "type": "concept", "group": "Concept", "val": 22, "color": "#f59e0b", "desc": "Solid ionic conductor offering 1 mS/cm conductivity at room temp"},
            {"id": "node-recycling", "name": "Hydrometallurgy Recovery", "type": "concept", "group": "Concept", "val": 20, "color": "#f59e0b", "desc": "Acid leaching and selective precipitation yielding >95% purity"},

            # Code & Algorithms
            {"id": "node-code-1", "name": "npu_accelerator.py", "type": "code", "group": "Code", "val": 24, "color": "#8b5cf6", "desc": "DirectML tensor execution kernel with ONNX Runtime backend"},
            {"id": "node-code-2", "name": "context_indexer.rs", "type": "code", "group": "Code", "val": 20, "color": "#8b5cf6", "desc": "Local SQLite token indexer with zero-copy memory mapping"},
            {"id": "node-rag", "name": "Local RAG Pipeline", "type": "concept", "group": "Concept", "val": 27, "color": "#ec4899", "desc": "Air-gapped semantic document chunking & BM25 ranking"},

            # AI & Memory Concepts
            {"id": "node-memory", "name": "Episodic AI Memory", "type": "memory", "group": "Memory", "val": 25, "color": "#f43f5e", "desc": "Local persistent store indexing user queries, sessions, and AWS fixes"},
            {"id": "node-aws", "name": "AWS Lambda Cold Start Fix", "type": "memory", "group": "Memory", "val": 19, "color": "#f43f5e", "desc": "Provisioned concurrency & ARM64 Graviton3 migration from last month"}
        ]

        links = [
            {"source": "node-snapdragon", "target": "node-npu", "relation": "features", "strength": 0.9},
            {"source": "node-npu", "target": "node-directml", "relation": "executes_via", "strength": 0.8},
            {"source": "node-npu", "target": "node-code-1", "relation": "accelerates", "strength": 0.75},
            {"source": "node-code-1", "target": "node-rag", "relation": "powers", "strength": 0.8},

            # Research connections
            {"source": "node-paper-1", "target": "node-cathode", "relation": "investigates", "strength": 0.85},
            {"source": "node-paper-2", "target": "node-electrolyte", "relation": "analyzes", "strength": 0.85},
            {"source": "node-paper-3", "target": "node-recycling", "relation": "proposes", "strength": 0.85},
            {"source": "node-cathode", "target": "node-electrolyte", "relation": "interfacial_contact", "strength": 0.7},
            {"source": "node-paper-1", "target": "node-paper-2", "relation": "compares_with", "strength": 0.65},

            # RAG to papers
            {"source": "node-rag", "target": "node-paper-1", "relation": "indexes", "strength": 0.6},
            {"source": "node-rag", "target": "node-paper-2", "relation": "indexes", "strength": 0.6},
            {"source": "node-rag", "target": "node-paper-3", "relation": "indexes", "strength": 0.6},

            # Memory connections
            {"source": "node-memory", "target": "node-aws", "relation": "contains", "strength": 0.8},
            {"source": "node-memory", "target": "node-code-1", "relation": "logs_session", "strength": 0.5},
            {"source": "node-code-2", "target": "node-memory", "relation": "persists_to", "strength": 0.65}
        ]

        if filter_type and filter_type != "all":
            filtered_nodes = [n for n in nodes if n["group"].lower() == filter_type.lower()]
            node_ids = {n["id"] for n in filtered_nodes}
            filtered_links = [l for l in links if l["source"] in node_ids and l["target"] in node_ids]
            return {"nodes": filtered_nodes, "links": filtered_links}

        return {"nodes": nodes, "links": links}

knowledge_graph_service = KnowledgeGraphService()
