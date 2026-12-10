"use client";

import React, { useState, useEffect } from "react";
import { 
  BrainCircuit, 
  Search, 
  Sparkles, 
  Clock, 
  Tag, 
  ArrowRight, 
  CheckCircle2, 
  ShieldCheck, 
  RotateCcw, 
  Layers, 
  Cpu, 
  Loader2,
  Trash2,
  Plus
} from "lucide-react";
import { apiGet, apiPost, apiDelete } from "@/lib/api";
import Markdown from "@/components/Markdown";

const PRESET_QUERIES = [
  "What was the AWS issue I worked on last month?",
  "What were the key degradation metrics for the LLZO solid-state paper?",
  "How did we configure ONNX Runtime for the Snapdragon NPU?",
  "What acid concentration gave optimal leaching in the battery recycling report?"
];

export default function AIMemoryPage() {
  const [query, setQuery] = useState("");
  const [memoryData, setMemoryData] = useState<any>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newNote, setNewNote] = useState({ query: "", answer: "", context_tag: "" });

  const handleSearch = async (searchTerm: string) => {
    setIsSearching(true);
    setError("");
    try {
      const q = searchTerm.trim();
      setMemoryData(await apiGet(q ? `/api/memory?q=${encodeURIComponent(q)}` : "/api/memory"));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    handleSearch("");
  }, []);

  const handleSelectPreset = (pQuery: string) => {
    setQuery(pQuery);
    handleSearch(pQuery);
  };

  const deleteMemory = async (id: string) => {
    await apiDelete(`/api/memory/${id}`);
    handleSearch(query);
  };

  const saveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.query.trim() || !newNote.answer.trim()) return;
    try {
      await apiPost("/api/memory", { ...newNote, context_tag: newNote.context_tag || "Note", category: "Manual Note" });
      setNewNote({ query: "", answer: "", context_tag: "" });
      setShowAdd(false);
      handleSearch("");
    } catch (e: any) {
      setError(e.message);
    }
  };

  const results = memoryData?.results || [];
  const synthesis = memoryData?.ai_synthesis;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              AI Context Memory
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
              On-Device Episodic Store
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Past questions, answers and notes, searched by meaning with local embeddings. Every question you ask in
            Documents is saved here automatically.
          </p>
        </div>

        {/* Air-gap Badge */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs font-mono">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Local SQLite • Zero Cloud Logging</span>
        </div>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add note
        </button>
      </div>

      {error && <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">{error}</div>}

      {showAdd && (
        <form onSubmit={saveNote} className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-3">
          <input
            value={newNote.query}
            onChange={(e) => setNewNote({ ...newNote, query: e.target.value })}
            placeholder="Title or question (e.g. How did I fix the login timeout?)"
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
          <textarea
            value={newNote.answer}
            onChange={(e) => setNewNote({ ...newNote, answer: e.target.value })}
            placeholder="What you want to remember…"
            rows={3}
            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
          <div className="flex gap-2">
            <input
              value={newNote.context_tag}
              onChange={(e) => setNewNote({ ...newNote, context_tag: e.target.value })}
              placeholder="Tag (optional)"
              className="flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-4 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium cursor-pointer">
              Save to memory
            </button>
          </div>
        </form>
      )}

      {/* 1. Natural Language Search Bar & Preset Pills */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch(query);
          }}
          className="flex items-center gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask your memory, e.g. 'that serverless timeout bug'"
              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition-colors shadow-inner"
            />
          </div>

          <button
            type="submit"
            disabled={isSearching}
            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs sm:text-sm transition-all shadow-lg shadow-cyan-600/25 cursor-pointer disabled:opacity-40"
          >
            {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>Query Memory</span>
          </button>
        </form>

        {/* Preset Query Quick Pills */}
        <div className="space-y-1.5 pt-1">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">
            Suggested Context Inquiries:
          </span>
          <div className="flex flex-wrap gap-2">
            {PRESET_QUERIES.map((pq, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSelectPreset(pq)}
                className="px-3 py-1.5 rounded-lg text-xs bg-slate-900/80 hover:bg-slate-800 border border-slate-700/60 hover:border-cyan-500/40 text-slate-300 hover:text-white transition-all cursor-pointer text-left"
              >
                "{pq}"
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. AI Synthesis Card (Direct Answer) */}
      {synthesis && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900/90 via-[#0c1322]/90 to-slate-900/90 border border-cyan-500/30 glass-panel-glow space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-cyan-400 font-bold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyan-400" /> Answer from your memories
            </span>
            <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              {memoryData?.search_mode === "semantic" ? "Semantic search + local model" : memoryData?.search_mode === "keyword" ? "Keyword fallback" : "Local"}
            </span>
          </div>

          <Markdown text={synthesis} />
        </div>
      )}

      {/* 3. Memory Chronological Feed */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
          <span>INDEXED MEMORY TIMELINE</span>
          <span>{results.length} {memoryData?.query ? "MATCHES" : "MEMORIES"}</span>
        </div>

        <div className="space-y-3.5">
          {results.map((item: any) => (
            <div
              key={item.id}
              className="glass-panel p-5 rounded-2xl border border-slate-800/80 hover:border-slate-700 transition-all space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-sm font-bold text-white flex items-center gap-2">
                  <BrainCircuit className="w-4 h-4 text-indigo-400 shrink-0" />
                  {item.query}
                </span>
                <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-slate-400" /> {item.timestamp}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-slate-900/50 p-3.5 rounded-xl border border-slate-800/60">
                {item.answer}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700/50 flex items-center gap-1">
                    <Tag className="w-3 h-3 text-cyan-400" /> {item.category || "General"}
                  </span>
                  {item.context_tag && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                      {item.context_tag}
                    </span>
                  )}
                  {item.relevance_score !== undefined && (
                    <span className="text-[10px] font-mono text-slate-500">relevance {item.relevance_score}</span>
                  )}
                </div>

                <button
                  onClick={() => deleteMemory(item.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-xs text-slate-300 transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
