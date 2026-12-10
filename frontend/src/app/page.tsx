"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Sparkles, 
  Cpu, 
  FileText, 
  Compass, 
  Code2, 
  BrainCircuit, 
  Network, 
  Clock, 
  ArrowRight, 
  CheckCircle2, 
  AlertTriangle, 
  TrendingUp, 
  ShieldCheck, 
  Zap, 
  ExternalLink,
  Plus
} from "lucide-react";
import NpuStatusCard, { Telemetry } from "@/components/NpuStatusCard";
import { apiGet } from "@/lib/api";
import ScenarioPlayer from "@/components/ScenarioPlayer";

export default function DashboardPage() {
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [telemetry, setTelemetry] = useState<Telemetry | null>(null);
  const [error, setError] = useState("");

  const fetchDashboard = async () => {
    try {
      const data = await apiGet("/api/dashboard");
      setDashboardData(data);
      setTelemetry(data.telemetry);
      setError("");
    } catch (e: any) {
      setError(`Backend not reachable: ${e.message}. Start it with run_backend.bat.`);
    }
  };

  useEffect(() => {
    fetchDashboard();
    // Live hardware numbers: poll the lightweight telemetry endpoint every 5 s.
    const id = setInterval(async () => {
      try {
        setTelemetry(await apiGet<Telemetry>("/api/telemetry"));
      } catch {
        /* keep last value */
      }
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const workspace = dashboardData?.active_workspace || { name: "Loading workspace…", description: "" };
  const activeItems = dashboardData?.active_items || [];
  const suggestions = dashboardData?.proactive_suggestions || [];
  const recentDocs = dashboardData?.recent_documents || [];
  const productivity = dashboardData?.productivity;
  const hw = telemetry?.hardware;

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Top Welcome & Device Identity Banner */}
      <div className="relative overflow-hidden rounded-3xl glass-panel p-6 lg:p-8 border border-slate-800/80 bg-gradient-to-r from-slate-900/90 via-[#0d1424]/90 to-slate-900/90">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30 font-mono flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-rose-400" /> {hw?.cpu_name || "Detecting hardware…"}
              </span>
              {hw?.gpu_name && (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-mono">
                  {hw.gpu_name}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Welcome back to <span className="text-gradient-cyan">NeuroDesk</span>
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
              Your private AI workspace. Documents, research, code and memories are analysed by a language model
              running on this PC through Ollama. Nothing you load here is sent to a cloud service.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/documents"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs sm:text-sm transition-all shadow-lg shadow-cyan-600/25 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Smart Document Assistant</span>
            </Link>
            <Link
              href="/research"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 font-medium text-xs sm:text-sm transition-all cursor-pointer"
            >
              <Compass className="w-4 h-4 text-emerald-400" />
              <span>Research Hub</span>
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-mono">{error}</div>
      )}

      {/* Sample workspace switcher (demo personas) */}
      <ScenarioPlayer onScenarioApplied={fetchDashboard} />

      {/* 1. Hardware & NPU Telemetry Widget */}
      <NpuStatusCard telemetry={telemetry} />

      {/* 2. Main Two-Column Section: Active Workspace & Proactive AI Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column (7 cols): Proactive AI Insights Feed */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-cyan-400 animate-spin" style={{ animationDuration: '8s' }} />
              <h2 className="text-base font-bold text-slate-100">Proactive AI Suggestions</h2>
            </div>
            <span className="text-xs font-mono text-cyan-400 px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20">
              Live Workspace Triggers
            </span>
          </div>

          <div className="space-y-3.5">
            {suggestions.map((sug: any) => (
              <div
                key={sug.id}
                className="glass-panel-interactive p-4 sm:p-5 rounded-2xl border border-slate-800/80 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                    {sug.badge}
                  </span>
                  <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded ${
                    sug.priority === 'high' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {sug.priority} priority
                  </span>
                </div>

                <h3 className="font-semibold text-slate-100 text-sm leading-snug">
                  {sug.title}
                </h3>

                <p className="text-xs text-slate-400 leading-relaxed">
                  {sug.message}
                </p>

                <div className="pt-1 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Computed locally
                  </span>
                  <Link
                    href={sug.action_route}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs font-medium transition-all group"
                  >
                    <span>{sug.action_label}</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column (5 cols): Active Workspace Context & Productivity */}
        <div className="lg:col-span-5 space-y-6">
          {/* Active Context Card */}
          <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-400" />
                <h3 className="font-bold text-sm text-slate-200">Active Workspace Context</h3>
              </div>
              <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                Tracking
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
              <p className="text-xs font-semibold text-slate-200">{workspace.name}</p>
              <p className="text-[11px] text-slate-400 mt-1">{workspace.description}</p>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-mono uppercase text-slate-400 block">Open Files & Applications</span>
              {activeItems.map((item: any) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-900/50 border border-slate-800/60 text-xs"
                >
                  <div className="flex items-center gap-2 overflow-hidden">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
                    <span className="font-medium text-slate-200 truncate">{item.window_title}</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">
                    {item.document_type}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Usage metrics: all counted from the local database */}
          <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <h3 className="font-bold text-sm text-slate-200">Local AI Usage</h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
                <span className="text-[11px] text-slate-400 font-mono block">Documents Indexed</span>
                <span className="text-xl font-bold text-cyan-300 font-mono">{productivity?.documents_indexed ?? "–"}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">{productivity?.vector_chunks ?? 0} searchable chunks</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
                <span className="text-[11px] text-slate-400 font-mono block">AI Runs</span>
                <span className="text-xl font-bold text-emerald-300 font-mono">{productivity?.ai_calls ?? "–"}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">avg {productivity?.avg_tokens_per_sec ?? "–"} tok/s</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
                <span className="text-[11px] text-slate-400 font-mono block">On-Device Tokens</span>
                <span className="text-xl font-bold text-indigo-300 font-mono">{productivity?.on_device_tokens_generated?.toLocaleString() ?? "–"}</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">generated on this PC</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
                <span className="text-[11px] text-slate-400 font-mono block">Cloud Data Sent</span>
                <span className="text-xl font-bold text-rose-300 font-mono">0 B</span>
                <span className="text-[10px] text-emerald-400 block mt-0.5">model runs on localhost</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Quick Action Hub */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
          <span>Quick Workspace Actions</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/documents"
            className="glass-panel-interactive p-4 rounded-xl border border-slate-800/80 flex flex-col justify-between group"
          >
            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <h4 className="font-semibold text-sm text-slate-100 group-hover:text-cyan-300 transition-colors">
                Smart Document Assistant
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Upload PDFs, DOCX, PPTX. Auto-generate study notes, flashcards & interactive quizzes.
              </p>
            </div>
            <div className="mt-3 text-xs text-cyan-400 font-medium flex items-center gap-1">
              Launch Assistant <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/research"
            className="glass-panel-interactive p-4 rounded-xl border border-slate-800/80 flex flex-col justify-between group"
          >
            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
                <Compass className="w-4 h-4" />
              </div>
              <h4 className="font-semibold text-sm text-slate-100 group-hover:text-cyan-300 transition-colors">
                Research Mode
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Compare multiple research papers side-by-side. Synthesize literature reviews and matrices.
              </p>
            </div>
            <div className="mt-3 text-xs text-cyan-400 font-medium flex items-center gap-1">
              Compare Papers <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/coding"
            className="glass-panel-interactive p-4 rounded-xl border border-slate-800/80 flex flex-col justify-between group"
          >
            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center">
                <Code2 className="w-4 h-4" />
              </div>
              <h4 className="font-semibold text-sm text-slate-100 group-hover:text-cyan-300 transition-colors">
                Coding Assistant
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Find bugs, get improvement ideas, generate docstrings, and run Python locally.
              </p>
            </div>
            <div className="mt-3 text-xs text-cyan-400 font-medium flex items-center gap-1">
              Review Code <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/memory"
            className="glass-panel-interactive p-4 rounded-xl border border-slate-800/80 flex flex-col justify-between group"
          >
            <div className="space-y-2">
              <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center">
                <BrainCircuit className="w-4 h-4" />
              </div>
              <h4 className="font-semibold text-sm text-slate-100 group-hover:text-cyan-300 transition-colors">
                AI Memory
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Search past questions and notes by meaning, not just keywords.
              </p>
            </div>
            <div className="mt-3 text-xs text-cyan-400 font-medium flex items-center gap-1">
              Search Memory <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>
      </div>

      {/* 4. Recent Documents Quick Strip */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-sm text-slate-200">Recently Indexed Documents</h3>
          </div>
          <Link href="/documents" className="text-xs text-cyan-400 hover:underline flex items-center gap-1">
            View All Documents <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {recentDocs.map((doc: any) => (
            <Link
              key={doc.id}
              href={`/documents?id=${doc.id}`}
              className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/60 hover:border-cyan-500/40 transition-all flex items-start gap-3 group"
            >
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <FileText className="w-4 h-4" />
              </div>
              <div className="overflow-hidden">
                <h4 className="text-xs font-semibold text-slate-200 truncate group-hover:text-cyan-300 transition-colors">
                  {doc.filename}
                </h4>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                  Uploaded: {doc.upload_date}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
