"""
NeuroDesk AI service: every feature here is produced by a real local language model
(via llm.py -> Ollama). No canned answers.

Pattern used throughout:
  1. Build a prompt that contains the user's actual content.
  2. Give the model a JSON Schema so its answer is machine-readable.
  3. Validate / clean the result in Python before returning it.
"""
import ast
import os
import random
import re
import uuid
from typing import Any, Dict, List, Optional

import llm
import system_info

SYSTEM_PROMPT = (
    "You are NeuroDesk, a private AI assistant running entirely on the user's own computer. "
    "Be accurate and concise. Only use facts present in the provided material; if the material "
    "does not contain something, say so instead of inventing it."
)

# ~1 word = 1.3 tokens. 1,900 words (~2,500 tokens) leaves room for the answer inside the
# 4,096-token context window set in llm.py. Longer documents go through _condense_long_text.
MAX_INPUT_WORDS = int(os.environ.get("NEURODESK_MAX_INPUT_WORDS", "1900"))


def _clip(text: str, max_words: int = MAX_INPUT_WORDS) -> str:
    words = text.split()
    return text if len(words) <= max_words else " ".join(words[:max_words]) + " …[truncated]"


def _condense_long_text(title: str, text: str) -> str:
    """Map-reduce for long documents: summarise sections, then work from the section notes.

    A 3B model has a limited context window, so a 40-page PDF can't go in one prompt.
    We split it into ~1,800-word sections, take notes on up to 6 of them (evenly spread),
    and hand those notes to the final prompt instead of the raw text.
    """
    words = text.split()
    if len(words) <= MAX_INPUT_WORDS:
        return text
    section = 1800
    sections = [" ".join(words[i:i + section]) for i in range(0, len(words), section)]
    if len(sections) > 6:
        step = len(sections) / 6
        sections = [sections[int(i * step)] for i in range(6)]
    notes = []
    for i, sec in enumerate(sections, 1):
        out = llm.generate(
            f"Document: {title}\nSection {i} of {len(sections)}:\n\n{sec}\n\n"
            "Write 5-8 bullet points capturing the concrete facts, numbers, methods and conclusions in this section.",
            system=SYSTEM_PROMPT, task="summarize-section", max_tokens=400,
        )
        notes.append(f"Section {i} notes:\n{out['text'].strip()}")
    return "\n\n".join(notes)


