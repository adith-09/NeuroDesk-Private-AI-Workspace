"use client";

import React, { useState } from "react";
import { 
  FlaskConical, 
  Code2, 
  GraduationCap, 
  Briefcase, 
  Sparkles, 
  Check, 
  Loader2 
} from "lucide-react";
import { API_BASE } from "@/lib/api";

interface ScenarioPlayerProps {
  onScenarioApplied?: () => void;
}

const PERSONAS = [
  {
    id: "researcher",
    name: "CleanTech Researcher",
    subtitle: "Battery Degradation & Proposals",
    icon: FlaskConical,
    color: "from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30"
  },
  {
    id: "developer",
    name: "Software Developer",
    subtitle: "DirectML NPU Kernels & ARM64",
    icon: Code2,
    color: "from-purple-500/20 to-indigo-500/20 text-purple-400 border-purple-500/30"
  },
  {
    id: "student",
    name: "Exam Prep / Student",
    subtitle: "Flashcards, Notes & Quizzes",
    icon: GraduationCap,
    color: "from-cyan-500/20 to-blue-500/20 text-cyan-400 border-cyan-500/30"
  },
  {
    id: "executive",
    name: "Business Executive",
    subtitle: "HP OmniBook ROI & Briefings",
    icon: Briefcase,
    color: "from-amber-500/20 to-rose-500/20 text-amber-400 border-amber-500/30"
  }
];

export default function ScenarioPlayer({ onScenarioApplied }: ScenarioPlayerProps) {
  const [activePersona, setActivePersona] = useState("researcher");
  const [isApplying, setIsApplying] = useState(false);
  const [successPersona, setSuccessPersona] = useState<string | null>(null);

  const handleApplyPersona = async (pId: string) => {
    setIsApplying(true);
    setActivePersona(pId);
    try {
      const res = await fetch(`${API_BASE}/api/scenarios/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario_id: pId }),
      });
      if (res.ok) {
        setSuccessPersona(pId);
        setTimeout(() => setSuccessPersona(null), 2000);
        if (onScenarioApplied) onScenarioApplied();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="glass-panel p-4 rounded-2xl border border-slate-800/80 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono uppercase text-slate-300 font-bold flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Interactive Persona Switcher (Live Workspace Simulator)
        </span>
        <span className="text-[10px] font-mono text-cyan-400">
          One-Click Demo Environments
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {PERSONAS.map((p) => {
          const Icon = p.icon;
          const isCurrent = activePersona === p.id;
          const isSuccess = successPersona === p.id;

          return (
            <button
              key={p.id}
              onClick={() => handleApplyPersona(p.id)}
              disabled={isApplying}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                isCurrent
                  ? "bg-slate-900 border-cyan-500/50 shadow-md shadow-cyan-500/15"
                  : "bg-slate-900/50 border-slate-800/80 hover:border-slate-700 hover:bg-slate-900/80"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`p-1.5 rounded-lg border bg-gradient-to-br ${p.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                {isSuccess ? (
                  <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-0.5">
                    <Check className="w-3 h-3" /> Loaded
                  </span>
                ) : isCurrent ? (
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                ) : null}
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-100">{p.name}</h4>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">{p.subtitle}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
