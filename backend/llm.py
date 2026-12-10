"""
Local LLM client for NeuroDesk.

Talks to an Ollama server running on this machine (http://127.0.0.1:11434 by default).
Nothing here calls the internet: Ollama runs the model on this PC's GPU/CPU (or the NPU
on hardware where Ollama supports it).

Every generation is timed with the numbers Ollama itself reports (tokens generated,
nanoseconds spent), and stored in the `llm_runs` table, so the dashboard shows
measured speed instead of invented figures.
"""
import json
import os
import time
import urllib.error
import urllib.request
from typing import Any, Dict, Iterator, List, Optional

from database import get_connection

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434").rstrip("/")
DEFAULT_CHAT_MODEL = os.environ.get("NEURODESK_MODEL", "llama3.2:3b")
DEFAULT_EMBED_MODEL = os.environ.get("NEURODESK_EMBED_MODEL", "nomic-embed-text")
EMBED_ON_CPU = os.environ.get("NEURODESK_EMBED_ON_CPU", "1") == "1"
REQUEST_TIMEOUT = 600 # seconds; first call also loads the model into memory
# Context window (tokens) requested from the model. Must be the SAME on every call:
# a different value makes Ollama reload the model. 4096 lets llama3.2:3b sit (mostly) in
# a 4 GB GPU; 8192 spilled a third of it to the CPU and halved the speed on this laptop.
NUM_CTX = int(os.environ.get("NEURODESK_NUM_CTX", "4096"))


class LLMUnavailable(RuntimeError):
    """Raised when Ollama isn't running or the model isn't downloaded."""


# ----------------------------------------------------------------- low-level HTTP

def _request(path: str, payload: Optional[dict] = None, timeout: float = REQUEST_TIMEOUT) -> dict:
    url = f"{OLLAMA_URL}{path}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        if e.code == 404 and "not found" in body:
            raise LLMUnavailable(f"Model not downloaded. Run: ollama pull {payload.get('model') if payload else ''}") from e
        raise LLMUnavailable(f"Ollama error {e.code}: {body[:300]}") from e
    except (urllib.error.URLError, ConnectionError, TimeoutError) as e:
        raise LLMUnavailable(
            "Local AI engine (Ollama) is not reachable at "
            f"{OLLAMA_URL}. Start it with `ollama serve` or open the Ollama app."
        ) from e


def _setting(key: str, default: str) -> str:
    try:
        conn = get_connection()
        row = conn.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
        conn.close()
        return row["value"] if row and row["value"] else default
    except Exception:
        return default


def chat_model() -> str:
    return _setting("ollama_chat_model", DEFAULT_CHAT_MODEL)


def embed_model() -> str:
    return _setting("ollama_embed_model", DEFAULT_EMBED_MODEL)


# ----------------------------------------------------------------- status

def status() -> Dict[str, Any]:
    """Is the engine up, which models are installed, and which are loaded right now."""
    info: Dict[str, Any] = {
        "engine": "Ollama",
        "url": OLLAMA_URL,
        "online": False,
        "chat_model": chat_model(),
        "embed_model": embed_model(),
        "chat_model_ready": False,
        "embed_model_ready": False,
        "installed_models": [],
        "loaded_models": [],
        "error": None,
    }
    try:
        info["version"] = _request("/api/version", timeout=3).get("version")
        tags = _request("/api/tags", timeout=5).get("models", [])
        info["online"] = True
        info["installed_models"] = [
            {
                "name": m["name"],
                "size_gb": round(m.get("size", 0) / 1e9, 2),
                "parameter_size": m.get("details", {}).get("parameter_size"),
                "quantization": m.get("details", {}).get("quantization_level"),
                "family": m.get("details", {}).get("family"),
            }
            for m in tags
        ]
        names = {m["name"] for m in tags} | {m["name"].split(":")[0] for m in tags if m["name"].endswith(":latest")}
        info["chat_model_ready"] = info["chat_model"] in names
        info["embed_model_ready"] = info["embed_model"] in names or f"{info['embed_model']}:latest" in names
        ps = _request("/api/ps", timeout=5).get("models", [])
        info["loaded_models"] = [
            {
                "name": m["name"],
                "size_gb": round(m.get("size", 0) / 1e9, 2),
                "vram_gb": round(m.get("size_vram", 0) / 1e9, 2),
                # Ollama reports how much of the model sits in GPU memory.
                "processor": _processor_label(m.get("size", 0), m.get("size_vram", 0)),
            }
            for m in ps
        ]
    except LLMUnavailable as e:
        info["error"] = str(e)
    return info


