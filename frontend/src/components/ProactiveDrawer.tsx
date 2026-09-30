"use client";

import React from "react";
import Link from "next/link";
import { 
  X, 
  Sparkles, 
  ArrowRight, 
  BookOpen, 
  FileEdit, 
  Cpu, 
  Clock, 
  CheckCircle2 
} from "lucide-react";

export interface ProactiveSuggestion {
  id: string;
  type: string;
  priority: string;
  badge: string;
  title: string;
  message: string;
  action_label: string;
  action_route: string;
  context_sources?: string[];
}

interface ProactiveDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  suggestions: ProactiveSuggestion[];
}

export default function ProactiveDrawer({
  isOpen,
  onClose,
  suggestions = []
}: ProactiveDrawerProps) {
  if (!isOpen) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case "research":
        return <BookOpen className="w-4 h-4 text-emerald-400" />;
      case "drafting":
        return <FileEdit className="w-4 h-4 text-amber-400" />;
      case "coding":
        return <Cpu className="w-4 h-4 text-cyan-400" />;
      default:
        return <Clock className="w-4 h-4 text-indigo-400" />;
    }
  };

  const getPriorityStyle = (p: string) => {
    switch (p.toLowerCase()) {
      case "high":
        return "border-rose-500/40 bg-rose-500/10 text-rose-300";
      case "medium":
        return "border-amber-500/40 bg-amber-500/10 text-amber-300";
      default:
        return "border-cyan-500/40 bg-cyan-500/10 text-cyan-300";
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm transition-opacity">
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#090d18] border-l border-slate-800 shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-5 border-b border-slate-800/80 flex items-center justify-between bg-slate-900/60">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                <Sparkles className="w-4 h-4 animate-spin text-cyan-400" style={{ animationDuration: '6s' }} />
              </div>
              <div>
                <h2 className="font-semibold text-white text-base">Proactive AI Engine</h2>
                <p className="text-xs text-slate-400">Context-aware triggers from active apps</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Suggestions List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>ACTIVE RECOMMENDATIONS</span>
              <span>{suggestions.length} DETECTED</span>
            </div>

            {suggestions.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-cyan-500/40 transition-all space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {getIcon(item.type)}
                    <span className="text-xs font-semibold text-slate-200">{item.badge}</span>
                  </div>
                  <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${getPriorityStyle(item.priority)}`}>
                    {item.priority}
                  </span>
                </div>

                <h3 className="font-semibold text-sm text-slate-100 leading-snug">
                  {item.title}
                </h3>

                <p className="text-xs text-slate-400 leading-relaxed">
                  {item.message}
                </p>

                {item.context_sources && item.context_sources.length > 0 && (
                  <div className="pt-1">
                    <span className="text-[10px] uppercase font-mono text-slate-400 block mb-1">Source Context:</span>
                    <div className="flex flex-wrap gap-1">
                      {item.context_sources.map((src, idx) => (
                        <span key={idx} className="text-[10px] px-2 py-0.5 rounded bg-slate-800/80 text-slate-400 truncate max-w-[200px]">
                          {src}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2">
                  <Link
                    href={item.action_route}
                    onClick={onClose}
                    className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/40 text-cyan-200 text-xs font-medium transition-all group"
                  >
                    <span>{item.action_label}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-slate-800/80 bg-slate-900/40 text-center">
            <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Sensed via Snapdragon Context Engine (Local Only)
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
