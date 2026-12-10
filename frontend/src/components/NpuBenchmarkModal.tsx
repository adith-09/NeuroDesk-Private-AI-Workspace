"use client";

import React, { useState } from "react";
import { X, Cpu, Zap, Play, Loader2, Gauge, Timer, WifiOff, AlertTriangle } from "lucide-react";
import { apiPost } from "@/lib/api";

interface NpuBenchmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Real, on-demand benchmarks:
 *  1. Local LLM: runs a fixed prompt through Ollama and reports what Ollama measured
 *     (time to first token, generation speed, where the model is loaded).
 *  2. CPU GEMM: NumPy float32 matrix multiply, best of 5 runs, in GFLOPS.
 * Nothing here is estimated or simulated.
 */
export default function NpuBenchmarkModal({ isOpen, onClose }: NpuBenchmarkModalProps) {
  const [llmResult, setLlmResult] = useState<any>(null);
  const [isRunningLlm, setIsRunningLlm] = useState(false);
  const [gemmResult, setGemmResult] = useState<any>(null);
  const [isRunningGemm, setIsRunningGemm] = useState(false);
  const [matrixSize, setMatrixSize] = useState(1024);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const runLlm = async () => {
    setIsRunningLlm(true);
    setError("");
    try {
      setLlmResult(await apiPost("/api/benchmark/llm"));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsRunningLlm(false);
    }
  };

  const runGemm = async () => {
    setIsRunningGemm(true);
    setError("");
    try {
      setGemmResult(await apiPost("/api/benchmark/live-gemm", { matrix_size: matrixSize }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsRunningGemm(false);
    }
  };

  const Stat = ({ label, value, hint, color = "text-slate-100" }: { label: string; value: React.ReactNode; hint?: string; color?: string }) => (
    <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
      <span className="text-[10px] text-slate-400 block font-mono uppercase">{label}</span>
      <span className={`font-bold font-mono text-sm ${color}`}>{value}</span>
      {hint && <span className="text-[10px] text-slate-500 block mt-0.5">{hint}</span>}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-3xl glass-panel-glow bg-[#080d1a] border border-cyan-500/40 p-6 sm:p-8 text-slate-100 shadow-2xl relative">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 via-amber-500 to-cyan-500 p-0.5 flex items-center justify-center">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Gauge className="w-5 h-5 text-rose-400" />
              </div>
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white tracking-tight">Local AI Benchmark</h2>
              <p className="text-xs text-slate-400 font-mono">Measured on this PC, right now</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs flex gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        {/* LLM benchmark */}
        <div className="mt-5 p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-mono uppercase text-cyan-300 font-bold flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5" /> Language model speed
            </span>
            <button
              onClick={runLlm}
              disabled={isRunningLlm}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              {isRunningLlm ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              {isRunningLlm ? "Generating…" : "Run LLM benchmark"}
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Sends a fixed prompt (&quot;Explain in about 150 words how a CPU cache works&quot;) to the local model and reports the timings Ollama measured.
          </p>
          {llmResult && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Stat label="Generation" value={`${llmResult.tokens_per_sec} tok/s`} hint="output speed" color="text-cyan-300" />
                <Stat label="First token" value={`${llmResult.ttft_ms} ms`} hint="load + read prompt" color="text-emerald-300" />
                <Stat label="Prompt reading" value={`${llmResult.prompt_tokens_per_sec} tok/s`} hint={`${llmResult.prompt_tokens} prompt tokens`} />
                <Stat label="Total" value={`${(llmResult.total_ms / 1000).toFixed(2)} s`} hint={`${llmResult.output_tokens} tokens out`} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <Stat label="Model" value={llmResult.model} />
                <Stat label="Runs on" value={llmResult.processor || "–"} hint={llmResult.vram_gb ? `${llmResult.vram_gb} GB in GPU memory` : undefined} />
                <Stat label="Cold load" value={`${llmResult.cold_load_ms} ms`} hint="0 if already in memory" />
              </div>
              <details className="text-[11px]">
                <summary className="cursor-pointer text-slate-400 font-mono">Model output</summary>
                <p className="mt-2 p-3 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 whitespace-pre-wrap">{llmResult.sample_output}</p>
              </details>
            </>
          )}
        </div>

        {/* GEMM benchmark */}
        <div className="mt-4 p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-mono uppercase text-cyan-300 font-bold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" /> CPU matrix multiply (GEMM)
            </span>
            <div className="flex items-center gap-2">
              <select
                value={matrixSize}
                onChange={(e) => setMatrixSize(Number(e.target.value))}
                className="bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 rounded px-2 py-1"
              >
                <option value={512}>512 × 512</option>
                <option value={1024}>1024 × 1024</option>
                <option value={2048}>2048 × 2048</option>
              </select>
              <button
                onClick={runGemm}
                disabled={isRunningGemm}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                {isRunningGemm ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current" />}
                Measure GFLOPS
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">
            Matrix multiplication is the core math inside neural networks. NumPy runs it on the CPU; best of 5 runs.
          </p>
          {gemmResult && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Stat label="Matrix" value={gemmResult.matrix_size} />
              <Stat label="Best time" value={`${gemmResult.cpu_duration_ms} ms`} hint={`median ${gemmResult.cpu_median_ms} ms`} />
              <Stat label="Throughput" value={`${gemmResult.cpu_gflops} GFLOPS`} color="text-cyan-300" />
              <Stat label="Backend" value="NumPy BLAS" hint="float32, CPU" />
            </div>
          )}
        </div>

        {/* Offline proof */}
        <div className="mt-4 p-4 rounded-2xl bg-gradient-to-r from-slate-900/90 to-cyan-950/40 border border-cyan-500/30 flex items-start gap-3">
          <WifiOff className="w-5 h-5 text-cyan-300 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-300 space-y-1">
            <p className="font-bold text-white font-mono">Try it offline</p>
            <p>
              Turn off Wi-Fi and run the LLM benchmark again. It still works: the model file is on your disk and Ollama
              serves it on <span className="font-mono text-cyan-300">127.0.0.1:11434</span>, so no request leaves this PC.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
          <p className="text-[11px] text-slate-400 font-mono flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" /> {llmResult?.hardware?.cpu_name || "Run a benchmark to see hardware details"}
            {llmResult?.hardware?.gpu_name && ` · ${llmResult.hardware.gpu_name}`}
          </p>
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer">Close</button>
        </div>
      </div>
    </div>
  );
}