def _processor_label(size: int, size_vram: int) -> str:
    if not size:
        return "unknown"
    gpu_share = size_vram / size
    if gpu_share >= 0.99:
        return "100% GPU"
    if gpu_share <= 0.01:
        return "100% CPU"
    return f"{round(gpu_share * 100)}% GPU / {round((1 - gpu_share) * 100)}% CPU"


def model_details(model: Optional[str] = None) -> Dict[str, Any]:
    """Real architecture facts read from the model file (layers, context length, quantization...)."""
    model = model or chat_model()
    data = _request("/api/show", {"model": model}, timeout=15)
    details = data.get("details", {})
    mi = data.get("model_info", {}) or {}
    arch = mi.get("general.architecture", details.get("family", ""))

    def arch_key(suffix: str):
        return mi.get(f"{arch}.{suffix}")

    return {
        "model": model,
        "family": details.get("family"),
        "architecture": arch,
        "parameter_size": details.get("parameter_size"),
        "parameter_count": mi.get("general.parameter_count"),
        "quantization": details.get("quantization_level"),
        "format": details.get("format"),
        "context_length": arch_key("context_length"),
        "embedding_length": arch_key("embedding_length"),
        "block_count": arch_key("block_count"),
        "attention_heads": arch_key("attention.head_count"),
        "kv_heads": arch_key("attention.head_count_kv"),
        "feed_forward_length": arch_key("feed_forward_length"),
        "vocab_size": arch_key("vocab_size") or len(mi.get("tokenizer.ggml.tokens", []) or []) or None,
        "rope_freq_base": arch_key("rope.freq_base"),
    }


# ----------------------------------------------------------------- stats

def _record_run(task: str, model: str, resp: dict, wall_ms: float) -> Dict[str, Any]:
    eval_count = resp.get("eval_count", 0) or 0
    eval_ns = resp.get("eval_duration", 0) or 0
    prompt_count = resp.get("prompt_eval_count", 0) or 0
    prompt_ns = resp.get("prompt_eval_duration", 0) or 0
    load_ns = resp.get("load_duration", 0) or 0
    tps = round(eval_count / (eval_ns / 1e9), 1) if eval_ns else 0.0
    stats = {
        "task": task,
        "model": model,
        "prompt_tokens": prompt_count,
        "output_tokens": eval_count,
        "tokens_per_sec": tps,
        "prompt_tokens_per_sec": round(prompt_count / (prompt_ns / 1e9), 1) if prompt_ns else 0.0,
        # time to first token ~= model load + reading the prompt
        "ttft_ms": round((load_ns + prompt_ns) / 1e6, 1),
        "load_ms": round(load_ns / 1e6, 1),
        "total_ms": round(wall_ms, 1),
    }
    try:
        conn = get_connection()
        conn.execute(
            """INSERT INTO llm_runs (task, model, prompt_tokens, output_tokens, tokens_per_sec,
                                     ttft_ms, total_ms, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))""",
            (task, model, prompt_count, eval_count, tps, stats["ttft_ms"], stats["total_ms"]),
        )
        conn.commit()
        conn.close()
    except Exception:
        pass
    return stats


def usage_stats() -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute(
        """SELECT COUNT(*) AS calls, COALESCE(SUM(output_tokens),0) AS out_tok,
                  COALESCE(SUM(prompt_tokens),0) AS in_tok,
                  COALESCE(SUM(total_ms),0) AS total_ms
           FROM llm_runs"""
    ).fetchone()
    last = conn.execute(
        "SELECT * FROM llm_runs WHERE output_tokens > 0 ORDER BY id DESC LIMIT 1"
    ).fetchone()
    avg = conn.execute(
        "SELECT AVG(tokens_per_sec) AS tps FROM (SELECT tokens_per_sec FROM llm_runs WHERE output_tokens > 0 ORDER BY id DESC LIMIT 20)"
    ).fetchone()
    today = conn.execute(
        "SELECT COUNT(*) AS c FROM llm_runs WHERE date(created_at) = date('now')"
    ).fetchone()
    conn.close()
    return {
        "total_calls": row["calls"],
        "total_output_tokens": row["out_tok"],
        "total_prompt_tokens": row["in_tok"],
        "total_compute_seconds": round(row["total_ms"] / 1000, 1),
        "calls_today": today["c"],
        "avg_tokens_per_sec": round(avg["tps"], 1) if avg and avg["tps"] else None,
        "last_run": dict(last) if last else None,
    }


