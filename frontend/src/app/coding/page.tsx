"use client";

import React, { useState, useEffect } from "react";
import { 
  Code2, 
  Sparkles, 
  Bug, 
  Cpu, 
  FileCode, 
  FileText, 
  Play, 
  Check, 
  Copy, 
  RotateCcw, 
  Loader2, 
  Zap, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight,
  Terminal,
  Layers
} from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import Markdown from "@/components/Markdown";

const SAMPLE_PYTHON_CODE = `# Context scoring helper (sample with deliberate issues)
import time
import numpy as np

def run_context_scoring(query_vector, document_matrices):
    """Calculates cosine similarities across active document embeddings."""
    results = []
    try:
        # NOTE: Potential unclosed file handle & non-idiomatic iteration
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
`;

const SAMPLE_PSEUDOCODE = `FUNCTION calculate_battery_health(voltage, cycle_count, temperature)
    INITIALIZE baseline_capacity = 100.0
    COMPUTE degradation_rate = (cycle_count * 0.05) + (temperature * 0.02)
    IF degradation_rate > 20.0 THEN
        TRIGGER thermal_warning()
    ENDIF
    RETURN baseline_capacity - degradation_rate
ENDFUNCTION`;

export default function CodingAssistantPage() {
  const [code, setCode] = useState(SAMPLE_PYTHON_CODE);
  const [language, setLanguage] = useState("python");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  const [activeTab, setActiveTab] = useState<"code_review" | "pseudocode" | "model">("code_review");
  const [pseudocode, setPseudocode] = useState(SAMPLE_PSEUDOCODE);
  const [targetLang, setTargetLang] = useState("python");
  const [generatedCode, setGeneratedCode] = useState("");
  const [isConverting, setIsConverting] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [modelInfo, setModelInfo] = useState<any>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [executionResult, setExecutionResult] = useState<any>(null);
  const [error, setError] = useState("");

  const handleRunCode = async () => {
    setIsExecuting(true);
    setExecutionResult(null);
    try {
      setExecutionResult(await apiPost("/api/coding/execute", { code }));
    } catch (e: any) {
      setExecutionResult({ status: "error", returncode: -1, stderr: e.message });
    } finally {
      setIsExecuting(false);
    }
  };

  const fetchModelInfo = async () => {
    try {
      setModelInfo(await apiGet("/api/ai/model"));
    } catch (e: any) {
      setError(e.message);
    }
  };

  // Show the last saved review instead of re-running the model on every page load.
  useEffect(() => {
    apiGet("/api/coding")
      .then((last) => {
        if (last?.code && last.bugs?.length) {
          setCode(last.code);
          setLanguage(last.language || "python");
          setAnalysisResult(last);
        }
      })
      .catch((e) => setError(`Backend not reachable: ${e.message}`));
  }, []);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    setError("");
    try {
      setAnalysisResult(await apiPost("/api/coding/analyze", { code, language, title: `snippet.${language === "python" ? "py" : language}` }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConvertPseudocode = async () => {
    setIsConverting(true);
    setError("");
    try {
      const data = await apiPost("/api/coding/pseudocode", { pseudocode, target_lang: targetLang });
      setGeneratedCode(data.generated_code);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsConverting(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              On-Device Coding Assistant
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/30">
              Local LLM Review
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Explain code, find bugs (Python syntax errors are checked by the real parser), get improvement ideas and docstrings,
            convert pseudocode, and run Python locally.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium">
          <button
            onClick={() => setActiveTab("code_review")}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer ${
              activeTab === "code_review"
                ? "bg-cyan-600 text-white font-semibold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Code Review & Bugs
          </button>
          <button
            onClick={() => setActiveTab("pseudocode")}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer ${
              activeTab === "pseudocode"
                ? "bg-cyan-600 text-white font-semibold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Pseudocode to Code
          </button>
          <button
            onClick={() => {
              setActiveTab("model");
              if (!modelInfo) fetchModelInfo();
            }}
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer ${
              activeTab === "model"
                ? "bg-cyan-600 text-white font-semibold"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Model Inspector
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">{error}</div>}

      {activeTab === "code_review" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Interactive Code Editor Pane (6 cols) */}
          <div className="lg:col-span-6 space-y-4">
            <div className="glass-panel rounded-2xl border border-slate-800/80 overflow-hidden flex flex-col">
              {/* Editor Header */}
              <div className="px-4 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-rose-500/70" />
                    <span className="w-3 h-3 rounded-full bg-amber-500/70" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500/70" />
                  </div>
                  <span className="text-xs font-mono text-slate-300 ml-2">snippet.{language === "python" ? "py" : language}</span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="bg-slate-950 border border-slate-800 text-xs text-slate-300 rounded px-2 py-1 focus:outline-none"
                  >
                    <option value="python">Python</option>
                    <option value="typescript">TypeScript</option>
                    <option value="javascript">JavaScript</option>
                    <option value="cpp">C++</option>
                    <option value="java">Java</option>
                    <option value="go">Go</option>
                    <option value="rust">Rust</option>
                  </select>

                  <button
                    onClick={handleRunCode}
                    disabled={isExecuting || language !== "python"}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-all cursor-pointer disabled:opacity-40"
                    title="Runs this Python code in a subprocess on your PC (5 s limit). Only run code you trust."
                  >
                    {isExecuting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                    <span>{isExecuting ? "Running..." : "Run Code Live"}</span>
                  </button>

                  <button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium transition-all cursor-pointer disabled:opacity-40"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>{isAnalyzing ? "Reviewing…" : "Analyze"}</span>
                  </button>
                </div>
              </div>

              {/* Code Textarea */}
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                rows={16}
                className="w-full bg-[#070b14] text-slate-200 font-mono text-xs sm:text-sm p-4 focus:outline-none resize-none leading-relaxed border-0"
                spellCheck={false}
              />

              {/* Live Subprocess Console */}
              <div className="p-3.5 bg-[#050811] border-t border-slate-800 font-mono text-xs">
                <div className="flex items-center justify-between text-slate-400 mb-1.5 pb-1 border-b border-slate-800/60">
                  <span className="flex items-center gap-1.5 text-[11px] text-cyan-300 font-bold">
                    <Terminal className="w-3.5 h-3.5" /> Live Python Subprocess Terminal
                  </span>
                  {executionResult && (
                    <span className={`text-[10px] px-2 py-0.5 rounded font-mono ${
                      executionResult.status === 'success' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}>
                      Exit Code {executionResult.returncode} • {executionResult.duration_ms} ms
                    </span>
                  )}
                </div>
                <pre className="text-slate-300 max-h-36 overflow-y-auto whitespace-pre-wrap leading-relaxed text-[11px]">
                  {executionResult
                    ? (executionResult.stdout || executionResult.stderr || "(Code executed successfully with zero stdout output)")
                    : language === "python" ? "Ready. Click 'Run Code Live' to execute on this PC." : "Run is available for Python only."}
                </pre>
              </div>
            </div>
          </div>

          {/* Right: AI Insights, Bug Scan & Snapdragon Optimizations (6 cols) */}
          <div className="lg:col-span-6 space-y-4">
            {/* What the code does */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-2">
              <span className="text-xs font-mono uppercase text-cyan-400 font-bold flex items-center gap-1.5">
                <FileText className="w-4 h-4" /> Explanation
              </span>
              {isAnalyzing ? (
                <p className="text-xs text-slate-400 flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> The local model is reading your code…</p>
              ) : analysisResult ? (
                <>
                  <Markdown text={analysisResult.explanation || ""} />
                  {analysisResult.hardware_rating && (
                    <p className="text-[11px] font-mono text-emerald-300 pt-1">Verdict: {analysisResult.hardware_rating}</p>
                  )}
                  {analysisResult.stats && (
                    <p className="text-[10px] font-mono text-slate-500">
                      {analysisResult.stats.model} · {analysisResult.stats.output_tokens} tokens · {analysisResult.stats.tokens_per_sec} tok/s · {(analysisResult.stats.total_ms / 1000).toFixed(1)} s
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-400">Click Analyze to review the code with the local model.</p>
              )}
            </div>

            {/* Bugs Detected Section */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-rose-400 font-bold flex items-center gap-1.5">
                  <Bug className="w-4 h-4" /> Detected Bugs & Warnings ({analysisResult?.bugs?.length || 0})
                </span>
                <span className="text-[10px] font-mono text-slate-400">AST parser + local model</span>
              </div>

              <div className="space-y-2.5">
                {analysisResult?.bugs?.map((bug: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-200">{bug.title}</span>
                      <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded ${
                        bug.severity === "High"
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                          : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                      }`}>
                        {bug.severity} • {bug.line}
                      </span>
                    </div>
                    <p className="text-slate-400 leading-relaxed">{bug.description}</p>
                    <div className="pt-1 text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Fix: {bug.fix}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Suggested Hardware Optimizations */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-3">
              <span className="text-xs font-mono uppercase text-cyan-400 font-bold flex items-center gap-1.5">
                <Zap className="w-4 h-4" /> Suggested Improvements
              </span>

              <div className="space-y-2.5">
                {analysisResult?.optimizations?.map((opt: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-cyan-300">{opt.type}</span>
                      <span className="text-[10px] font-mono text-emerald-400">{opt.impact}</span>
                    </div>
                    <p className="text-slate-400">{opt.suggestion}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* AI Generated Documentation */}
            {analysisResult?.documentation && (
              <div className="glass-panel p-4 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                  <span>Generated Docstring</span>
                  <button
                    onClick={() => handleCopy(analysisResult.documentation)}
                    className="text-cyan-400 hover:underline flex items-center gap-1 text-[10px] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy Docstring
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] font-mono text-slate-300 overflow-x-auto">
                  {analysisResult.documentation}
                </pre>
              </div>
            )}
          </div>
        </div>
      ) : activeTab === "pseudocode" ? (
        /* TAB 2: PSEUDOCODE TO CODE */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Pseudocode Input */}
          <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase text-slate-300 font-bold flex items-center gap-2">
                Pseudocode →
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="bg-slate-950 border border-slate-800 text-xs text-slate-300 rounded px-2 py-1 normal-case"
                >
                  {["python", "typescript", "javascript", "java", "go", "rust", "cpp"].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </span>
              <button
                onClick={handleConvertPseudocode}
                disabled={isConverting}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium transition-all cursor-pointer disabled:opacity-40"
              >
                {isConverting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Convert</span>
              </button>
            </div>

            <textarea
              value={pseudocode}
              onChange={(e) => setPseudocode(e.target.value)}
              rows={16}
              className="w-full bg-[#070b14] text-slate-200 font-mono text-xs sm:text-sm p-4 rounded-xl focus:outline-none border border-slate-800 resize-none leading-relaxed"
            />
          </div>

          {/* Generated Target Code Output */}
          <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase text-emerald-400 font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Generated {targetLang} (review before use)
              </span>
              {generatedCode && (
                <button
                  onClick={() => handleCopy(generatedCode)}
                  className="flex items-center gap-1 text-xs text-cyan-400 hover:underline cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy Code</span>
                </button>
              )}
            </div>

            <pre className="w-full bg-[#070b14] text-slate-200 font-mono text-xs sm:text-sm p-4 rounded-xl border border-slate-800 overflow-x-auto min-h-[340px] leading-relaxed">
              {isConverting ? "# Generating with the local model…" : generatedCode || "# Click 'Convert' to generate code with the local model."}
            </pre>
          </div>
        </div>
      ) : (
        /* TAB 3: MODEL INSPECTOR (real facts read from the model file by Ollama) */
        <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-cyan-400" />
                <h3 className="text-base font-bold text-white font-mono">{modelInfo?.model || "Loading model details…"}</h3>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Read from the model file's metadata via Ollama's /api/show. This is what actually runs your requests.
              </p>
            </div>
            {modelInfo && (
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">{modelInfo.processor}</span>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">{modelInfo.quantization}</span>
              </div>
            )}
          </div>

          {modelInfo && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[
                ["Architecture", modelInfo.architecture, "Model family / layer design"],
                ["Parameters", modelInfo.parameter_size || (modelInfo.parameter_count && `${(modelInfo.parameter_count / 1e9).toFixed(2)} B`), "Learned weights"],
                ["Quantization", modelInfo.quantization, "Bits per weight format (smaller = faster, less RAM)"],
                ["File format", modelInfo.format, "On-disk format"],
                ["Transformer layers", modelInfo.block_count, "Stacked attention + MLP blocks"],
                ["Context length", modelInfo.context_length?.toLocaleString(), "Max tokens it was trained to see"],
                ["Embedding size", modelInfo.embedding_length?.toLocaleString(), "Width of each token vector"],
                ["Attention heads", modelInfo.attention_heads && `${modelInfo.attention_heads} (KV: ${modelInfo.kv_heads ?? "?"})`, "Fewer KV heads = grouped-query attention"],
                ["Feed-forward size", modelInfo.feed_forward_length?.toLocaleString(), "Hidden width of each MLP"],
                ["Vocabulary", modelInfo.vocab_size?.toLocaleString(), "Distinct tokens"],
                ["RoPE base", modelInfo.rope_freq_base?.toLocaleString(), "Rotary position encoding frequency"],
                ["GPU memory", modelInfo.vram_gb !== null && modelInfo.vram_gb !== undefined ? `${modelInfo.vram_gb} GB` : "–", "VRAM used while loaded"],
              ].map(([label, value, hint]) => (
                <div key={label as string} className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1">
                  <span className="text-[10px] font-mono uppercase text-slate-400">{label}</span>
                  <div className="text-sm font-bold text-white font-mono">{value ?? "n/a"}</div>
                  <p className="text-[10px] text-slate-500">{hint}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