class AIService:
    # ------------------------------------------------------------ telemetry

    def get_telemetry(self) -> Dict[str, Any]:
        """Measured hardware + model status. Nothing here is simulated."""
        hw = system_info.hardware_profile()
        live = system_info.live_telemetry()
        st = llm.status()
        usage = llm.usage_stats()
        last = usage.get("last_run") or {}

        loaded = next((m for m in st["loaded_models"] if m["name"] == st["chat_model"]), None)
        if hw["is_snapdragon"]:
            accelerator = "Qualcomm Hexagon NPU / Adreno GPU"
        elif hw["gpu_name"]:
            accelerator = f"{hw['gpu_name']} (CUDA)"
        else:
            accelerator = "CPU"

        return {
            "device": hw["cpu_name"],
            "accelerator": accelerator,
            "hardware": hw,
            "live": live,
            "ai": {
                "engine": st["engine"],
                "online": st["online"],
                "model": st["chat_model"],
                "model_ready": st["chat_model_ready"],
                "embed_model": st["embed_model"],
                "embed_model_ready": st["embed_model_ready"],
                "loaded": loaded is not None,
                "processor": loaded["processor"] if loaded else None,
                "error": st["error"],
                "last_tokens_per_sec": last.get("tokens_per_sec"),
                "last_ttft_ms": last.get("ttft_ms"),
                "avg_tokens_per_sec": usage.get("avg_tokens_per_sec"),
            },
            "usage": usage,
            # The model runs on localhost; no document text is sent to any remote server.
            "is_offline": True,
        }

    # ------------------------------------------------------------ documents

    def analyze_document(self, title: str, text: str) -> Dict[str, Any]:
        """Summary, key points, study notes and topics in one model call."""
        material = _condense_long_text(title, text)
        schema = {
            "type": "object",
            "properties": {
                "summary": {"type": "string"},
                "key_points": {"type": "array", "items": {"type": "string"}},
                "study_notes": {"type": "string"},
                "topics": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["summary", "key_points", "study_notes", "topics"],
        }
        prompt = (
            f"Document title: {title}\n\nDocument content:\n\"\"\"\n{_clip(material)}\n\"\"\"\n\n"
            "Return JSON with:\n"
            "- summary: a 3-5 sentence executive summary of what this document actually says.\n"
            "- key_points: 4-6 specific takeaways (include concrete numbers or names where present).\n"
            "- study_notes: well-organised study notes in Markdown, using '### ' headings and '- ' bullets, "
            "covering the main concepts, important facts/figures, and practical implications.\n"
            "- topics: 3-7 short topic phrases (1-4 words each) naming the main subjects."
        )
        out = llm.generate_json(prompt, schema, system=SYSTEM_PROMPT, task="analyze-document", max_tokens=1200)
        d = out["data"]
        return {
            "summary": d.get("summary", "").strip(),
            "key_points": [k.strip() for k in d.get("key_points", []) if k.strip()][:8],
            "study_notes": d.get("study_notes", "").strip(),
            "topics": _clean_topics(d.get("topics", [])),
            "stats": out["stats"],
        }

    def generate_flashcards(self, title: str, text: str, count: int = 6) -> List[Dict[str, str]]:
        schema = {
            "type": "object",
            "properties": {
                "cards": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "question": {"type": "string"},
                            "answer": {"type": "string"},
                            "category": {"type": "string"},
                            "difficulty": {"type": "string", "enum": ["Easy", "Medium", "Hard"]},
                        },
                        "required": ["question", "answer", "category", "difficulty"],
                    },
                }
            },
            "required": ["cards"],
        }
        prompt = (
            f"Create {count} study flashcards from this document.\nTitle: {title}\n\n\"\"\"\n"
            f"{_clip(_condense_long_text(title, text))}\n\"\"\"\n\n"
            "Each card tests one specific fact or concept from the document. Answers should be 1-2 sentences. "
            "category is a 1-3 word subject label."
        )
        out = llm.generate_json(prompt, schema, system=SYSTEM_PROMPT, task="flashcards")
        cards = []
        for c in out["data"].get("cards", [])[:count + 2]:
            if c.get("question") and c.get("answer"):
                cards.append({
                    "id": f"fc-{uuid.uuid4().hex[:6]}",
                    "question": c["question"].strip(),
                    "answer": c["answer"].strip(),
                    "category": (c.get("category") or "General").strip(),
                    "difficulty": c.get("difficulty") if c.get("difficulty") in ("Easy", "Medium", "Hard") else "Medium",
                })
        return cards

    def generate_quiz(self, title: str, text: str, count: int = 5) -> List[Dict[str, Any]]:
        schema = {
            "type": "object",
            "properties": {
                "questions": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "question": {"type": "string"},
                            "correct_answer": {"type": "string"},
                            "wrong_answers": {"type": "array", "items": {"type": "string"}},
                            "explanation": {"type": "string"},
                        },
                        "required": ["question", "correct_answer", "wrong_answers", "explanation"],
                    },
                }
            },
            "required": ["questions"],
        }
        prompt = (
            f"Write a {count}-question multiple-choice quiz about this document.\nTitle: {title}\n\n\"\"\"\n"
            f"{_clip(_condense_long_text(title, text))}\n\"\"\"\n\n"
            "For each question give the correct answer, exactly 3 plausible but wrong answers, and a one-sentence "
            "explanation that cites the document."
        )
        out = llm.generate_json(prompt, schema, system=SYSTEM_PROMPT, task="quiz")
        quiz = []
        for q in out["data"].get("questions", [])[:count + 2]:
            wrong = [w.strip() for w in q.get("wrong_answers", []) if w and w.strip()][:3]
            correct = (q.get("correct_answer") or "").strip()
            if not q.get("question") or not correct or len(wrong) < 2:
                continue
            # Models tend to put the right answer first; shuffle so it isn't always option A.
            options = wrong + [correct]
            random.shuffle(options)
            quiz.append({
                "id": f"q-{uuid.uuid4().hex[:6]}",
                "question": q["question"].strip(),
                "options": options,
                "correct_index": options.index(correct),
                "explanation": (q.get("explanation") or "").strip(),
            })
        return quiz

    # ------------------------------------------------------------ research

    def compare_papers(self, papers: List[Dict[str, Any]]) -> Dict[str, Any]:
        """papers: [{title, text}] -> comparison matrix + literature review + themes."""
        profile_schema = {
            "type": "object",
            "properties": {
                "focus": {"type": "string"},
                "methodology": {"type": "string"},
                "key_findings": {"type": "string"},
                "strengths": {"type": "string"},
                "limitations": {"type": "string"},
            },
            "required": ["focus", "methodology", "key_findings", "strengths", "limitations"],
        }
        per_paper_words = 1500
        profiles = []
        for p in papers:
            out = llm.generate_json(
                f"Paper: {p['title']}\n\n\"\"\"\n{_clip(p['text'], per_paper_words)}\n\"\"\"\n\n"
                "Describe this paper in JSON. Each field is ONE concise sentence (max 30 words). "
                "If the text doesn't say, write 'Not stated'.",
                profile_schema, system=SYSTEM_PROMPT, task="paper-profile", max_tokens=500,
            )
            profiles.append({"title": p["title"], **out["data"]})

        dims = [
            ("Primary Focus", "focus"),
            ("Methodology", "methodology"),
            ("Key Findings", "key_findings"),
            ("Key Strengths", "strengths"),
            ("Observed Limitations", "limitations"),
        ]
        matrix = [
            {"dimension": label, "papers": {pr["title"]: pr.get(key, "Not stated") for pr in profiles}}
            for label, key in dims
        ]

        profile_text = "\n\n".join(
            f"[{i + 1}] {pr['title']}\n" + "\n".join(f"- {label}: {pr.get(key, '')}" for label, key in dims)
            for i, pr in enumerate(profiles)
        )
        # The review is prose, so it's generated as free Markdown text: small models write much
        # better (and longer) prose when they aren't also forced to escape it inside a JSON string.
        review_out = llm.generate(
            f"Here are structured notes on {len(profiles)} papers:\n\n{profile_text}\n\n"
            "Write a comparative literature review in Markdown, 250-400 words, with exactly these sections:\n"
            "### Synthesis\n### Agreements and Differences\n### Research Gaps\n"
            "Write full paragraphs. Cite papers as [1], [2]. Use only the notes above.",
            system=SYSTEM_PROMPT, task="literature-review", max_tokens=900, temperature=0.4,
        )
        review = review_out["text"].strip()
        themes_out = llm.generate_json(
            f"Notes on {len(profiles)} papers:\n\n{profile_text}\n\n"
            "List 3-6 short themes (2-4 words each) that these papers have in common, or that best describe them.",
            {"type": "object", "properties": {"common_themes": {"type": "array", "items": {"type": "string"}}},
             "required": ["common_themes"]},
            system=SYSTEM_PROMPT, task="common-themes", max_tokens=150,
        )
        refs = "\n".join(f"[{i + 1}] {pr['title']}" for i, pr in enumerate(profiles))
        review = f"# Comparative Literature Review\n\n{review}\n\n### References\n{refs}"
        return {
            "matrix": matrix,
            "literature_review": review,
            "citations_count": len(profiles),
            "common_themes": _clean_topics(themes_out["data"].get("common_themes", []))[:6],
        }

    # ------------------------------------------------------------ coding

    def analyze_code(self, code: str, language: str = "python") -> Dict[str, Any]:
        bugs: List[Dict[str, Any]] = []

        # Deterministic check first: Python's own parser finds real syntax errors exactly.
        if language.lower() == "python":
            try:
                ast.parse(code)
            except SyntaxError as e:
                bugs.append({
                    "severity": "High",
                    "line": f"Line {e.lineno}",
                    "title": "Syntax Error",
                    "description": f"{e.msg} (detected by Python's parser).",
                    "fix": (e.text or "").strip() and f"Check this line: {e.text.strip()}" or "Fix the syntax at this line.",
                })

        numbered = "\n".join(f"{i + 1:>4}| {line}" for i, line in enumerate(code.splitlines()))
        schema = {
            "type": "object",
            "properties": {
                "explanation": {"type": "string"},
                "bugs": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "severity": {"type": "string", "enum": ["High", "Warning", "Minor", "Info"]},
                            "line": {"type": "string"},
                            "title": {"type": "string"},
                            "description": {"type": "string"},
                            "fix": {"type": "string"},
                        },
                        "required": ["severity", "line", "title", "description", "fix"],
                    },
                },
                "optimizations": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "type": {"type": "string"},
                            "suggestion": {"type": "string"},
                            "impact": {"type": "string"},
                        },
                        "required": ["type", "suggestion", "impact"],
                    },
                },
                "documentation": {"type": "string"},
                "overall": {"type": "string"},
            },
            "required": ["explanation", "bugs", "optimizations", "documentation", "overall"],
        }
        prompt = (
            f"Review this {language} code (line numbers on the left):\n\n{_clip(numbered, 1600)}\n\n"
            "Return JSON:\n"
            "- explanation: 2-4 sentences on what the code does.\n"
            "- bugs: real defects only (resource leaks, wrong logic, unhandled errors, security issues). "
            "line is like 'Line 12'. Empty list if none.\n"
            "- optimizations: 1-3 concrete performance or readability improvements.\n"
            "- documentation: a docstring/comment block for the main function or module.\n"
            "- overall: one short sentence assessing code quality."
        )
        out = llm.generate_json(prompt, schema, system=SYSTEM_PROMPT, task="code-review", max_tokens=1200)
        d = out["data"]
        bugs.extend(b for b in d.get("bugs", []) if b.get("title"))
        if not bugs:
            bugs.append({
                "severity": "Info", "line": "General", "title": "No defects found",
                "description": "The local model did not find bugs in this code.", "fix": "—",
            })
        return {
            "explanation": d.get("explanation", "").strip(),
            "bugs": bugs,
            "optimizations": [o for o in d.get("optimizations", []) if o.get("suggestion")],
            "documentation": d.get("documentation", "").strip(),
            "hardware_rating": d.get("overall", "").strip(),
            "stats": out["stats"],
        }

    def convert_pseudocode(self, pseudocode: str, target_lang: str = "python") -> str:
        out = llm.generate(
            f"Convert this pseudocode into clean, working {target_lang} code with brief comments.\n\n"
            f"{pseudocode}\n\nReply with only the code, no explanation.",
            system="You are an expert programmer. Output only code.", task="pseudocode", temperature=0.2,
        )
        return _strip_code_fences(out["text"])

    # ------------------------------------------------------------ question answering

    def build_rag_messages(self, question: str, passages: List[Dict[str, Any]],
                           history: Optional[List[Dict[str, str]]] = None) -> List[Dict[str, str]]:
        """Prompt for 'answer from my documents', with numbered sources the model must cite."""
        context = "\n\n".join(
            f"[{i + 1}] (from \"{p['source']}\")\n{p['text']}" for i, p in enumerate(passages)
        ) or "(no matching passages found)"
        system = (
            SYSTEM_PROMPT + " Answer the user's question using ONLY the numbered source passages below. "
            "Cite sources inline like [1] or [2]. If the passages don't contain the answer, say "
            "'I couldn't find that in your documents.'\n\nSOURCES:\n" + context
        )
        msgs = [{"role": "system", "content": system}]
        if history:
            msgs.extend(history[-6:])
        msgs.append({"role": "user", "content": question})
        return msgs

    # ------------------------------------------------------------ benchmark

    def run_llm_benchmark(self) -> Dict[str, Any]:
        """Measure the local model with a fixed prompt: time-to-first-token and tokens/sec."""
        prompt = "Explain in about 150 words how a CPU cache works."
        warm = llm.generate("Say OK.", task="benchmark-warmup", max_tokens=5)  # make sure model is loaded
        out = llm.generate(prompt, task="benchmark", temperature=0.0, max_tokens=256)
        st = llm.status()
        loaded = next((m for m in st["loaded_models"] if m["name"] == st["chat_model"]), None)
        return {
            "model": out["stats"]["model"],
            "prompt": prompt,
            "output_tokens": out["stats"]["output_tokens"],
            "prompt_tokens": out["stats"]["prompt_tokens"],
            "tokens_per_sec": out["stats"]["tokens_per_sec"],
            "prompt_tokens_per_sec": out["stats"]["prompt_tokens_per_sec"],
            "ttft_ms": out["stats"]["ttft_ms"],
            "total_ms": out["stats"]["total_ms"],
            "cold_load_ms": warm["stats"]["load_ms"],
            "processor": loaded["processor"] if loaded else None,
            "vram_gb": loaded["vram_gb"] if loaded else None,
            "sample_output": out["text"].strip()[:600],
            "hardware": system_info.hardware_profile(),
        }

    def get_model_inspector(self) -> Dict[str, Any]:
        """Real architecture details of the loaded model (replaces the old fake 'tensor graph')."""
        details = llm.model_details()
        st = llm.status()
        loaded = next((m for m in st["loaded_models"] if m["name"] == st["chat_model"]), None)
        details["processor"] = loaded["processor"] if loaded else "not loaded (loads on first request)"
        details["vram_gb"] = loaded["vram_gb"] if loaded else None
        return details


def _clean_topics(topics: List[str]) -> List[str]:
    seen, out = set(), []
    for t in topics:
        t = re.sub(r"\s+", " ", str(t)).strip(" .,-#*").strip()
        if 1 < len(t) <= 40 and t.lower() not in seen:
            seen.add(t.lower())
            out.append(t)
    return out[:8]


def _strip_code_fences(text: str) -> str:
    m = re.search(r"```[a-zA-Z0-9_+-]*\n(.*?)```", text, re.S)
    return (m.group(1) if m else text).strip() + "\n"


ai_service = AIService()
