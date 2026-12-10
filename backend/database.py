import sqlite3
import json
import os
from typing import Dict, Any, List, Optional
from datetime import datetime

# NEURODESK_DATA_DIR lets Docker keep the database on a persistent volume.
DATA_DIR = os.environ.get("NEURODESK_DATA_DIR", os.path.dirname(os.path.abspath(__file__)))
os.makedirs(DATA_DIR, exist_ok=True)
DB_PATH = os.path.join(DATA_DIR, "neurodesk.db")

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    cursor = conn.cursor()
    
    # 1. Workspaces
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        is_active INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
    )
    """)

    # 2. Context items (active applications, open documents, active tabs)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS context_items (
        id TEXT PRIMARY KEY,
        workspace_id TEXT,
        app_name TEXT NOT NULL,
        window_title TEXT NOT NULL,
        file_path TEXT,
        document_type TEXT,
        content_preview TEXT,
        is_active INTEGER DEFAULT 1,
        last_updated TEXT NOT NULL
    )
    """)

    # 3. Documents
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        file_type TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        raw_text TEXT,
        summary TEXT,
        key_points_json TEXT,
        upload_date TEXT NOT NULL
    )
    """)

    # 4. Study Materials (Flashcards, Quizzes, Study Notes)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS study_materials (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL,
        material_type TEXT NOT NULL,
        content_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (document_id) REFERENCES documents (id) ON DELETE CASCADE
    )
    """)

    # 5. Research Projects & Multi-paper Comparisons
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS research_projects (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        papers_json TEXT NOT NULL,
        literature_review TEXT,
        comparison_matrix_json TEXT,
        created_at TEXT NOT NULL
    )
    """)

    # 6. Coding Assistant Sessions
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS code_snippets (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        language TEXT NOT NULL,
        code TEXT NOT NULL,
        explanation TEXT,
        bugs_json TEXT,
        optimizations_json TEXT,
        created_at TEXT NOT NULL
    )
    """)

    # 7. AI Memories
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY,
        query TEXT NOT NULL,
        answer TEXT NOT NULL,
        context_tag TEXT,
        category TEXT,
        timestamp TEXT NOT NULL,
        metadata_json TEXT
    )
    """)

    # 8. NPU Telemetry History & System Config
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS npu_telemetry (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp TEXT NOT NULL,
        tops_current REAL NOT NULL,
        tops_max REAL DEFAULT 45.0,
        power_watts REAL NOT NULL,
        temperature_c REAL NOT NULL,
        active_model TEXT NOT NULL,
        npu_load_percent REAL NOT NULL,
        mode TEXT NOT NULL
    )
    """)

    # 9. System settings
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )
    """)

    # 10. Local action ledger. Keeps every ambient recommendation visible and
    # user-approved before NeuroDesk acts on workspace context.
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS action_ledger (
        id TEXT PRIMARY KEY,
        action_id TEXT NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        scope_json TEXT NOT NULL,
        evidence_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        completed_at TEXT
    )
    """)

    # 11. Every real LLM call, with the speed numbers Ollama measured.
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS llm_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt_tokens INTEGER DEFAULT 0,
        output_tokens INTEGER DEFAULT 0,
        tokens_per_sec REAL DEFAULT 0,
        ttft_ms REAL DEFAULT 0,
        total_ms REAL DEFAULT 0,
        created_at TEXT NOT NULL
    )
    """)

    # 12. Vector index for semantic search (RAG). One row per text chunk.
    #     owner_type is 'document' or 'memory'; vector is float32 bytes.
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS chunks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner_type TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        text TEXT NOT NULL,
        embed_model TEXT NOT NULL,
        vector BLOB NOT NULL
    )
    """)
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_chunks_owner ON chunks(owner_type, owner_id)")

    # 13. Spaced-repetition state per flashcard (SuperMemo SM-2).
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS flashcard_reviews (
        card_id TEXT PRIMARY KEY,
        ease_factor REAL NOT NULL DEFAULT 2.5,
        interval_days REAL NOT NULL DEFAULT 0,
        repetitions INTEGER NOT NULL DEFAULT 0,
        due_at TEXT,
        last_grade TEXT,
        updated_at TEXT
    )
    """)

    # Migrations for databases created by older versions.
    _add_column_if_missing(cursor, "documents", "study_notes", "TEXT")
    _add_column_if_missing(cursor, "documents", "topics_json", "TEXT")
    _add_column_if_missing(cursor, "documents", "ai_generated", "INTEGER DEFAULT 0")
    _add_column_if_missing(cursor, "research_projects", "common_themes_json", "TEXT")
    _add_column_if_missing(cursor, "action_ledger", "result", "TEXT")

    conn.commit()
    conn.close()


def _add_column_if_missing(cursor, table: str, column: str, decl: str):
    cols = {row[1] for row in cursor.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        cursor.execute(f"ALTER TABLE {table} ADD COLUMN {column} {decl}")

if __name__ == "__main__":
    init_db()
    print("NeuroDesk local SQLite database initialized at:", DB_PATH)
