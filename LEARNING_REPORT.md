# NeuroDesk: what was changed, and how it works

This report explains how NeuroDesk went from a good-looking demo with canned answers to an app with a real
local AI behind it. Read it with the code open: every section names the files involved.

---

## 1. Where the project started

The original code (vibe-coded for a hackathon) had a polished UI and a FastAPI backend, but **there was no AI
model anywhere**:

| Feature | What it actually did |
|---|---|
| "NPU telemetry" | `random.uniform(22, 48.5)` for load, watts, temperature, tokens/sec |
| Document summary | The same template sentences with the title and word count filled in |
| Flashcards / quiz | 4 hard-coded cards and questions, identical for every document |
| Study notes | Written directly into the React page (`documents/page.tsx`), not even from the backend |
| Research comparison | Fixed strings like "Requires localized model calibration" for every paper |
| Code review | 3 `if "except:" in code` string checks plus fixed "Snapdragon" suggestions |
| Memory search | `if "aws" in query: return <pre-written AWS answer>` |
| "NPU speedup 3.8x" | Your real CPU time **multiplied by 3.8** |
| Benchmark modal | A `setTimeout` that printed a made-up result after 1.2 s |
| Knowledge graph | 14 hard-coded nodes about batteries and Snapdragon |
| Audio briefing | An animation; no sound |

Things that **were** real: PDF/DOCX/PPTX text extraction, the desktop window scanner (`tasklist`), the Python
code runner, a numpy matrix-multiply, and the Mission Control approval ledger.

Also found: the API accepted requests from **any** website (`allow_origins=["*"]`) while having an endpoint
that executes Python, and `CommandPalette` called an endpoint (`/api/context/scenario/...`) that never existed.

---

## 2. The big decision: how to run a real model locally

This laptop is an **Intel i5-12450H + NVIDIA RTX 2050 (4 GB) + 16 GB RAM**. It has no Snapdragon chip and
no NPU, so true Hexagon-NPU inference wasn't possible here. Options considered:

- **Ollama** (chosen): one installer, a local HTTP server, a model library (`ollama pull llama3.2:3b`), and
  automatic use of an NVIDIA GPU. It also ships for Windows on ARM (Snapdragon).
- llama-cpp-python: no separate app, but often needs a C++ compiler on Windows.
- ONNX Runtime GenAI (QNN): closest to the Snapdragon pitch, but only helps on Snapdragon hardware and is the
  hardest to set up.

Two models are used:
- **`llama3.2:3b`** (3.2 billion parameters, 4-bit quantized, 2 GB): writes everything.
- **`nomic-embed-text`** (137M parameters): turns text into vectors for semantic search.

---

## 3. Backend: file by file

### `backend/llm.py` (new): the only file that talks to the model
- `_request()` sends JSON to Ollama's HTTP API with Python's standard `urllib` (no extra dependency) and turns
  connection errors into one exception type, `LLMUnavailable`.
- `generate()` calls `POST /api/chat`. Ollama's response includes `eval_count` (tokens generated) and
  `eval_duration` (nanoseconds), so **tokens/sec = eval_count / eval_duration**. `_record_run()` saves these
  numbers to the `llm_runs` table, which is where the dashboard's real speed figures come from.
- `generate_json()` passes a **JSON Schema** in Ollama's `format` field. This is called *structured output*: the
  model is constrained to produce JSON matching the schema, so `json.loads` works reliably. It retries once at
  temperature 0 if parsing fails.
- `stream_chat()` sets `"stream": true`. Ollama then sends one JSON object per line (NDJSON) as tokens are
  produced, and we `yield` each token onward.
- `embed()` calls `POST /api/embed` in batches of 16.

**Lesson learned while tuning:** `NUM_CTX` (the context window) decides how much memory the model's
*KV cache* needs. At 8192 tokens the model didn't fit in the 4 GB GPU: Ollama put 33% of it on the CPU and
generation ran at **~8 tokens/s**. At 4096 it reached **~15–19 tokens/s**. NUM_CTX must also be identical on
every call, because a different value forces Ollama to reload the model. The embedding model is pinned to
the CPU (`num_gpu: 0`) so the GPU memory goes to the chat model.

