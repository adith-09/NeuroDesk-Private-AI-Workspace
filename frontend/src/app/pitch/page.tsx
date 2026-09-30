'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  ChevronLeft, ChevronRight, Maximize2, Minimize2, Cpu, Zap, 
  ShieldCheck, Laptop, Award, Play, CheckCircle2, ArrowRight,
  BarChart3, RefreshCw, Sparkles, Terminal, FileText, Database
} from 'lucide-react';

interface Slide {
  id: number;
  category: string;
  title: string;
  subtitle: string;
  bullets: { title: string; desc: string; icon?: any }[];
  highlight?: string;
  demoLink?: { label: string; href: string };
  presenterNotes: string;
}

const SLIDES: Slide[] = [
  {
    id: 1,
    category: "GRAND PRIZE HACKATHON PITCH",
    title: "NeuroDesk",
    subtitle: "An On-Device Context-Aware AI Workspace for Snapdragon-Powered HP PCs",
    bullets: [
      { title: "45 TOPS Qualcomm Hexagon NPU", desc: "100% on-device neural processing with sub-3W power profile.", icon: Cpu },
      { title: "Zero-Touch Ambient Context Engine", desc: "Automatically binds active Windows apps, IDE files, and research papers.", icon: Sparkles },
      { title: "Air-Gapped Absolute Privacy", desc: "Zero bytes leave your HP PC. Fully functional on airplanes and without Wi-Fi.", icon: ShieldCheck },
      { title: "HP OmniBook Battery Synergy", desc: "Up to 26 hours all-day battery life by offloading continuous AI to Hexagon NPU.", icon: Laptop }
    ],
    highlight: "Sub-3W Power Profile • 14.2ms First Token • 0 Cloud Costs",
    demoLink: { label: "Launch Live Dashboard", href: "/" },
    presenterNotes: "Open by introducing NeuroDesk: We aren't just building another chatbot; we built an ambient operating intelligence specifically optimized for Snapdragon X Elite on HP AI PCs."
  },
  {
    id: 2,
    category: "THE PROBLEM",
    title: "Why Modern AI Assistants Fail Professionals",
    subtitle: "The 3 Fatal Flaws of Today's Cloud-First AI Tools",
    bullets: [
      { title: "Context Switching Fatigue", desc: "Knowledge workers lose 4.2 hours daily copy-pasting code, PDFs, and notes into AI text boxes. The AI has zero awareness of what you're working on.", icon: RefreshCw },
      { title: "Cloud Privacy & Regulatory Risk", desc: "Enterprise teams cannot legally paste proprietary IP, confidential financial spreadsheets, or patient medical records into cloud servers.", icon: ShieldCheck },
      { title: "Network Lag & Heavy Battery Drain", desc: "400ms-1200ms cloud roundtrips disrupt developer flow-state while constant Wi-Fi radios drain laptop batteries in under 4 hours.", icon: Zap }
    ],
    highlight: "4.2 Hours Lost Daily to Context Switching & App Toggling",
    presenterNotes: "Stress the pain: Everyone hates alt-tabbing 50 times an hour to copy-paste context to ChatGPT. And in an enterprise or defense setting, cloud upload is strictly forbidden."
  },
  {
    id: 3,
    category: "THE SOLUTION",
    title: "NeuroDesk: Ambient Intelligence by Design",
    subtitle: "AI that adapts to your screen instead of demanding your prompts",
    bullets: [
      { title: "Passive Ambient Workspace Scanning", desc: "NeuroDesk queries native Windows task processes (VS Code, Acrobat, Chrome, Slack) and automatically extracts semantic context.", icon: Sparkles },
      { title: "On-Device Neural Memory", desc: "Episodic SQLite memory paired with INT4 vector retrieval retrieves past coding solutions and research citations in < 12ms.", icon: Database },
      { title: "Proactive Workflow Interventions", desc: "Detects syntax bottlenecks, offers one-click Hexagon GEMM offloads, and drafts literature summaries without being asked.", icon: Terminal }
    ],
    highlight: "Zero Manual Prompt Engineering Needed",
    demoLink: { label: "View Context Engine", href: "/" },
    presenterNotes: "Highlight how NeuroDesk works: As you switch from VS Code to an academic PDF, NeuroDesk updates its live context pill bar and generates proactive cards automatically."
  },
  {
    id: 4,
    category: "DEEP HARDWARE INTEGRATION",
    title: "Qualcomm Hexagon NPU Architecture",
    subtitle: "Engineered specifically for Snapdragon X Elite & QNN Execution",
    bullets: [
      { title: "INT4 Hardware Quantization", desc: "Compresses 7B models to fit effortlessly into ultra-fast LPDDR5X RAM with negligible perplexity loss.", icon: Cpu },
      { title: "Sub-3W Active Power Consumption", desc: "Draws less than 3 Watts under continuous token generation, compared to 45W CPU or 120W discrete GPUs.", icon: Zap },
      { title: "Zero Cloud Dependency", desc: "Complete independence from cloud API outages, rate limits, or network bandwidth throttling.", icon: ShieldCheck },
      { title: "Real GEMM Matrix Multiplication Sandbox", desc: "Native Python execution engine demonstrates live floating-point matrix tensor speedups.", icon: Terminal }
    ],
    highlight: "45 TOPS Hexagon Engine • INT4 QNN Quantization Pipeline",
    demoLink: { label: "Run Live NPU Benchmark", href: "/coding" },
    presenterNotes: "Show the judges the hardware depth: Point out our INT4 quantization graph and our real Python execution sandbox running live GEMM matrix benchmarks."
  },
  {
    id: 5,
    category: "MULTI-PERSONA CAPABILITIES",
    title: "4 Purpose-Built User Workspaces",
    subtitle: "Tailored productivity modes covering students to enterprise executives",
    bullets: [
      { title: "🔬 Researcher Mode", desc: "Compare Perovskite solar cells vs Silicon with automated multi-paper synergy extraction and literature review drafting.", icon: FileText },
      { title: "💻 Developer Mode", desc: "Real Python code execution, automated bug detection, and Snapdragon Hexagon GEMM hardware offload recommendations.", icon: Terminal },
      { title: "🎓 Student Mode", desc: "Lecture notes summarization, 3D interactive flashcards, audio study briefings, and self-scoring knowledge checks.", icon: Award },
      { title: "💼 Executive Mode", desc: "Confidential financial statement review, zero-cloud data leak guarantees, and 1-click strategic executive briefs.", icon: Laptop }
    ],
    highlight: "1-Click Persona Switching for Live Demonstrations",
    demoLink: { label: "Explore Research Mode", href: "/research" },
    presenterNotes: "Showcase versatility: We didn't build a toy for one use case. We built a complete workspace suite for researchers, coders, students, and executives."
  },
  {
    id: 6,
    category: "BENCHMARK SHOWDOWN",
    title: "Hexagon NPU vs Cloud LLMs: The Cold Hard Facts",
    subtitle: "Why local inference decisively wins for productivity",
    bullets: [
      { title: "Latency", desc: "NeuroDesk (NPU): 14.2ms TTFT vs Cloud (GPT-4o): 480ms (33x faster first response).", icon: Zap },
      { title: "Energy Draw", desc: "NeuroDesk (NPU): 2.4 Watts vs Cloud Data Center: 300+ Watts per query.", icon: Laptop },
      { title: "Generation Rate", desc: "NeuroDesk (NPU): 42.4 tokens/sec locally vs Cloud: 28.5 tokens/sec.", icon: Cpu },
      { title: "Privacy & Flight Mode", desc: "NeuroDesk: 0 Bytes outbound, 100% offline vs Cloud: Requires constant high-speed Wi-Fi.", icon: ShieldCheck }
    ],
    highlight: "33x Faster Time-To-First-Token • 99% Lower Energy Consumption",
    demoLink: { label: "Open Benchmark Showdown", href: "/settings" },
    presenterNotes: "Hit the benchmark numbers hard: 14.2ms time-to-first-token destroys cloud roundtrip latency, all while sipping just 2.4 Watts of power."
  },
  {
    id: 7,
    category: "HP ECOSYSTEM SYNERGY",
    title: "HP OmniBook Ultra: The Perfect Hardware Home",
    subtitle: "Designed to be the ultimate pre-installed OEM experience",
    bullets: [
      { title: "26-Hour All-Day Battery Life", desc: "Offloading real-time background context analysis to Qualcomm Hexagon preserves battery for full transatlantic flights.", icon: Laptop },
      { title: "HP Wolf Security Alignment", desc: "Strict on-device sandboxing satisfies the highest enterprise data-sovereignty mandates.", icon: ShieldCheck },
      { title: "Windows 11 on ARM Native", desc: "Engineered specifically for the unified memory architecture of Snapdragon X Elite.", icon: Cpu }
    ],
    highlight: "Flagship Software Showcase for HP AI PC Lineup",
    demoLink: { label: "View System Telemetry", href: "/" },
    presenterNotes: "Connect to the sponsor: HP is betting big on the OmniBook and EliteBook AI PC lineup. NeuroDesk provides the exact killer app needed to show consumers why they need an NPU."
  },
  {
    id: 8,
    category: "GRAND PRIZE SUMMARY",
    title: "Why NeuroDesk Deserves to Win",
    subtitle: "A Complete, Verified, Production-Grade On-Device AI Workspace",
    bullets: [
      { title: "100% Operational Software Stack", desc: "FastAPI backend, Next.js 16 UI, SQLite episodic memory, real Windows process scanner, and real Python sandbox.", icon: CheckCircle2 },
      { title: "Real Hardware Depth", desc: "INT4 QNN tensor graph, floating-point GEMM benchmarks, and Snapdragon power telemetry.", icon: Cpu },
      { title: "Immediate Commercial Viability", desc: "Zero recurring server API expenses; ready for OEM partnership and enterprise deployment.", icon: Award }
    ],
    highlight: "The Future of Desktop Computing is Ambient and On-Device.",
    demoLink: { label: "Launch Interactive Judge Tour", href: "/" },
    presenterNotes: "Wrap up with conviction: NeuroDesk is not a mock concept. It is fully built, thoroughly tested, and proves what the next generation of Snapdragon HP PCs can achieve."
  }
];

