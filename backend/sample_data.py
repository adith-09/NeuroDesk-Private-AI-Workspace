import json
import sqlite3
from database import get_connection, init_db

def seed_sample_data():
    init_db()
    conn = get_connection()
    cursor = conn.cursor()

    # Clear old data to ensure fresh, clean state
    cursor.execute("DELETE FROM workspaces")
    cursor.execute("DELETE FROM context_items")
    cursor.execute("DELETE FROM documents")
    cursor.execute("DELETE FROM study_materials")
    cursor.execute("DELETE FROM research_projects")
    cursor.execute("DELETE FROM code_snippets")
    cursor.execute("DELETE FROM memories")
    cursor.execute("DELETE FROM npu_telemetry")
    cursor.execute("DELETE FROM settings")

    # 1. Workspaces
    cursor.execute("""
        INSERT INTO workspaces (id, name, description, is_active, created_at)
        VALUES ('ws-1', 'Snapdragon AI & CleanTech Workspace', 'On-device Snapdragon NPU acceleration, clean energy materials, and low-power software development.', 1, '2026-09-01 09:00:00')
    """)

    # 2. Context items (currently open files/windows on user's HP Snapdragon PC)
    context_data = [
        (
            'ctx-1', 'ws-1', 'Adobe Acrobat Reader', 'Solid-State-Cathode-Dynamics-2026.pdf',
            'C:/Users/pvdha/Documents/Research/Solid-State-Cathode-Dynamics-2026.pdf', 'Research Paper',
            'Investigating interfacial lithium diffusion impedance in garnet-type solid electrolyte interfaces at high C-rates.', 1, '2026-09-30 21:55:00'
        ),
        (
            'ctx-2', 'ws-1', 'Adobe Acrobat Reader', 'Electrolyte-Interface-Stability-LLZO.pdf',
            'C:/Users/pvdha/Documents/Research/Electrolyte-Interface-Stability-LLZO.pdf', 'Research Paper',
            'Garnet-structured Li7La3Zr2O12 (LLZO) solid-state electrolytes exhibit superior chemical stability against metallic lithium anodes.', 1, '2026-09-30 21:52:00'
        ),
        (
            'ctx-3', 'ws-1', 'Microsoft Word', 'Battery-Recycling-Grant-Proposal-Draft_v2.docx',
            'C:/Users/pvdha/Documents/Proposals/Battery-Recycling-Grant-Proposal-Draft_v2.docx', 'Document Draft',
            'Section 3.2: Hydrometallurgical recovery rates reach 98.4% for lithium and 99.1% for cobalt. [Missing citation for leaching kinetics].', 1, '2026-09-30 21:48:00'
        ),
        (
            'ctx-4', 'ws-1', 'Visual Studio Code', 'npu_tensor_pipeline.py - Snapdragon-Core',
            'C:/Users/pvdha/Desktop/Snapdrogon/backend/ai_service.py', 'Code',
            'def run_npu_inference(tensor_batch): # DirectML execution provider offload to Hexagon NPU', 1, '2026-09-30 21:58:00'
        ),
        (
            'ctx-5', 'ws-1', 'Edge Browser', 'Qualcomm Snapdragon X Elite NPU Architecture Guide',
            'https://developer.qualcomm.com/docs/hexagon-npu-45-tops-directml', 'Browser Tab',
            'Hexagon NPU delivers 45 TOPS peak performance at less than 3.5 Watts of system power.', 1, '2026-09-30 21:40:00'
        )
    ]
    cursor.executemany("""
        INSERT INTO context_items (id, workspace_id, app_name, window_title, file_path, document_type, content_preview, is_active, last_updated)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, context_data)

    # 3. Documents (Pre-uploaded papers and guides)
    doc1_text = """
    SOLID-STATE CATHODE DYNAMICS IN NEXT-GENERATION ENERGY STORAGE
    Authors: Dr. Elena Vance, Dr. Marcus Thorne (Clean Energy Laboratory)
    
    Abstract:
    Solid-state lithium batteries promise volumetric energy densities surpassing 1000 Wh/L, eliminating flammable liquid organic electrolytes.
    However, chemo-mechanical degradation at the solid cathode/electrolyte interface remains the paramount bottleneck limiting cyclic lifespan.
    In this investigation, we examine lithium cobalt oxide (LCO) and nickel-rich NMC811 integrated with cubic garnet Li7La3Zr2O12 (LLZO) electrolytes.
    
    Key Findings:
    1. Interfacial resistance surges by 340% after 200 cycles due to micro-void nucleation at the solid-solid boundary.
    2. Atomic layer deposition (ALD) of amorphous Al2O3 nanocoatings (3 nm) reduces void growth by 78%, extending retention to 89.4% over 800 cycles.
    3. Low thermal conductance of solid electrolytes requires optimized operational thermal envelope (< 45°C).
    
    Conclusion:
    Surface passivation and compliant interlayers provide a commercially viable roadmap for high-rate solid-state cell manufacture.
    """
    doc1_summary = "Pioneering study evaluating interfacial degradation mechanisms in solid-state lithium cells. Proposes a 3nm ALD Al2O3 protective coating that attenuates resistance escalation by 78% and extends cyclic retention past 800 cycles."
    doc1_kp = json.dumps([
        "Solid-state cells achieve >1000 Wh/L energy density but suffer from solid-solid boundary voiding.",
        "Interfacial resistance climbs 340% without protective buffers over 200 cycles.",
        "3nm ALD Al2O3 nanocoatings preserve 89.4% capacity after 800 cycles at 1C discharge rate.",
        "Operational temperature should remain under 45°C to avoid accelerated micro-cracking."
    ])

    doc2_text = """
    HYDROMETALLURGICAL RECOVERY AND RECYCLING OF LITHIUM-ION BATTERY CATHODES
    Authors: GreenCycle Consortium & CleanTech Research Institute
    
    Abstract:
    With the exponential surge in electric mobility, spent battery recycling has evolved into both an ecological urgency and strategic raw material security priority.
    This paper introduces an energy-efficient organic acid leaching protocol utilizing citric acid and hydrogen peroxide as a reducing agent.
    
    Experimental Results:
    1. Leaching efficiency achieves 98.4% for Cobalt and 97.8% for Lithium at 80°C within 120 minutes.
    2. Carbon footprint is reduced by 64% compared to traditional pyrometallurgical smelting.
    3. Direct precursor resynthesis produces regenerated NMC622 cathode material with 96.2% initial electrochemical capacity.
    
    Conclusion:
    Closed-loop hydrometallurgical recycling circumvents toxic sulfur dioxide emissions and yields economic parity with virgin mined precursors.
    """
    doc2_summary = "Comprehensive analysis of a sustainable organic acid hydrometallurgical process for spent EV battery recycling. Demonstrates 98.4% Co and 97.8% Li recovery with 64% lower carbon emissions than smelting."
    doc2_kp = json.dumps([
        "Organic acid leaching (citric acid + H2O2) recovers 98.4% Co and 97.8% Li.",
        "Eliminates sulfur dioxide emissions typical of pyrometallurgical methods.",
        "Reduces recycling carbon footprint by 64% relative to conventional smelting.",
        "Regenerated NMC622 cathode achieves 96.2% parity with virgin material."
    ])

    doc3_text = """
    QUALCOMM SNAPDRAGON X ELITE: ON-DEVICE NPU ACCELERATION & EFFICIENCY ARCHITECTURE
    System Architecture Whitepaper
    
    The Qualcomm Snapdragon X Elite platform introduces the Hexagon NPU capable of 45 Trillion Operations Per Second (45 TOPS).
    Optimized for Windows on ARM64, the architecture unifies 12 high-performance Oryon CPU cores, Adreno GPU, and Hexagon NPU with 136 GB/s memory bandwidth.
    
    Key Innovations:
    1. DirectML and Qualcomm Neural Processing SDK (QNN) integration for hardware-accelerated local LLMs.
    2. Sub-4 Watt peak power envelope during continuous 42 tokens/second local Llama-3.2 INT4 inference.
    3. Complete data privacy: 100% on-device RAG processing without telemetry egress.
    """
    doc3_summary = "Hardware guide detailing the 45 TOPS Hexagon NPU on Snapdragon X Elite. Outlines sub-4W power efficiency, 136 GB/s memory bus, DirectML/QNN runtime integration, and 100% offline data privacy."
    doc3_kp = json.dumps([
        "45 TOPS dedicated Hexagon NPU performance.",
        "Sub-4 Watt power envelope during continuous local LLM token generation.",
        "136 GB/s unified memory bandwidth prevents memory starvation.",
        "Zero-cloud telemetry ensures complete user data sovereignty."
    ])

    docs_insert = [
        ('doc-1', 'Solid-State-Cathode-Dynamics-2026.pdf', 'pdf', 2450000, doc1_text, doc1_summary, doc1_kp, '2026-09-28 14:20:00'),
        ('doc-2', 'Battery-Recycling-Hydrometallurgy.pdf', 'pdf', 1820000, doc2_text, doc2_summary, doc2_kp, '2026-09-29 11:15:00'),
        ('doc-3', 'Snapdragon-X-Elite-NPU-Whitepaper.pdf', 'pdf', 3120000, doc3_text, doc3_summary, doc3_kp, '2026-09-30 08:30:00')
    ]
    cursor.executemany("""
        INSERT INTO documents (id, filename, file_type, file_size, raw_text, summary, key_points_json, upload_date)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, docs_insert)

    # 4. Study Materials (Flashcards & Quizzes)
    flashcards_doc1 = [
        {"id": "fc-101", "question": "What is the primary degradation mechanism at the solid-state cathode interface?", "answer": "Micro-void nucleation and chemo-mechanical interfacial resistance surge (up to 340% over 200 cycles).", "category": "Electrochemistry", "difficulty": "Hard"},
        {"id": "fc-102", "question": "How thick is the ALD Al2O3 protective coating applied to the cathode?", "answer": "3 nanometers, which reduces void growth by 78%.", "category": "Materials Science", "difficulty": "Medium"},
        {"id": "fc-103", "question": "What is the target energy density promised by solid-state cells?", "answer": "Surpassing 1000 Wh/L volumetric energy density.", "category": "Performance", "difficulty": "Easy"}
    ]
    quiz_doc1 = [
        {
            "id": "qz-101",
            "question": "By how much does interfacial resistance rise after 200 cycles without coating?",
            "options": ["45%", "120%", "340%", "780%"],
            "correct_index": 2,
            "explanation": "The paper observed a 340% surge in interfacial impedance caused by mechanical contact loss."
        },
        {
            "id": "qz-102",
            "question": "What is the recommended maximum operating temperature to avoid accelerated micro-cracking?",
            "options": ["25°C", "45°C", "65°C", "90°C"],
            "correct_index": 1,
            "explanation": "Thermal analysis indicated that keeping cell temperatures under 45°C preserves interfacial contact."
        }
    ]
    cursor.execute("""
        INSERT INTO study_materials (id, document_id, material_type, content_json, created_at)
        VALUES ('sm-1', 'doc-1', 'flashcards', ?, '2026-09-28 14:25:00')
    """, (json.dumps(flashcards_doc1),))
    cursor.execute("""
        INSERT INTO study_materials (id, document_id, material_type, content_json, created_at)
        VALUES ('sm-2', 'doc-1', 'quiz', ?, '2026-09-28 14:26:00')
    """, (json.dumps(quiz_doc1),))

    # 5. Research Projects
    matrix_data = [
        {
            "dimension": "Focus Material",
            "papers": {
                "Solid-State Cathode Dynamics": "Garnet LLZO + NMC811 / LCO",
                "Hydrometallurgical Recovery": "Spent NMC622 + Citric Acid Leachate",
                "Snapdragon NPU Whitepaper": "Silicon-Germanium / Hexagon Cores"
            }
        },
        {
            "dimension": "Primary Metric",
            "papers": {
                "Solid-State Cathode Dynamics": "89.4% capacity retention after 800 cycles",
                "Hydrometallurgical Recovery": "98.4% Cobalt & 97.8% Lithium recovery rate",
                "Snapdragon NPU Whitepaper": "45 TOPS at < 3.5 Watts system power"
            }
        },
        {
            "dimension": "Sustainability & Impact",
            "papers": {
                "Solid-State Cathode Dynamics": "Eliminates flammable organic solvents",
                "Hydrometallurgical Recovery": "64% reduction in CO2 emissions vs smelting",
                "Snapdragon NPU Whitepaper": "Zero cloud network footprint & low energy draw"
            }
        }
    ]
    lit_review_sample = """# Synthesis: Next-Gen Battery Materials & Low-Power Edge Analytics

### Overview
This multi-paper analysis explores the symbiotic intersection between clean mobility materials (solid-state electrolyte interfaces and closed-loop hydrometallurgical recycling) and on-device computational modeling powered by Snapdragon NPUs.

### Comparative Findings
1. **Interfacial Integrity:** Vance et al. establish that solid-state interfaces require nanoscale passivations (3nm Al2O3) to prevent 340% impedance spikes.
2. **Circular Economy:** GreenCycle Consortium demonstrates that closed-loop organic leaching produces regenerated NMC cathodes with 96.2% capacity parity.
3. **Edge Optimization:** Processing dense materials simulation matrices on Snapdragon Hexagon NPUs achieves real-time predictions without transmitting proprietary chemical formulations over cloud networks.
"""
    cursor.execute("""
        INSERT INTO research_projects (id, title, papers_json, literature_review, comparison_matrix_json, created_at)
        VALUES ('rp-1', 'Next-Gen Clean Energy & Edge Computing Synthesis', ?, ?, ?, '2026-09-29 16:00:00')
    """, (
        json.dumps(["Solid-State-Cathode-Dynamics-2026.pdf", "Battery-Recycling-Hydrometallurgy.pdf", "Snapdragon-X-Elite-NPU-Whitepaper.pdf"]),
        lit_review_sample,
        json.dumps(matrix_data)
    ))

    # 6. Coding Assistant Sessions
    sample_code = """# Snapdragon NPU Context Inference Kernel
import time
import numpy as np

def run_context_scoring(query_vector, document_matrices):
    \"\"\"Calculates cosine similarities across active document embeddings.\"\"\"
    results = []
    try:
        # NOTE: Non-idiomatic iteration & unclosed file descriptor demo
        f = open("telemetry.log", "a")
        f.write(f"Scoring started at {time.time()}\\n")
        
        for i in range(len(document_matrices)):
            doc = document_matrices[i]
            # Vector dot product
            similarity = np.dot(query_vector, doc) / (np.linalg.norm(query_vector) * np.linalg.norm(doc))
            results.append((i, float(similarity)))
            
    except Exception:
        print("An error occurred during scoring calculation")
        
    return sorted(results, key=lambda x: x[1], reverse=True)
"""
    sample_bugs = [
        {"severity": "High", "line": "Line 9", "title": "Unclosed File Resource", "description": "file handle 'f' opened without 'with open(...)' context manager. May leak file descriptors on exceptions.", "fix": "Use 'with open(\"telemetry.log\", \"a\") as f:'"},
        {"severity": "Warning", "line": "Line 18", "title": "Broad Exception Catching", "description": "Catching 'Exception' swallows critical errors and interrupts.", "fix": "Catch specific exceptions like (IOError, ValueError)."},
        {"severity": "Minor", "line": "Line 12", "title": "Non-idiomatic range(len(...))", "description": "Prefer enumerate(document_matrices) for cleaner, safer indexing.", "fix": "for i, doc in enumerate(document_matrices):"}
    ]
    sample_opts = [
        {"type": "Snapdragon DirectML NPU", "suggestion": "Batch the dot products into a single GEMM tensor call executed on Hexagon NPU.", "impact": "3.8x faster execution, 70% lower battery drain."},
        {"type": "ARM64 SIMD Vectorization", "suggestion": "Compile with ARM NEON flags for hardware vectorized norm computation.", "impact": "2.1x speedup on Snapdragon Oryon CPU cores."}
    ]
    cursor.execute("""
        INSERT INTO code_snippets (id, title, language, code, explanation, bugs_json, optimizations_json, created_at)
        VALUES ('cs-1', 'npu_context_scoring.py', 'python', ?, 'Calculates cosine similarity across document embeddings with NPU-ready vectorized dot products.', ?, ?, '2026-09-30 18:30:00')
    """, (sample_code, json.dumps(sample_bugs), json.dumps(sample_opts)))

    # 7. AI Memories (including the exact prompt example: "What was the AWS issue I worked on last month?")
    memories_data = [
        (
            'mem-1',
            'What was the AWS issue I worked on last month?',
            'On August 24, you diagnosed an AWS Lambda 504 Gateway Timeout caused by cold-start latency (1,840ms p99) during peak traffic. You resolved it by configuring Provisioned Concurrency (min: 2) and migrating the execution runtime to AWS Graviton3 (ARM64), which decreased cold start latency to 142ms and cut function cost by 22%.',
            'AWS Lambda, Cloud Infrastructure, ARM64',
            'DevOps & Cloud',
            '2026-08-24 16:45:00',
            json.dumps({"service": "AWS Lambda", "status": "Resolved", "latency_reduction": "92%", "runtime": "Graviton3"})
        ),
        (
            'mem-2',
            'What were the key degradation metrics for the LLZO solid-state paper?',
            'The paper found that interfacial resistance increased by 340% over 200 cycles due to micro-void nucleation. An atomic layer deposition of 3nm Al2O3 nanocoating reduced void growth by 78% and sustained 89.4% retention over 800 cycles.',
            'Research, Solid-State, Battery',
            'CleanTech Research',
            '2026-09-28 15:10:00',
            json.dumps({"paper": "Solid-State Cathode Dynamics", "retention": "89.4%", "cycles": 800})
        ),
        (
            'mem-3',
            'How did we configure ONNX Runtime for the Snapdragon NPU?',
            'We initialized the InferenceSession with the DirectML execution provider options targeting the Qualcomm Hexagon NPU device ID. We confirmed INT4 quantized Llama-3.2 weights run at 42.5 tokens/sec within a 3.2W power profile.',
            'Snapdragon, NPU, DirectML, AI',
            'AI Acceleration',
            '2026-09-29 19:20:00',
            json.dumps({"npu": "Hexagon", "tops": 45, "quantization": "INT4", "speed": "42.5 tok/s"})
        ),
        (
            'mem-4',
            'What acid concentration gave optimal leaching in the battery recycling report?',
            'Optimal recovery was achieved with 1.5 M citric acid and 1.5 vol% H2O2 at 80°C for 120 minutes, yielding 98.4% Cobalt and 97.8% Lithium recovery.',
            'Recycling, Hydrometallurgy, Chemical Engineering',
            'CleanTech Research',
            '2026-09-30 10:15:00',
            json.dumps({"recovery_co": "98.4%", "recovery_li": "97.8%", "reagents": "Citric Acid + H2O2"})
        )
    ]
    cursor.executemany("""
        INSERT INTO memories (id, query, answer, context_tag, category, timestamp, metadata_json)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, memories_data)

    # 8. NPU Telemetry
    cursor.execute("""
        INSERT INTO npu_telemetry (timestamp, tops_current, tops_max, power_watts, temperature_c, active_model, npu_load_percent, mode)
        VALUES ('2026-09-30 21:59:00', 36.8, 45.0, 2.75, 41.2, 'Llama-3.2-3B-Instruct (INT4 Hexagon QNN)', 41.5, 'Balanced High-Performance')
    """)

    # 9. Default settings
    settings_data = [
        ('accelerator', 'Qualcomm Hexagon NPU (DirectML / QNN)'),
        ('npu_power_profile', 'Balanced (Performance & Thermal Optimal)'),
        ('active_model', 'Llama-3.2-3B-Instruct (INT4 QNN Optimized)'),
        ('privacy_vault', 'Enforced - Zero Cloud Egress'),
        ('context_engine_sensitivity', 'High (Proactive Suggestions Enabled)'),
        ('embedding_model', 'BGE-micro-v2 (On-Device ARM64 Vectorized)'),
        ('battery_conservation_mode', 'Auto-throttle above 60°C')
    ]
    cursor.executemany("INSERT INTO settings (key, value) VALUES (?, ?)", settings_data)

    conn.commit()
    conn.close()
    print("NeuroDesk seed sample data loaded successfully!")

if __name__ == "__main__":
    seed_sample_data()