# ----------------------------------------------------------------- generation

def generate(
    prompt: str,
    system: Optional[str] = None,
    task: str = "generate",
    schema: Optional[dict] = None,
    temperature: float = 0.3,
    max_tokens: int = 1024,
    history: Optional[List[Dict[str, str]]] = None,
) -> Dict[str, Any]:
    """Run one chat completion. Returns {"text": str, "stats": {...}}.

    If `schema` (a JSON Schema) is given, Ollama constrains the output to valid JSON
    matching it ("structured outputs"), so we can parse it reliably.
    """
    model = chat_model()
    messages: List[Dict[str, str]] = []
    if system:
        messages.append({"role": "system", "content": system})
    if history:
        messages.extend(history)
    messages.append({"role": "user", "content": prompt})

    payload: Dict[str, Any] = {
        "model": model,
        "messages": messages,
        "stream": False,
        "keep_alive": "30m",
        "options": {"temperature": temperature, "num_ctx": NUM_CTX, "num_predict": max_tokens},
    }
    if schema:
        payload["format"] = schema

    start = time.perf_counter()
    resp = _request("/api/chat", payload)
    wall_ms = (time.perf_counter() - start) * 1000
    text = resp.get("message", {}).get("content", "")
    return {"text": text, "stats": _record_run(task, model, resp, wall_ms)}


def generate_json(prompt: str, schema: dict, system: Optional[str] = None, task: str = "json",
                  temperature: float = 0.2, max_tokens: int = 1536) -> Dict[str, Any]:
    """Like generate() but returns parsed JSON in result["data"]. Retries once on bad JSON."""
    last_err = None
    for attempt in range(2):
        out = generate(prompt, system=system, task=task, schema=schema,
                       temperature=temperature if attempt == 0 else 0.0, max_tokens=max_tokens)
        try:
            out["data"] = json.loads(out["text"])
            return out
        except json.JSONDecodeError as e:
            last_err = e
    raise LLMUnavailable(f"Model returned invalid JSON twice: {last_err}")


def stream_chat(messages: List[Dict[str, str]], task: str = "chat",
                temperature: float = 0.3) -> Iterator[Dict[str, Any]]:
    """Yield {"token": str} pieces as the model writes, then a final {"done": True, "stats": {...}}."""
    model = chat_model()
    payload = {
        "model": model,
        "messages": messages,
        "stream": True,
        "keep_alive": "30m",
        "options": {"temperature": temperature, "num_ctx": NUM_CTX},
    }
    req = urllib.request.Request(
        f"{OLLAMA_URL}/api/chat",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    start = time.perf_counter()
    try:
        resp = urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT)
    except urllib.error.HTTPError as e:
        raise LLMUnavailable(f"Ollama error {e.code}: {e.read().decode('utf-8', 'replace')[:300]}") from e
    except (urllib.error.URLError, ConnectionError, TimeoutError) as e:
        raise LLMUnavailable(f"Local AI engine (Ollama) is not reachable at {OLLAMA_URL}.") from e

    with resp:
        for raw in resp:
            line = raw.decode("utf-8").strip()
            if not line:
                continue
            chunk = json.loads(line)
            piece = chunk.get("message", {}).get("content", "")
            if piece:
                yield {"token": piece}
            if chunk.get("done"):
                stats = _record_run(task, model, chunk, (time.perf_counter() - start) * 1000)
                yield {"done": True, "stats": stats}
                return


# ----------------------------------------------------------------- embeddings

def embed(texts: List[str]) -> List[List[float]]:
    """Turn texts into vectors (lists of floats) for semantic search."""
    if not texts:
        return []
    out: List[List[float]] = []
    batch = 16
    # EMBED_ON_CPU (default on): the small embedding model runs on the CPU so the GPU's
    # limited memory is left entirely to the chat model, which benefits far more from it.
    options = {"num_gpu": 0} if EMBED_ON_CPU else {}
    for i in range(0, len(texts), batch):
        resp = _request("/api/embed", {"model": embed_model(), "input": texts[i:i + batch],
                                       "keep_alive": "30m", "options": options})
        out.extend(resp.get("embeddings", []))
    return out
