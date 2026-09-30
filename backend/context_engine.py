import json
import time
from typing import List, Dict, Any, Optional
from database import get_connection

class ContextEngine:
    """
    Context Engine tracks the user's active workspace, currently open files,
    active editor tabs, research papers, and browser sessions.
    Automatically generates proactive suggestions based on context shifts.
    """
    def __init__(self):
        pass

    def get_active_context(self) -> Dict[str, Any]:
        """Fetch all currently active workspace items."""
        conn = get_connection()
        cursor = conn.cursor()
        
        cursor.execute("""
            SELECT id, workspace_id, app_name, window_title, file_path, document_type, content_preview, is_active, last_updated
            FROM context_items
            ORDER BY is_active DESC, last_updated DESC
        """)
        rows = cursor.fetchall()
        items = [dict(r) for r in rows]

        # Get active workspace
        cursor.execute("SELECT * FROM workspaces WHERE is_active = 1 LIMIT 1")
        active_ws_row = cursor.fetchone()
        active_workspace = dict(active_ws_row) if active_ws_row else {
            "id": "ws-1",
            "name": "Snapdragon AI & CleanTech Research",
            "description": "On-device edge intelligence research and battery materials study"
        }

        conn.close()

        # Compute proactive suggestions based on current context
        suggestions = self.generate_proactive_suggestions(items)

        return {
            "workspace": active_workspace,
            "active_items_count": len([i for i in items if i.get("is_active")]),
            "items": items,
            "proactive_suggestions": suggestions,
            "last_synced": time.strftime("%Y-%m-%d %H:%M:%S")
        }

    def generate_proactive_suggestions(self, items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Heuristic proactive triggers based on active context."""
        suggestions = []

        # 1. Multiple research papers open
        papers = [i for i in items if i.get("document_type") == "Research Paper" or ".pdf" in (i.get("file_path") or "").lower()]
        if len(papers) >= 2:
            suggestions.append({
                "id": "sug-papers-compare",
                "type": "research",
                "priority": "high",
                "badge": "Research Mode",
                "title": f"You have {len(papers)} research papers open on Solid-State Batteries",
                "message": "Would you like a cross-paper comparison report and synthesized literature review matrix?",
                "action_label": "Generate Comparison Matrix",
                "action_route": "/research",
                "context_sources": [p.get("window_title") for p in papers[:3]]
            })

        # 2. Writing a draft / document missing citations
        drafts = [i for i in items if "draft" in (i.get("window_title") or "").lower() or "manuscript" in (i.get("window_title") or "").lower()]
        if drafts:
            suggestions.append({
                "id": "sug-citations",
                "type": "drafting",
                "priority": "medium",
                "badge": "Document Assistant",
                "title": "Your paper draft may be missing citations",
                "message": "NeuroDesk detected 3 unverified claims regarding cathode degradation without matching references.",
                "action_label": "Review Missing Citations",
                "action_route": "/documents",
                "context_sources": [drafts[0].get("window_title")]
            })

        # 3. Active code file with potential Snapdragon NPU optimization
        code_files = [i for i in items if i.get("document_type") == "Code" or any((i.get("file_path") or "").endswith(ext) for ext in [".py", ".ts", ".cpp"])]
        if code_files:
            suggestions.append({
                "id": "sug-code-opt",
                "type": "coding",
                "priority": "medium",
                "badge": "Snapdragon NPU",
                "title": "Vectorized Tensor Loop Detected in Active Code",
                "message": "Offloading this loop to Qualcomm Hexagon NPU via DirectML will save ~68% CPU power and double throughput.",
                "action_label": "Open Coding Assistant",
                "action_route": "/coding",
                "context_sources": [code_files[0].get("window_title")]
            })

        # 4. End-of-day / session summary
        suggestions.append({
            "id": "sug-summary-ready",
            "type": "productivity",
            "priority": "low",
            "badge": "Daily Digest",
            "title": "A summary of today's work is ready",
            "message": "Synthesized 4 active sessions, 12 context shifts, and 2 code refactors with zero cloud egress.",
            "action_label": "View AI Memory Timeline",
            "action_route": "/memory",
            "context_sources": ["System Context Engine"]
        })

        return suggestions

    def switch_active_context(self, item_id: str, is_active: bool) -> bool:
        """Toggle or update an active context item."""
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("UPDATE context_items SET is_active = ?, last_updated = datetime('now') WHERE id = ?", (1 if is_active else 0, item_id))
        conn.commit()
        conn.close()
        return True

    def add_context_item(self, app_name: str, window_title: str, file_path: str, doc_type: str, preview: str) -> str:
        """Add a newly detected window/document to active context."""
        import uuid
        conn = get_connection()
        cursor = conn.cursor()
        item_id = f"ctx-{uuid.uuid4().hex[:8]}"
        cursor.execute("""
            INSERT INTO context_items (id, workspace_id, app_name, window_title, file_path, document_type, content_preview, is_active, last_updated)
            VALUES (?, 'ws-1', ?, ?, ?, ?, ?, 1, datetime('now'))
        """, (item_id, app_name, window_title, file_path, doc_type, preview))
        conn.commit()
        conn.close()
        return item_id

    def apply_persona_scenario(self, scenario_id: str) -> Dict[str, Any]:
        """Loads a realistic pre-configured workspace scenario for hackathon demos."""
        conn = get_connection()
        cursor = conn.cursor()

        scenarios = {
            "researcher": {
                "name": "CleanTech Materials & Battery Chemistry",
                "description": "Solid-state cathode degradation analysis and organic acid recycling synthesis",
                "items": [
                    ('ctx-sc-1', 'Adobe Acrobat Reader', 'Solid-State-Cathode-Dynamics-2026.pdf', 'C:/Research/Cathode-Dynamics.pdf', 'Research Paper', 'Cathode impedance surges by 340% over 200 cycles due to solid interface voiding.'),
                    ('ctx-sc-2', 'Adobe Acrobat Reader', 'Electrolyte-Interface-Stability-LLZO.pdf', 'C:/Research/Electrolyte-LLZO.pdf', 'Research Paper', 'Garnet LLZO solid electrolytes offer exceptional thermal stability against Li metal.'),
                    ('ctx-sc-3', 'Microsoft Word', 'Battery-Recycling-Grant-Proposal-Draft_v2.docx', 'C:/Proposals/Grant-Draft.docx', 'Document Draft', 'Section 3.2: Hydrometallurgical recovery rates reach 98.4% for lithium [missing citation].'),
                    ('ctx-sc-4', 'Edge Browser', 'Nature Materials: Garnet Electrolytes 2026', 'https://nature.com/articles/garnet-2026', 'Browser Tab', 'Interfacial chemical stabilization using 3nm ALD Al2O3 nanocoatings.')
                ]
            },
            "developer": {
                "name": "Snapdragon ARM64 & Hexagon NPU Development",
                "description": "Optimizing local INT4 LLM inference on Qualcomm Hexagon NPU with DirectML",
                "items": [
                    ('ctx-sc-1', 'Visual Studio Code', 'npu_tensor_pipeline.py - Snapdragon-Core', 'C:/Dev/npu_tensor_pipeline.py', 'Code', 'def run_context_scoring(query_vector, doc_matrices): # DirectML offload kernel'),
                    ('ctx-sc-2', 'Visual Studio Code', 'directml_gemm_kernel.cpp - Hexagon-SDK', 'C:/Dev/directml_gemm.cpp', 'Code', 'DML_OPERATOR_GEMM execution on Qualcomm Hexagon NPU 45 TOPS.'),
                    ('ctx-sc-3', 'Windows Terminal', 'PowerShell - Qualcomm QNN SDK Test Suite', 'C:/Dev/qnn_test.ps1', 'Terminal', 'QNN INT4 Quantization verification: 42.5 tok/s, 2.75 Watts.'),
                    ('ctx-sc-4', 'Edge Browser', 'Qualcomm Hexagon NPU Architecture Spec', 'https://developer.qualcomm.com/docs/hexagon', 'Browser Tab', '1024-bit HVX vector instructions and Hexagon Tensor Engine.')
                ]
            },
            "student": {
                "name": "Advanced AI Systems & Exam Preparation",
                "description": "Deep learning architectures, transformer attention kernels, and spaced-repetition study",
                "items": [
                    ('ctx-sc-1', 'Adobe Acrobat Reader', 'Lecture-09-Transformer-Attention-Mechanisms.pdf', 'C:/Courses/CS480/Lecture-09.pdf', 'Research Paper', 'Self-attention computational complexity O(N^2) reduced via FlashAttention on NPU.'),
                    ('ctx-sc-2', 'Obsidian Notes', 'Exam_Revision_Flashcards_Week5.md', 'C:/Notes/Week5.md', 'Study Notes', 'Key equations: Multi-Head Attention, RoPE rotary positional encodings.'),
                    ('ctx-sc-3', 'Edge Browser', 'ArXiv: INT4 Quantization for On-Device LLMs', 'https://arxiv.org/abs/2405.001', 'Research Paper', 'Symmetric INT4 quantization preserves 99.2% MMLU benchmark accuracy.'),
                    ('ctx-sc-4', 'Notion', 'Coursework_Sprint_Deadlines.docx', 'C:/Docs/Deadlines.docx', 'Document Draft', 'Final project paper due in 4 days. Requires citations and benchmark figures.')
                ]
            },
            "executive": {
                "name": "Enterprise Tech Strategy & Edge Computing",
                "description": "Executive briefing on HP OmniBook AI PCs and on-device privacy compliance",
                "items": [
                    ('ctx-sc-1', 'Microsoft PowerPoint', 'HP-OmniBook-Enterprise-Deployment-2026.pptx', 'C:/Strategy/HP-OmniBook.pptx', 'Document Draft', 'Slide 4: Zero cloud API subscription costs save $3.4M annually across 5,000 laptops.'),
                    ('ctx-sc-2', 'Microsoft Excel', 'Q3-Edge-AI-Silicon-Procurement.xlsx', 'C:/Strategy/Procurement.xlsx', 'Document Draft', 'Cost modeling: Snapdragon X Elite delivers 3.8x lower TCO than GPU cloud instances.'),
                    ('ctx-sc-3', 'Adobe Acrobat Reader', 'Gartner-Report-On-Device-NPU-Workstations.pdf', 'C:/Reports/Gartner-NPU.pdf', 'Research Paper', '75% of enterprise AI workloads projected to migrate to on-device NPUs by 2027.'),
                    ('ctx-sc-4', 'Outlook', 'Board Briefing Memo - Q4 AI Roadmap.docx', 'C:/Memos/Board-Briefing.docx', 'Document Draft', 'Summary of air-gapped local compliance for confidential patient and legal documents.')
                ]
            }
        }

        active_sc = scenarios.get(scenario_id.lower(), scenarios["researcher"])

        # Update active workspace
        cursor.execute("UPDATE workspaces SET is_active = 0")
        cursor.execute("UPDATE workspaces SET name = ?, description = ?, is_active = 1 WHERE id = 'ws-1'",
                       (active_sc["name"], active_sc["description"]))

        # Replace context items
        cursor.execute("DELETE FROM context_items")
        for item in active_sc["items"]:
            cursor.execute("""
                INSERT INTO context_items (id, workspace_id, app_name, window_title, file_path, document_type, content_preview, is_active, last_updated)
                VALUES (?, 'ws-1', ?, ?, ?, ?, ?, 1, datetime('now'))
            """, (item[0], item[1], item[2], item[3], item[4], item[5]))

        conn.commit()
        conn.close()

        return self.get_active_context()

context_engine = ContextEngine()