### `backend/ai_service.py` (rewritten): prompts for every feature
The pattern is always the same: **put the user's real content in the prompt → give a JSON Schema → validate in Python**.
- `analyze_document()`: one call returns summary, key points, Markdown study notes and topics.
- `_condense_long_text()`: **map-reduce** for long documents. A 3B model with a 4k context can't read a 40-page
  PDF in one go, so long text is split into ~1,800-word sections, each section is summarised ("map"), and the
  final prompt works from those notes ("reduce").
- `generate_quiz()`: asks for `correct_answer` + `wrong_answers` separately, then **shuffles** them in Python.
  Small models tend to always put the right answer first; shuffling in code fixes that bias.
- `compare_papers()`: one small call per paper to fill 5 fields, then one call to write the review from those
  structured notes. Small focused prompts work better with small models than one giant prompt.
- `analyze_code()`: first runs Python's real parser (`ast.parse`) to catch syntax errors *exactly*, then asks the
  LLM for bugs and improvements. Combining a deterministic tool with the model gives you the best of both.
- `build_rag_messages()`: numbers the retrieved passages `[1] [2] …` and tells the model to cite them and
  to say "I couldn't find that" when they don't contain the answer. This is how you reduce hallucination in RAG.

### `backend/rag_engine.py`: Retrieval-Augmented Generation
RAG = *find the relevant text first, then let the model answer from it*.
1. `chunk_text()` splits a document into ~250-word overlapping chunks (overlap keeps sentences that span a
   boundary findable).
2. `index_text()` embeds each chunk (a vector of 768 numbers that represents its *meaning*) and stores it as
   bytes in the SQLite `chunks` table.
3. `semantic_search()` embeds the question and computes **cosine similarity** with every chunk using numpy:
   `sims = (M @ q) / (|M| * |q|)`. Higher means closer in meaning. The top 5 chunks go to the model.

For a few thousand chunks, brute-force numpy is milliseconds. A vector database (FAISS, Chroma, pgvector)
only becomes worthwhile at much larger scale.

### `backend/memory_service.py`: semantic memory
Memories are embedded the same way, so "serverless function timing out" finds the "AWS Lambda 504" memory with
no keyword in common. The answer card is written by the LLM from the top matches. If Ollama is down, it falls
back to keyword matching and says so. Every question asked in Documents is saved as a memory automatically.

### `backend/knowledge_graph.py`: graph from real data
Nodes are documents, LLM-extracted topics, memories, code snippets, this PC and the model. Edges are
`document→covers→topic`, `memory→mentions→topic`, and `memory→asked_about→document`. Two papers that share a
topic become connected through it.

### `backend/system_info.py` (new): real telemetry
`psutil` for CPU %, RAM and battery; the Windows registry for the CPU's marketing name; `nvidia-smi
--query-gpu=...` for GPU load, VRAM, temperature and watts (cached for 2 s so polling stays cheap). An NPU is
only reported if the CPU is actually a Snapdragon.

### `backend/main.py`: the API
- An `@app.exception_handler(llm.LLMUnavailable)` turns "model not running" into a clean **HTTP 503** with an
  explanation, everywhere at once.
- **Background job:** at startup a thread analyses any document with `ai_generated = 0` (the sample data, or
  files uploaded while Ollama was off). Its progress shows in Settings and in the sidebar.
- **`POST /api/ask`:** retrieves passages, then returns a `StreamingResponse` of NDJSON:
  a `sources` event, many `token` events, then a `done` event with stats.
- **CORS** is restricted to `localhost:3000`, so a random website can't make your browser call
  `/api/coding/execute`.
- **SM-2 spaced repetition** is now the real algorithm, with per-card state (ease factor, interval, repetitions)
  in the `flashcard_reviews` table. The old version returned fixed intervals.
- Mission Control actions now *do* the work (build a comparison, search sources for a draft, review code) and
  store the result.
- Upload validates the file type and size, and rejects files with no extractable text.

### `backend/database.py`
New tables `llm_runs`, `chunks` and `flashcard_reviews`, plus `_add_column_if_missing()`: a tiny **migration** so
an existing `neurodesk.db` gains the new columns instead of crashing.

---

## 4. Frontend: what changed

- **`src/lib/api.ts`**: one `API_BASE` constant instead of `http://127.0.0.1:8000` hard-coded in 30 places;
  errors now show FastAPI's `detail` message; `askStream()` reads the NDJSON stream with
  `res.body.getReader()` and splits on newlines (keeping any incomplete last line for the next chunk).
