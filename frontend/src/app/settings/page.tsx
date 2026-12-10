"use client";

import React, { useState, useEffect } from "react";
import { Cpu, ShieldCheck, RotateCcw, Check, CheckCircle2, AlertTriangle, Database, Bot, Loader2, RefreshCw, Terminal } from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import type { Telemetry } from "@/components/NpuStatusCard";

interface SettingsResponse {
  settings: Record<string, string>;
  installed_models: { name: string; size_gb: number; parameter_size: string; quantization: string; family: string }[];
  ai_online: boolean;
  ai_error: string | null;
}

export default function SettingsPage() {
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);
  const [aiStatus, setAiStatus] = useState<any>(null);
  const [chatModel, setChatModel] = useState("");
  const [embedModel, setEmbedModel] = useState("");
  const [saved, setSaved] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [s, t, a] = await Promise.all([
        apiGet<SettingsResponse>("/api/settings"),
        apiGet<Telemetry>("/api/telemetry"),
        apiGet("/api/ai/status"),
      ]);
      setData(s);
      setTelemetry(t);
      setAiStatus(a);
      setChatModel(s.settings.ollama_chat_model);
      setEmbedModel(s.settings.ollama_embed_model);
    } catch (e: any) {
      setError(`Backend not reachable: ${e.message}`);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // While the background analysis job runs, refresh its progress every 3 s.
  useEffect(() => {
    if (!aiStatus?.background_job?.running) return;
    const id = setTimeout(async () => setAiStatus(await apiGet("/api/ai/status")), 3000);
    return () => clearTimeout(id);
  }, [aiStatus]);

  const save = async () => {
    setError("");
    try {
      await apiPost("/api/settings", { settings: { ollama_chat_model: chatModel, ollama_embed_model: embedModel } });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const resetDemo = async () => {
    if (!confirm("Replace all documents, memories and projects with the sample data?")) return;
    await apiPost("/api/seed");
    setResetDone(true);
    setTimeout(() => setResetDone(false), 2500);
    load();
  };

  const processPending = async () => {
    await apiPost("/api/ai/process-pending");
    setTimeout(load, 500);
  };

  const models = data?.installed_models || [];
  const embedCandidates = models.filter((m) => /embed|bert|minilm|bge|e5/i.test(m.name + m.family));
  const chatCandidates = models.filter((m) => !embedCandidates.includes(m));
  const hw = telemetry?.hardware;
  const job = aiStatus?.background_job;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Settings</h1>
          <p className="text-xs text-slate-400 mt-1">Choose which local models NeuroDesk uses and manage your data.</p>
        </div>
        <button
          onClick={save}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs sm:text-sm transition-all shadow-lg shadow-cyan-600/25 cursor-pointer"
        >
          {saved ? <><Check className="w-4 h-4" /> Saved</> : "Save Settings"}
        </button>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">{error}</div>}

      {/* AI engine */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"><Bot className="w-5 h-5" /></div>
            <div>
              <h3 className="font-bold text-sm text-slate-100 font-mono">Local AI Engine (Ollama {aiStatus?.version || ""})</h3>
              <p className="text-xs text-slate-400">{aiStatus?.url}</p>
            </div>
          </div>
          {data && (
            <span className={`text-xs font-mono px-2.5 py-1 rounded-lg border flex items-center gap-1.5 ${
              data.ai_online ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-rose-500/15 text-rose-300 border-rose-500/30"
            }`}>
              {data.ai_online ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              {data.ai_online ? "Online" : "Offline"}
            </span>
          )}
        </div>

        {data && !data.ai_online && (
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-2">
            <p>{data.ai_error}</p>
            <p className="font-mono text-cyan-300">Start it: open the Ollama app, or run <b>ollama serve</b> in a terminal.</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 block">Chat / reasoning model</label>
            <select
              value={chatModel}
              onChange={(e) => setChatModel(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-100 font-mono"
            >
              {!chatCandidates.find((m) => m.name === chatModel) && <option value={chatModel}>{chatModel} (not installed)</option>}
              {chatCandidates.map((m) => (
                <option key={m.name} value={m.name}>{m.name} · {m.parameter_size} · {m.quantization} · {m.size_gb} GB</option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500">Writes summaries, notes, quizzes, reviews and answers.</p>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 block">Embedding model (semantic search)</label>
            <select
              value={embedModel}
              onChange={(e) => setEmbedModel(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-slate-100 font-mono"
            >
              {!embedCandidates.find((m) => m.name === embedModel || m.name === `${embedModel}:latest`) && <option value={embedModel}>{embedModel}</option>}
              {embedCandidates.map((m) => (
                <option key={m.name} value={m.name.replace(/:latest$/, "")}>{m.name} · {m.parameter_size} · {m.size_gb} GB</option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500">Changing this re-indexes documents on the next search.</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-400 space-y-1.5">
          <p className="font-semibold text-slate-300 flex items-center gap-1.5"><Terminal className="w-3.5 h-3.5" /> Add more models</p>
          <p>Run in a terminal, then reload this page:</p>
          <pre className="font-mono text-cyan-300">ollama pull qwen2.5:3b      # strong small all-rounder{"\n"}ollama pull llama3.1:8b     # smarter, needs ~5 GB, slower{"\n"}ollama pull phi4-mini       # Microsoft, good at reasoning</pre>
        </div>
      </div>

      {/* Background processing */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-100 font-mono flex items-center gap-2"><RefreshCw className="w-4 h-4 text-cyan-400" /> Background analysis</h3>
          <button onClick={processPending} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer">
            Analyse pending documents
          </button>
        </div>
        <p className="text-xs text-slate-400">
          {job?.running ? (
            <span className="flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Analysing {job.current} ({job.done}/{job.total})…</span>
          ) : job?.total ? (
            `Last run analysed ${job.done} of ${job.total} documents.`
          ) : (
            "All documents are analysed."
          )}
          {job?.error && <span className="block text-amber-300 mt-1">Note: {job.error}</span>}
        </p>
        {aiStatus?.usage && (
          <p className="text-[11px] font-mono text-slate-500">
            Lifetime: {aiStatus.usage.total_calls} AI runs · {aiStatus.usage.total_output_tokens.toLocaleString()} tokens generated ·{" "}
            {aiStatus.usage.total_compute_seconds}s of compute
          </p>
        )}
      </div>

      {/* Hardware */}
      {hw && (
        <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-4">
          <h3 className="font-bold text-sm text-slate-100 font-mono flex items-center gap-2"><Cpu className="w-4 h-4 text-rose-400" /> This PC</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
            {[
              ["CPU", hw.cpu_name],
              ["Architecture", hw.architecture],
              ["Threads", hw.logical_cores],
              ["RAM", `${hw.ram_total_gb} GB`],
              ["GPU", hw.gpu_name || "none detected"],
              ["GPU memory", hw.gpu_vram_gb ? `${hw.gpu_vram_gb} GB` : "–"],
              ["NPU", hw.npu || "none (needs Snapdragon / Core Ultra)"],
              ["Model runs on", telemetry?.ai.processor || "loads on first request"],
            ].map(([k, v]) => (
              <div key={k as string} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                <span className="text-[10px] text-slate-500 uppercase block">{k}</span>
                <span className="text-slate-200">{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Privacy + data */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-4">
        <h3 className="font-bold text-sm text-slate-100 font-mono flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-emerald-400" /> Privacy & data</h3>
        <ul className="text-xs text-slate-400 space-y-1.5 list-disc pl-5">
          <li>Documents, vectors, memories and history live in <span className="font-mono text-slate-300">backend/neurodesk.db</span> (SQLite) and <span className="font-mono text-slate-300">backend/uploads/</span>.</li>
          <li>The model is served by Ollama on 127.0.0.1. NeuroDesk makes no requests to the internet.</li>
          <li>The API only accepts browser requests from this UI (CORS restricted to localhost:3000).</li>
        </ul>
        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <span className="text-xs text-slate-400 flex items-center gap-1.5"><Database className="w-3.5 h-3.5" /> Reset to sample data</span>
          <button
            onClick={resetDemo}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-xs text-slate-200 cursor-pointer"
          >
            {resetDone ? <><Check className="w-3.5 h-3.5 text-emerald-400" /> Reset done</> : <><RotateCcw className="w-3.5 h-3.5" /> Reset</>}
          </button>
        </div>
      </div>
    </div>
  );
}
