// Single place that knows where the backend lives.
// Override with NEXT_PUBLIC_API_URL in frontend/.env.local if you run it elsewhere.
export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

/** Turn a failed response into a readable message (FastAPI puts it in `detail`). */
async function errorFrom(res: Response): Promise<Error> {
  let detail = `${res.status} ${res.statusText}`;
  try {
    const body = await res.json();
    if (body?.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
  } catch {
    /* not JSON */
  }
  return new Error(detail);
}

export async function fetchApi<T = any>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
  });
  if (!res.ok) throw await errorFrom(res);
  return res.json();
}

export const apiGet = <T = any>(endpoint: string) => fetchApi<T>(endpoint);

export const apiPost = <T = any>(endpoint: string, body?: unknown) =>
  fetchApi<T>(endpoint, { method: "POST", body: JSON.stringify(body ?? {}) });

export const apiDelete = <T = any>(endpoint: string) => fetchApi<T>(endpoint, { method: "DELETE" });

export async function uploadFileApi(endpoint: string, formData: FormData): Promise<any> {
  const res = await fetch(`${API_BASE}${endpoint}`, { method: "POST", body: formData });
  if (!res.ok) throw await errorFrom(res);
  return res.json();
}

export interface AskSource {
  n: number;
  document_id: string;
  filename: string;
  text: string;
  score: number;
}

export interface GenStats {
  model: string;
  output_tokens: number;
  tokens_per_sec: number;
  ttft_ms: number;
  total_ms: number;
}

/**
 * Ask a question about your documents. The backend streams NDJSON lines:
 *   {"type":"sources",...} then many {"type":"token","text":"..."} then {"type":"done","stats":{...}}
 * We read the stream chunk by chunk and call the handlers as pieces arrive.
 */
export async function askStream(
  body: { question: string; document_ids?: string[]; history?: { role: string; content: string }[] },
  handlers: {
    onSources?: (s: AskSource[]) => void;
    onToken: (t: string) => void;
    onDone?: (stats: GenStats) => void;
  },
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) throw await errorFrom(res);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || ""; // last piece may be an incomplete line
    for (const line of lines) {
      if (!line.trim()) continue;
      const ev = JSON.parse(line);
      if (ev.type === "sources") handlers.onSources?.(ev.sources);
      else if (ev.type === "token") handlers.onToken(ev.text);
      else if (ev.type === "done") handlers.onDone?.(ev.stats);
      else if (ev.type === "error") throw new Error(ev.detail);
    }
  }
}

// Loads one of the sample demo workspaces (researcher, developer, student, executive).
export async function switchContextScenario(scenario: string) {
  return apiPost<{ status: string; scenario_id: string }>("/api/scenarios/apply", { scenario_id: scenario });
}

export async function scanDesktopProcesses() {
  return apiPost<{ status: string; detected_count: number; apps: any[] }>("/api/context/scan-desktop");
}