- **`components/Markdown.tsx`** (new): renders model output (headings, lists, bold, code, `[1]` citations) by
  building React elements. It never uses `dangerouslySetInnerHTML`, so text from the model or a document can't
  inject HTML or script.
- **Documents page**: real study notes, a "Generate flashcards & quiz" button, Again/Hard/Good/Easy grading (SM-2),
  delete and re-analyse buttons, the **Ask** chat with expandable sources and per-answer speed stats, and
  read-aloud via the browser's `speechSynthesis` (the voices installed in Windows, offline).
- **Dashboard / `NpuStatusCard`**: real CPU, RAM, GPU, battery and model speed, polled every 5 s. The fake
  battery banner and invented productivity numbers are gone.
- **Coding page**: the explanation is shown (it was generated before but never displayed); the fake
  "Hexagon tensor graph" became a **Model Inspector** with the real layer count, context length, quantization
  and more, read via Ollama's `/api/show`.
- **Benchmark modal**: really measures time-to-first-token, tokens/sec and CPU GFLOPS.
- **Graph page**: a real force-directed layout (repulsion between all nodes, springs along links, a pull toward
  the centre, 300 iterations) instead of a circle.
- **Settings**: pick installed models, see hardware and background-job progress. The fake
  accelerator/quantization/power toggles, which were saved but never read, are gone.
- **Sidebar**: live engine status instead of a hard-coded "Hexagon NPU · 45 TOPS · 2.75 W".

---

## 5. Measured results on this laptop

| | Value |
|---|---|
| Model placement | ~80% GPU / 20% CPU at 4k context (RTX 2050 4 GB) |
| Generation speed | ~15–19 tokens/s (structured JSON output is a little slower than free text) |
| First model load | ~3.5 min the very first time (CUDA setup), then ~45 s, then instant while loaded (`keep_alive: 30m`) |
| Analysing one short document | ~20–40 s per call (summary, flashcards and quiz are separate calls) |
| CPU matrix multiply (numpy, 512×512) | ~29 GFLOPS |

---

## 6. Concepts worth learning next
1. **Embeddings and cosine similarity**: why "meaning" can be a vector. Try `semantic_search()` with different questions.
2. **Context windows and the KV cache**: why NUM_CTX changed the speed 2×.
3. **Quantization** (Q4_K_M = about 4 bits per weight): why a 3B model fits in 2 GB.
4. **Structured outputs / JSON Schema**: making LLM output safe to parse.
5. **RAG pitfalls**: chunk size, overlap, top-k, and asking the model to cite sources.
6. **Streaming with NDJSON**: compare with Server-Sent Events (SSE).
7. **CORS** and why a local API that can run code needs it locked down.

## 7. Ideas for further work
- Run on a Snapdragon PC: Ollama has a Windows-on-ARM build; for real NPU use, try ONNX Runtime GenAI with the QNN
  execution provider and add it as a second backend in `llm.py`.
- OCR for scanned PDFs (e.g. `pytesseract`).
- Hybrid search: combine BM25 keyword scores with embeddings (`search_chunks()` already has a keyword scorer).
- A real sandbox for code execution (Docker or a restricted subprocess).
- Update `/pitch` and the Judge Tour text, which still contain the original projected numbers.
