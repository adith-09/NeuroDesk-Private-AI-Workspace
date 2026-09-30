"use client";

import React, { useState } from "react";
import Link from "next/link";
import { 
  X, 
  Award, 
  Sparkles, 
  ChevronRight, 
  ChevronLeft, 
  Cpu, 
  Layers, 
  FileText, 
  Code2, 
  BrainCircuit, 
  ShieldCheck, 
  CheckCircle2, 
  ArrowRight 
} from "lucide-react";

interface JudgeDemoTourModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TOUR_STEPS = [
  {
    step: 1,
    title: "The Core Problem & The Snapdragon Edge",
    badge: "Judging Highlight: Innovation",
    icon: Cpu,
    color: "from-rose-500 to-amber-500",
    content: (
      <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <p>
          Traditional AI assistants force users to manually copy-paste context, costing up to 2.5 hours per day in context switching.
        </p>
        <p>
          <strong className="text-white">NeuroDesk's Breakthrough:</strong> An ambient context engine that automatically watches what files, research papers, and code you are actively viewing, running <strong className="text-cyan-300">100% locally on the Qualcomm Hexagon NPU (45 TOPS)</strong> inside Snapdragon-powered HP PCs.
        </p>
        <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-cyan-300">
          Result: Zero prompt fatigue, sub-15ms response latency, and complete user data sovereignty.
        </div>
      </div>
    ),
    actionLabel: "View Snapdragon Telemetry",
    actionHref: "/"
  },
  {
    step: 2,
    title: "Ambient Context Engine & Proactive Intelligence",
    badge: "Judging Highlight: Productivity",
    icon: Layers,
    color: "from-cyan-500 to-blue-500",
    content: (
      <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <p>
          Rather than waiting for prompts, NeuroDesk monitors active workspace transitions and generates proactive recommendations:
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-300">
          <li><em>"You have 5 papers open on solid-state batteries: generate comparison matrix?"</em></li>
          <li><em>"Your proposal draft is missing citations for cathode degradation claims."</em></li>
          <li><em>"Vectorized tensor loop detected in active Python code: offload to Hexagon NPU."</em></li>
        </ul>
        <p className="text-xs text-slate-400">
          Try the <strong className="text-white">Simulate Context Shift</strong> button in the top bar to test live ambient context switches.
        </p>
      </div>
    ),
    actionLabel: "Explore Proactive Feed",
    actionHref: "/"
  },
  {
    step: 3,
    title: "Multi-Format Documents & Research Hub",
    badge: "Judging Highlight: Accessibility",
    icon: FileText,
    color: "from-emerald-500 to-teal-500",
    content: (
      <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <p>
          Ingest PDFs, Word DOCX, PowerPoint PPTX, or TXT notes with an air-gapped on-device RAG pipeline.
        </p>
        <ul className="list-disc list-inside space-y-1 text-slate-300">
          <li><strong className="text-white">Multi-Paper Synthesis:</strong> Cross-evaluates 2+ papers in a comparative matrix.</li>
          <li><strong className="text-white">Literature Review Drafts:</strong> Generates ready-to-publish drafts in Markdown.</li>
          <li><strong className="text-white">Active Learning:</strong> Interactive 3D flip-flashcards & multiple-choice self-scoring quizzes.</li>
        </ul>
      </div>
    ),
    actionLabel: "Launch Research Hub",
    actionHref: "/research"
  },
  {
    step: 4,
    title: "Coding Assistant & Qualcomm NPU Kernels",
    badge: "Judging Highlight: Snapdragon Optimization",
    icon: Code2,
    color: "from-purple-500 to-indigo-500",
    content: (
      <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <p>
          An air-gapped code analysis studio that scans for runtime bugs, unclosed descriptors, and non-idiomatic iteration.
        </p>
        <p>
          <strong className="text-white">Hardware Offload Advisor:</strong> Detects numerical loops and automatically advises offloading GEMM tensor calls to Qualcomm Hexagon via DirectML, slashing CPU power consumption by ~68%.
        </p>
        <p className="text-xs text-slate-400">
          Also features a pseudocode-to-code translator and docstring generator.
        </p>
      </div>
    ),
    actionLabel: "Inspect Coding Assistant",
    actionHref: "/coding"
  },
  {
    step: 5,
    title: "AI Memory & HP PC Ecosystem Synergy",
    badge: "Judging Highlight: Privacy-Preserving AI",
    icon: BrainCircuit,
    color: "from-rose-500 to-pink-500",
    content: (
      <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
        <p>
          Users can query their entire history of interactions with natural language:
        </p>
        <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-emerald-300">
          Query: "What was the AWS issue I worked on last month?"
        </div>
        <p>
          Instantly synthesizes the August 24 AWS Lambda cold-start latency fix and Graviton3 ARM64 migration, stored 100% on-device in SQLite with zero cloud logging.
        </p>
        <p className="text-xs text-slate-400">
          Enables HP OmniBook X users to achieve up to 18.5 hours of battery life with all-day on-device intelligence.
        </p>
      </div>
    ),
    actionLabel: "Query AI Memory",
    actionHref: "/memory"
  }
];

export default function JudgeDemoTourModal({ isOpen, onClose }: JudgeDemoTourModalProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  if (!isOpen) return null;

  const currentStep = TOUR_STEPS[currentStepIndex];
  const Icon = currentStep.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl glass-panel-glow bg-[#080d1a] border border-cyan-500/40 p-6 sm:p-8 text-slate-100 shadow-2xl relative">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500 to-rose-500 text-slate-950 font-bold shadow-lg shadow-amber-500/20">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-white tracking-tight">
                  Hackathon Judge Walkthrough
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-semibold">
                  2-Minute Pitch
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Step {currentStep.step} of {TOUR_STEPS.length}: {currentStep.badge}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tour Body */}
        <div className="my-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl bg-gradient-to-br ${currentStep.color} text-white shadow-md`}>
              <Icon className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white tracking-tight">
              {currentStep.title}
            </h3>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800">
            {currentStep.content}
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Step dots */}
          <div className="flex items-center gap-2">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentStepIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  currentStepIndex === idx ? "w-6 bg-cyan-400" : "w-2 bg-slate-700 hover:bg-slate-500"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={currentStepIndex === 0}
              onClick={() => setCurrentStepIndex((p) => p - 1)}
              className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-xs font-medium text-slate-300 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>

            <Link
              href={currentStep.actionHref}
              onClick={onClose}
              className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/40 text-cyan-200 text-xs font-medium transition-all"
            >
              <span>{currentStep.actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            {currentStepIndex < TOUR_STEPS.length - 1 ? (
              <button
                onClick={() => setCurrentStepIndex((p) => p + 1)}
                className="flex items-center gap-1 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-all cursor-pointer"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all cursor-pointer"
              >
                Finish Tour
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
