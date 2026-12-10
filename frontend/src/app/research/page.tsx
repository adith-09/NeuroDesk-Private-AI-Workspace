"use client";

import React, { useState, useEffect } from "react";
import { 
  Compass, 
  Sparkles, 
  FileText, 
  CheckSquare, 
  Square, 
  Layers, 
  Copy, 
  Check, 
  ArrowRight, 
  Cpu, 
  Loader2, 
  Download, 
  SlidersHorizontal 
} from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import Markdown from "@/components/Markdown";

export default function ResearchHubPage() {
  const [researchData, setResearchData] = useState<any>(null);
  const [selectedPapers, setSelectedPapers] = useState<string[]>([]);
  const [isComparing, setIsComparing] = useState(false);
  const [copiedReview, setCopiedReview] = useState(false);
  const [activeTab, setActiveTab] = useState<"matrix" | "literature_review">("matrix");

  const [error, setError] = useState("");

  const fetchResearch = async () => {
    try {
      const data = await apiGet("/api/research");
      setResearchData(data);
      if (data.available_papers?.length > 0) {
        setSelectedPapers(data.available_papers.slice(0, 2).map((p: any) => p.id));
      }
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    fetchResearch();
  }, []);

  const togglePaper = (id: string) => {
    if (selectedPapers.includes(id)) setSelectedPapers(selectedPapers.filter((p) => p !== id));
    else setSelectedPapers([...selectedPapers, id]);
  };

  const handleRunComparison = async () => {
    if (selectedPapers.length < 2) return;
    setIsComparing(true);
    setError("");
    try {
      const result = await apiPost("/api/research/compare", {
        paper_ids: selectedPapers,
        title: `Comparison of ${selectedPapers.length} documents`,
      });
      setResearchData((prev: any) => ({
        ...prev,
        active_project: {
          title: result.title,
          comparison_matrix: result.matrix,
          literature_review: result.literature_review,
          citations_count: result.citations_count,
          common_themes: result.common_themes,
        },
      }));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsComparing(false);
    }
  };

  const handleCopyReview = () => {
    if (researchData?.active_project?.literature_review) {
      navigator.clipboard.writeText(researchData.active_project.literature_review);
      setCopiedReview(true);
      setTimeout(() => setCopiedReview(false), 2000);
    }
  };

  const availablePapers = researchData?.available_papers || [];
  const project = researchData?.active_project;
  const matrix = project?.comparison_matrix || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Research Hub & Synthesis Mode
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              Multi-Paper Comparative Engine
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Pick 2+ documents. The local model profiles each one, builds a side-by-side matrix, and drafts a cited literature review.
          </p>
        </div>

        {/* Action Button */}
        <button
          onClick={handleRunComparison}
          disabled={isComparing || selectedPapers.length < 2}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white font-medium text-xs sm:text-sm transition-all shadow-lg shadow-cyan-600/25 cursor-pointer"
        >
          {isComparing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Reading papers with local model… (~1 min)</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Synthesize Selected Papers ({selectedPapers.length})</span>
            </>
          )}
        </button>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">{error}</div>}

      {/* 1. Paper Selector Carousel / Grid */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-wider text-slate-300 font-bold flex items-center gap-1.5">
            <SlidersHorizontal className="w-4 h-4 text-cyan-400" /> Select Papers for Cross-Analysis (Min 2)
          </span>
          <span className="text-[11px] text-cyan-400 font-mono">
            {selectedPapers.length} papers selected
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {availablePapers.map((paper: any) => {
            const isSelected = selectedPapers.includes(paper.id);
            return (
              <div
                key={paper.id}
                onClick={() => togglePaper(paper.id)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  isSelected
                    ? "bg-cyan-500/15 border-cyan-500/40 shadow-sm shadow-cyan-500/20"
                    : "bg-slate-900/60 border-slate-800/60 hover:border-slate-700"
                }`}
              >
                <div className="mt-0.5 text-cyan-400">
                  {isSelected ? (
                    <CheckSquare className="w-4 h-4 text-cyan-400" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <div className="overflow-hidden">
                  <h4 className="text-xs font-semibold text-slate-100 truncate">
                    {paper.filename}
                  </h4>
                  <p className="text-[11px] text-slate-400 line-clamp-2 mt-1">
                    {paper.summary || "No summary yet"}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Main Comparative Workspace */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Compass className="w-5 h-5 text-cyan-400" />
              {project?.title || "Comparative Paper Synthesis"}
            </h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              {project ? `${project.citations_count ?? project.papers?.length ?? ""} sources • generated locally` : "Run a comparison to see results"}
            </p>
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium">
            <button
              onClick={() => setActiveTab("matrix")}
              className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === "matrix"
                  ? "bg-cyan-600 text-white font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Comparison Matrix
            </button>
            <button
              onClick={() => setActiveTab("literature_review")}
              className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                activeTab === "literature_review"
                  ? "bg-cyan-600 text-white font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Literature Review Draft
            </button>
          </div>
        </div>

        {/* TAB 1: COMPARISON MATRIX */}
        {activeTab === "matrix" && (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-300 font-mono uppercase">
                    <th className="p-3 w-40 font-semibold">Dimension</th>
                    {matrix[0]?.papers &&
                      Object.keys(matrix[0].papers).map((pName, idx) => (
                        <th key={idx} className="p-3 font-semibold text-cyan-300">
                          {pName}
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {matrix.map((row: any, rIdx: number) => (
                    <tr key={rIdx} className="hover:bg-slate-900/40 transition-colors">
                      <td className="p-3 font-semibold text-slate-200 bg-slate-900/30 font-mono">
                        {row.dimension}
                      </td>
                      {Object.values(row.papers).map((val: any, cIdx: number) => (
                        <td key={cIdx} className="p-3 text-slate-300 leading-relaxed">
                          {val}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Common Themes & Synergies Tags */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono uppercase text-slate-400 font-bold mr-2">
                Common Themes:
              </span>
              {(project?.common_themes || []).map((theme: string, i: number) => (
                <span
                  key={i}
                  className="px-2.5 py-1 rounded-lg text-xs font-mono bg-cyan-500/10 text-cyan-300 border border-cyan-500/20"
                >
                  #{theme}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: LITERATURE REVIEW DRAFT */}
        {activeTab === "literature_review" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-mono text-slate-400 uppercase">
                Markdown draft • check facts against the sources before using
              </span>
              <button
                onClick={handleCopyReview}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                {copiedReview ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied to Clipboard</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Review Draft</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-5 rounded-xl bg-slate-950/80 border border-slate-800">
              {project?.literature_review ? <Markdown text={project.literature_review} /> : <p className="text-xs text-slate-500">No review yet.</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
