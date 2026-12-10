# NeuroDesk: a private, on-device AI workspace

NeuroDesk is a desktop web app that reads your documents and code and helps you work with them:
summaries, study notes, flashcards, quizzes, multi-paper comparisons, code review, and a searchable
memory of everything you have asked. **All AI runs on your own PC** through [Ollama](https://ollama.com).
No document text is sent to a cloud service.

It was designed for Snapdragon AI PCs, but it runs on any Windows/macOS/Linux machine Ollama supports.
Speed depends on your hardware: an NVIDIA GPU or an Apple/Snapdragon chip helps a lot.

---

## What it does

| Page | What happens (for real) |
|---|---|
| **Dashboard** `/` | Live CPU, RAM, GPU (nvidia-smi) and battery readings; measured model speed; usage counters from the local database; suggestions based on your open context. |
| **Documents** `/documents` | Upload PDF/DOCX/PPTX/TXT/MD. Text is extracted, split into chunks and embedded into a vector index. The local LLM writes a summary, key points, study notes and topics. Generate flashcards and quizzes on demand. **Ask** tab: questions answered from your documents with numbered citations (RAG), streamed token by token. Read-aloud uses the voices built into Windows. |
| **Research Hub** `/research` | Pick 2+ documents: the model profiles each one, builds a comparison matrix and drafts a cited literature review. |
| **Coding Assistant** `/coding` | Python syntax errors found by Python's own parser, plus an LLM review (bugs, improvements, docstring). Convert pseudocode into code in seven languages. Run Python locally. **Model Inspector** shows the real architecture of the loaded model. |
| **Knowledge Graph** `/graph` | Built from your data: documents link to the topics the model extracted from them, and memories link to the topics/documents they mention. Force-directed layout. |
| **AI Memory** `/memory` | Every question you ask is saved. Search by meaning (embeddings), and get an answer written from your past notes. Add notes manually. |
| **Mission Control** `/mission-control` | Suggested actions that only run after you approve them, with a local audit log. Running one really does the work (e.g. builds a comparison). |
| **Settings** `/settings` | Pick which installed models to use, view hardware, re-run background analysis, reset sample data. |
| **Benchmark** (sidebar) | Measures your model's time-to-first-token and tokens/sec, plus CPU GEMM GFLOPS. |

The **scenario player** on the dashboard loads sample "persona" workspaces (researcher, developer, …) so you can
demo the context features without opening those files. **Scan Desktop** reads your real open windows instead.

---

## Architecture

```
Browser (Next.js 16 + React 19 + Tailwind, port 3000)
   │  fetch / streamed NDJSON
   ▼
FastAPI backend (Python, port 8000) ── SQLite (backend/neurodesk.db)
   │   main.py            routes
   │   ai_service.py      prompts + JSON schemas for each feature
   │   llm.py             Ollama client, timing stats, embeddings, streaming
   │   rag_engine.py      text extraction, chunking, vector search (numpy cosine)
   │   memory_service.py  semantic memory
   │   knowledge_graph.py graph from DB
   │   system_info.py     psutil + nvidia-smi telemetry
   ▼  HTTP on localhost
Ollama (port 11434) ── llama3.2:3b (chat)  +  nomic-embed-text (embeddings)
   ▼
GPU / CPU (/ NPU where Ollama supports it)
```

---

## Run it

### Prerequisites
- Python 3.10+ and Node.js 18+
- [Ollama](https://ollama.com/download) (`winget install Ollama.Ollama` on Windows)
- ~3 GB free disk for the two models; 8 GB+ RAM

### One click (Windows)
Double-click **`run_dev.bat`**. It starts Ollama if needed, downloads the models the first time,
starts the backend and frontend, and opens http://localhost:3000.

### Manually
```powershell
# 1. models (once)
ollama pull llama3.2:3b
ollama pull nomic-embed-text

# 2. backend
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --host 127.0.0.1 --port 8000     # API docs: http://127.0.0.1:8000/docs

# 3. frontend (new terminal)
cd frontend
npm install
npm run dev                                                  # http://localhost:3000
```

On first start the backend analyses the 3 sample documents in the background (watch progress in Settings or
the sidebar). The very first model load can take a minute or more.

### With Docker (any OS)
Needs [Docker Desktop](https://www.docker.com/products/docker-desktop/). From the project folder:
```bash
docker compose up -d --build                                                   # CPU only
docker compose -f docker-compose.yml -f docker-compose.gpu.yml up -d --build   # NVIDIA GPU
```
Open http://localhost:3000. The first start downloads ~2.3 GB of models (`docker compose logs -f ollama-pull`
shows progress). Your data lives in the Docker volume `neurodesk-data` and survives restarts.
Stop with `docker compose down` (add `-v` to also delete data and models).

The stack is four containers: `ollama` (the model server), `ollama-pull` (downloads the models once, then exits),
`backend` (FastAPI) and `frontend` (static Next.js export served by nginx). Ports are bound to `127.0.0.1` only:
the API has no login and can run Python code, so don't expose it to a network as-is.

### Configuration (environment variables, all optional)
| Variable | Default | Meaning |
|---|---|---|
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Where Ollama runs |
| `NEURODESK_MODEL` | `llama3.2:3b` | Default chat model (can also be changed in Settings) |
| `NEURODESK_EMBED_MODEL` | `nomic-embed-text` | Default embedding model |
| `NEURODESK_NUM_CTX` | `4096` | Context window in tokens. Raise it if you have more GPU memory. |
| `NEURODESK_MAX_INPUT_WORDS` | `1900` | Words of a document sent per prompt before map-reduce kicks in |
| `NEURODESK_ALLOWED_ORIGINS` | `http://localhost:3000,http://127.0.0.1:3000` | Browser origins allowed to call the API |
| `NEXT_PUBLIC_API_URL` | `http://127.0.0.1:8000` | Backend URL used by the frontend |

---

## Tests

With the backend running:
```powershell
python backend/test_api.py           # full suite, needs Ollama + models
python backend/test_api.py --no-ai   # only the non-AI parts
```
The AI tests check real behaviour. For example, one uploads a document containing a made-up access code
and checks that the RAG answer contains it.

---

## Notes and limits
- A 3B model is fast but not brilliant: check important facts against the cited sources. Swap in a bigger
  model in Settings (`ollama pull qwen2.5:7b`, `llama3.1:8b`) if your hardware allows.
- Scanned PDFs (images) have no extractable text; OCR is not included.
- `/api/coding/execute` runs Python with your user's permissions (5 s timeout). It is **not** a security sandbox,
  so only run code you trust. The API refuses browser requests from other websites (CORS).
- NPU acceleration depends on Ollama's support for your chip. On this project's dev laptop
  (Intel i5-12450H + RTX 2050 4 GB) the model runs mostly on the GPU.
- `NeuroDesk_Hackathon_Pitch.pptx` and the `/pitch` page are the original hackathon pitch. Some of their
  numbers are projections, not measurements from this app.