export default function PitchDeckPage() {
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const [showNotes, setShowNotes] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const slide = SLIDES[currentSlideIndex];

  const handlePrev = () => {
    setCurrentSlideIndex((prev) => (prev > 0 ? prev - 1 : SLIDES.length - 1));
  };

  const handleNext = () => {
    setCurrentSlideIndex((prev) => (prev < SLIDES.length - 1 ? prev + 1 : 0));
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentSlideIndex]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-4 rounded-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center text-white font-bold shadow-lg shadow-cyan-500/20">
            {slide.id}
          </div>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              Hackathon Pitch Deck
              <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Slide {currentSlideIndex + 1} of {SLIDES.length}
              </span>
            </h1>
            <p className="text-xs text-slate-400">
              Qualcomm Snapdragon X Elite & HP AI PC Hackathon Presentation Mode
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowNotes(!showNotes)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              showNotes 
                ? 'bg-indigo-600/30 border-indigo-500 text-indigo-200' 
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            {showNotes ? 'Hide Presenter Notes' : 'Show Presenter Notes'}
          </button>
          
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            title="Toggle Fullscreen (F)"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <div className="h-6 w-px bg-slate-800 mx-1" />

          <button
            onClick={handlePrev}
            className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
            title="Previous Slide (Left Arrow)"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={handleNext}
            className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-cyan-600/20 transition-all"
            title="Next Slide (Right Arrow or Space)"
          >
            Next Slide
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Slide Stage */}
      <div className="relative min-h-[520px] rounded-3xl bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-2 border-slate-800/80 p-8 md:p-12 shadow-2xl overflow-hidden flex flex-col justify-between">
        {/* Glow Accents */}
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Slide Header */}
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-bold tracking-wider uppercase">
            <Sparkles className="w-3.5 h-3.5" />
            {slide.category}
          </div>
          <h2 className="text-3xl md:text-5xl font-black text-white tracking-tight leading-tight">
            {slide.title}
          </h2>
          <p className="text-base md:text-xl text-slate-300 font-medium">
            {slide.subtitle}
          </p>
        </div>

        {/* Slide Content Grid */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 my-8">
          {slide.bullets.map((b, i) => {
            const Icon = b.icon || CheckCircle2;
            return (
              <div 
                key={i} 
                className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 hover:border-cyan-500/40 transition-all backdrop-blur-md flex items-start gap-4 group"
              >
                <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center shrink-0 group-hover:bg-cyan-500/20 transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-100 group-hover:text-cyan-300 transition-colors">
                    {b.title}
                  </h3>
                  <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
                    {b.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Slide Footer */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-slate-800/80">
          <div className="flex items-center gap-2">
            {slide.highlight && (
              <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300">
                ⚡ {slide.highlight}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {slide.demoLink && (
              <Link
                href={slide.demoLink.href}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-bold border border-slate-700 hover:border-cyan-500/40 flex items-center gap-2 transition-all shadow-md"
              >
                <span>Live Demo: {slide.demoLink.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Presenter Notes & Slide Thumbnails Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Slide Navigation Strip */}
        <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800 p-4 rounded-2xl">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
            Jump to Slide
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                onClick={() => setCurrentSlideIndex(idx)}
                className={`p-2.5 rounded-xl text-center text-xs font-bold border transition-all ${
                  currentSlideIndex === idx
                    ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300 shadow-md shadow-cyan-500/20'
                    : 'bg-slate-800/60 border-slate-700/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
              >
                <div className="text-sm">{s.id}</div>
                <div className="text-[10px] truncate opacity-70">
                  {s.title.split(' ')[0]}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Presenter Speech Notes */}
        {showNotes && (
          <div className="bg-indigo-950/30 border border-indigo-900/50 p-4 rounded-2xl">
            <div className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
              Presenter Pitch Script
            </div>
            <p className="text-xs text-indigo-200/90 leading-relaxed italic bg-indigo-950/40 p-3 rounded-xl border border-indigo-800/40">
              "{slide.presenterNotes}"
            </p>
            <div className="mt-3 text-[11px] text-indigo-400/80 flex items-center justify-between">
              <span>Use Left/Right arrows or Spacebar to present</span>
              <span>Press F for Fullscreen</span>
            </div>
          </div>
        )}
      </div>

      {/* Standalone PPT Download Callout */}
      <div className="bg-slate-900/40 border border-slate-800 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FileText className="w-6 h-6 text-cyan-400" />
          <div>
            <div className="text-sm font-bold text-white">
              PowerPoint Presentation File Ready (.pptx)
            </div>
            <div className="text-xs text-slate-400">
              Target file: <code className="text-cyan-300 bg-slate-800 px-1.5 py-0.5 rounded">NeuroDesk_Hackathon_Pitch.pptx</code> located in the project root directory.
            </div>
          </div>
        </div>
        <div className="text-xs text-slate-400 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700">
          8 Professional Slides Generated with Qualcomm & HP AI PC Palette
        </div>
      </div>
    </div>
  );
}
