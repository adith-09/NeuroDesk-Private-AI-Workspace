"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { apiGet } from "@/lib/api";
import { 
  LayoutDashboard, 
  FileText, 
  Compass, 
  Code2, 
  Network, 
  BrainCircuit, 
  Settings, 
  Cpu, 
  ShieldCheck, 
  Zap, 
  Sparkles,
  Award,
  BarChart3,
  Radar
} from "lucide-react";

const NAV_ITEMS = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Documents", href: "/documents", icon: FileText, badge: "Smart RAG" },
  { name: "Research Hub", href: "/research", icon: Compass, badge: "Multi-Doc" },
  { name: "Coding Assistant", href: "/coding", icon: Code2, badge: "Review" },
  { name: "Knowledge Graph", href: "/graph", icon: Network },
  { name: "AI Memory", href: "/memory", icon: BrainCircuit, badge: "Episodic" },
  { name: "Mission Control", href: "/mission-control", icon: Radar, badge: "Explainable" },
  { name: "Pitch Deck", href: "/pitch", icon: Award, badge: "Grand Prize" },
  { name: "Settings", href: "/settings", icon: Settings },
];

interface SidebarProps {
  onOpenTour?: () => void;
  onOpenBenchmark?: () => void;
}

export default function Sidebar({ onOpenTour, onOpenBenchmark }: SidebarProps) {
  const pathname = usePathname();
  const [ai, setAi] = useState<any>(null);

  // Live engine status for the bottom badge (refreshes every 10 s).
  useEffect(() => {
    const load = () => apiGet("/api/ai/status").then(setAi).catch(() => setAi({ online: false, error: "Backend offline" }));
    load();
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, []);
  const loaded = ai?.loaded_models?.find((m: any) => m.name === ai?.chat_model);
  const ready = ai?.online && ai?.chat_model_ready;

  return (
    <aside className="w-64 h-screen flex flex-col glass-panel border-r border-slate-800/80 sticky top-0 z-40 bg-[#070a12]/90">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/60">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 via-indigo-600 to-rose-500 p-0.5 shadow-lg shadow-cyan-500/20 group-hover:shadow-cyan-500/40 transition-all">
            <div className="w-full h-full bg-[#090e1a] rounded-[10px] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-cyan-400 group-hover:rotate-12 transition-transform" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-lg tracking-tight text-white font-mono">NeuroDesk</span>
              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30">
                Local AI
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Private AI Workspace</p>
          </div>
        </Link>
      </div>

      {/* Hackathon Judge Quick Action Bar */}
      <div className="p-3 border-b border-slate-800/60 space-y-1.5">
        <button
          onClick={onOpenTour}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500/15 via-rose-500/15 to-amber-500/15 border border-amber-500/30 hover:border-amber-400 text-amber-300 text-xs font-semibold transition-all shadow-sm cursor-pointer group"
        >
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
            <span>Judge Demo Tour</span>
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">
            2 Min
          </span>
        </button>

        <button
          onClick={onOpenBenchmark}
          className="w-full flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 text-xs font-medium transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <BarChart3 className="w-3.5 h-3.5 text-cyan-400" />
            <span>Benchmark this PC</span>
          </div>
          <span className="text-[10px] font-mono text-emerald-400">live</span>
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Core Workspace
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                isActive
                  ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 shadow-sm shadow-cyan-500/20 font-semibold"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 transition-colors ${
                    isActive ? "text-cyan-400" : "text-slate-400 group-hover:text-cyan-400"
                  }`}
                />
                <span>{item.name}</span>
              </div>
              {item.badge && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    isActive
                      ? "bg-cyan-400/20 text-cyan-300"
                      : "bg-slate-800 text-slate-400 group-hover:text-slate-300"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Live local-AI engine status */}
      <div className="p-3.5 m-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Cpu className={`w-4 h-4 ${ready ? "text-emerald-400" : "text-rose-400"}`} />
            <span className="text-xs font-semibold text-slate-200 font-mono">AI Engine</span>
          </div>
          <span className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border font-medium ${
            ready ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" : "bg-rose-500/20 text-rose-300 border-rose-500/30"
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${ready ? "bg-emerald-400" : "bg-rose-400"}`}></span>
            {ai === null ? "…" : ready ? "Ready" : ai?.online ? "No model" : "Offline"}
          </span>
        </div>

        <div className="space-y-1.5 text-[11px] text-slate-400 font-mono">
          <div className="flex justify-between">
            <span>Model:</span>
            <span className="text-cyan-300 truncate max-w-[120px]" title={ai?.chat_model}>{ai?.chat_model || "–"}</span>
          </div>
          <div className="flex justify-between">
            <span>Runs on:</span>
            <span className="text-slate-200 flex items-center gap-1 truncate max-w-[120px]">
              <Zap className="w-3 h-3 text-amber-400" /> {loaded?.processor || "idle"}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Network:</span>
            <span className="text-emerald-400 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> localhost only
            </span>
          </div>
          {ai?.background_job?.running && (
            <div className="text-amber-300">Analysing {ai.background_job.done}/{ai.background_job.total} docs…</div>
          )}
        </div>
      </div>
    </aside>
  );
}
