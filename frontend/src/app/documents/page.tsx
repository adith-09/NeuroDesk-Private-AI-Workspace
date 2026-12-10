"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  FileText,
  UploadCloud,
  Sparkles,
  BookOpen,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Loader2,
  Headphones,
  Play,
  Square,
  Trash2,
  MessageSquare,
  Send,
  Bot,
  User,
  RefreshCw,
  Wand2,
  AlertTriangle,
} from "lucide-react";
import { apiGet, apiPost, apiDelete, uploadFileApi, askStream, AskSource, GenStats } from "@/lib/api";
import Markdown from "@/components/Markdown";

type Tab = "summary" | "notes" | "flashcards" | "quiz" | "ask";
interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  sources?: AskSource[];
  stats?: GenStats;
  error?: string;
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [docDetail, setDocDetail] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<Tab>("summary");
  const [error, setError] = useState("");

  // Read-aloud (browser Web Speech API: uses the voices installed in Windows, fully offline)
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);

  // Flashcards
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [gradeResult, setGradeResult] = useState<string>("");

  // Quiz
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<{ [key: number]: number }>({});

  // Generation / upload state
  const [isUploading, setIsUploading] = useState(false);
  const [isGeneratingStudy, setIsGeneratingStudy] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Ask (RAG chat)
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [question, setQuestion] = useState("");
  const [askScope, setAskScope] = useState<"this" | "all">("this");
  const [isAsking, setIsAsking] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const fetchDocuments = async (selectId?: string) => {
    try {
      const data = await apiGet<any[]>("/api/documents");
      setDocuments(data);
      if (selectId) setSelectedDocId(selectId);
      else if (data.length > 0 && !selectedDocId) setSelectedDocId(data[0].id);
    } catch (e: any) {
      setError(`Backend not reachable: ${e.message}`);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    fetchDocuments(params.get("id") || undefined);
    return () => window.speechSynthesis?.cancel();
  }, []);

  const loadDoc = async (id: string) => {
    try {
      setDocDetail(await apiGet(`/api/documents/${id}`));
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    if (!selectedDocId) return;
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
    setCurrentCardIndex(0);
    setIsFlipped(false);
    setGradeResult("");
    setCurrentQuizIndex(0);
    setSelectedAnswers({});
    setChat([]);
    loadDoc(selectedDocId);
  }, [selectedDocId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setError("");
    const formData = new FormData();
    formData.append("file", file);
    try {
      const result = await uploadFileApi("/api/documents/upload", formData);
      if (result.status === "saved_without_ai") setError(`Saved, but not analysed yet: ${result.ai_error}`);
      await fetchDocuments(result.document_id);
      setActiveTab("summary");
    } catch (err: any) {
      setError(err.message || "Upload failed");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const generateStudy = async () => {
    setIsGeneratingStudy(true);
    setError("");
    try {
      const res = await apiPost(`/api/documents/${selectedDocId}/study`);
      setDocDetail((d: any) => ({ ...d, flashcards: res.flashcards, quiz: res.quiz }));
      setCurrentCardIndex(0);
      setCurrentQuizIndex(0);
      setSelectedAnswers({});
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsGeneratingStudy(false);
    }
  };

  const reanalyze = async () => {
    setIsReanalyzing(true);
    setError("");
    try {
      setDocDetail(await apiPost(`/api/documents/${selectedDocId}/reanalyze`));
      fetchDocuments(selectedDocId);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsReanalyzing(false);
    }
  };

  const deleteDoc = async (id: string) => {
    if (!confirm("Delete this document and its index from NeuroDesk?")) return;
    try {
      await apiDelete(`/api/documents/${id}`);
      setSelectedDocId("");
      setDocDetail(null);
      const data = await apiGet<any[]>("/api/documents");
      setDocuments(data);
      if (data.length) setSelectedDocId(data[0].id);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const toggleSpeech = () => {
    const synth = window.speechSynthesis;
    if (!synth || !currentDoc) return;
    if (isSpeaking) {
      synth.cancel();
      setIsSpeaking(false);
      return;
    }
    const text = `${currentDoc.filename}. Summary. ${currentDoc.summary}. Key points. ${(currentDoc.key_points || []).join(". ")}`;
    const u = new SpeechSynthesisUtterance(text);
    u.rate = speechRate;
    u.onend = () => setIsSpeaking(false);
    u.onerror = () => setIsSpeaking(false);
    synth.speak(u);
    setIsSpeaking(true);
  };

  const gradeCard = async (grade: string) => {
    const card = flashcards[currentCardIndex];
    try {
      const r = await apiPost("/api/study/grade-flashcard", { card_id: card.id, grade });
      setGradeResult(`Next review in ${r.next_review} (ease ${r.ease_factor})`);
    } catch (e: any) {
      setGradeResult(e.message);
    }
  };

  const ask = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = question.trim();
    if (!q || isAsking) return;
    setQuestion("");
    setIsAsking(true);
    const history = chat.filter((m) => !m.error).map((m) => ({ role: m.role, content: m.content }));
    setChat((c) => [...c, { role: "user", content: q }, { role: "assistant", content: "" }]);
    const patchLast = (fn: (m: ChatMsg) => ChatMsg) =>
      setChat((c) => [...c.slice(0, -1), fn(c[c.length - 1])]);
    try {
      await askStream(
        { question: q, document_ids: askScope === "this" ? [selectedDocId] : undefined, history },
        {
          onSources: (sources) => patchLast((m) => ({ ...m, sources })),
          onToken: (t) => patchLast((m) => ({ ...m, content: m.content + t })),
          onDone: (stats) => patchLast((m) => ({ ...m, stats })),
        },
      );
    } catch (err: any) {
      patchLast((m) => ({ ...m, error: err.message }));
    } finally {
      setIsAsking(false);
    }
  };

  const currentDoc = docDetail?.document;
  const flashcards = docDetail?.flashcards || [];
  const quiz = docDetail?.quiz || [];
  const quizScore = Object.entries(selectedAnswers).filter(([i, a]) => quiz[+i]?.correct_index === a).length;

  const TabBtn = ({ id, label }: { id: Tab; label: string }) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
        activeTab === id ? "bg-cyan-600 text-white font-semibold" : "text-slate-400 hover:text-slate-200"
      }`}
    >
      {label}
    </button>
  );

  const GenerateStudyPrompt = ({ what }: { what: string }) => (
    <div className="p-8 rounded-xl bg-slate-900/50 border border-slate-800 text-center space-y-3">
      <Wand2 className="w-8 h-8 text-cyan-400 mx-auto" />
      <p className="text-sm text-slate-300">No {what} for this document yet.</p>
      <button
        onClick={generateStudy}
        disabled={isGeneratingStudy}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
      >
        {isGeneratingStudy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
        {isGeneratingStudy ? "Generating with local model…" : "Generate flashcards & quiz"}
      </button>
    </div>
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Smart Document Assistant</h1>
            <span className="px-2 py-0.5 rounded-full text-xs font-mono font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Local RAG
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Upload PDF, DOCX, PPTX, TXT or Markdown. The local model writes the summary, notes, flashcards and quiz, and answers
            your questions with citations to the exact passages.
          </p>
        </div>
        <div>
          <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".pdf,.docx,.pptx,.txt,.md" className="hidden" />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs sm:text-sm transition-all shadow-lg shadow-cyan-600/25 cursor-pointer disabled:opacity-50"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Reading & analysing locally…</span>
              </>
            ) : (
              <>
                <UploadCloud className="w-4 h-4" />
                <span>Upload New Document</span>
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
          <button onClick={() => setError("")} className="ml-auto text-rose-200 hover:text-white cursor-pointer">×</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Library */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-panel p-4 rounded-2xl border border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
              <span className="text-xs font-bold text-slate-200 uppercase font-mono tracking-wider">
                Indexed Documents ({documents.length})
              </span>
              <span className="text-[10px] text-cyan-400 font-mono">Stored on this PC</span>
            </div>
            <div className="space-y-2 max-h-[580px] overflow-y-auto pr-1">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => setSelectedDocId(doc.id)}
                  className={`group w-full text-left p-3 rounded-xl transition-all border cursor-pointer ${
                    selectedDocId === doc.id
                      ? "bg-cyan-500/15 border-cyan-500/40 shadow-sm shadow-cyan-500/20"
                      : "bg-slate-900/60 border-slate-800/60 hover:border-slate-700 hover:bg-slate-900/90"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className={`p-2 rounded-lg shrink-0 ${selectedDocId === doc.id ? "bg-cyan-500/20 text-cyan-300" : "bg-slate-800 text-slate-400"}`}>
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="overflow-hidden flex-1">
                      <h4 className="text-xs font-semibold text-slate-100 truncate">{doc.filename}</h4>
                      <p className="text-[10px] text-slate-400 font-mono mt-1">
                        {doc.file_type?.toUpperCase()} • {doc.upload_date?.slice(0, 10)}
                        {!doc.ai_generated && <span className="text-amber-400"> • analysis pending</span>}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteDoc(doc.id);
                      }}
                      title="Delete"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-500 hover:text-rose-400 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {documents.length === 0 && <p className="text-xs text-slate-500 p-2">No documents yet. Upload one to start.</p>}
            </div>
          </div>
        </div>

        {/* Workspace */}
        <div className="lg:col-span-8 space-y-4">
          {currentDoc ? (
            <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-6">
              <div className="flex flex-col gap-4 pb-4 border-b border-slate-800/80">
                <div className="flex items-start justify-between gap-3">
                  <div className="overflow-hidden">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2">
                      <FileText className="w-5 h-5 text-cyan-400 shrink-0" />
                      <span className="truncate">{currentDoc.filename}</span>
                    </h2>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">
                      {(currentDoc.raw_text || "").split(/\s+/).length.toLocaleString()} words
                      {currentDoc.topics?.length > 0 && ` • ${currentDoc.topics.join(" · ")}`}
                    </p>
                  </div>
                  <button
                    onClick={reanalyze}
                    disabled={isReanalyzing}
                    title="Run the analysis again with the local model"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isReanalyzing ? "animate-spin" : ""}`} />
                    {isReanalyzing ? "Analysing…" : "Re-analyse"}
                  </button>
                </div>
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs font-medium overflow-x-auto">
                  <TabBtn id="summary" label="Summary" />
                  <TabBtn id="notes" label="Study Notes" />
                  <TabBtn id="flashcards" label={`Flashcards (${flashcards.length})`} />
                  <TabBtn id="quiz" label={`Quiz (${quiz.length})`} />
                  <TabBtn id="ask" label="Ask ✦" />
                </div>
              </div>

              {!currentDoc.ai_generated && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                  This document hasn't been analysed by the local model yet. Click <b>Re-analyse</b> (needs Ollama running).
                </div>
              )}

              {/* Read aloud */}
              {activeTab !== "ask" && (
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-slate-900/90 via-[#0a1222]/90 to-slate-900/90 border border-cyan-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={toggleSpeech}
                      className="w-9 h-9 rounded-full bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center shadow-lg shadow-cyan-600/30 transition-transform hover:scale-105 shrink-0 cursor-pointer"
                    >
                      {isSpeaking ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                    </button>
                    <div>
                      <span className="text-xs font-bold text-white font-mono flex items-center gap-1.5">
                        <Headphones className="w-3.5 h-3.5 text-cyan-400" /> Read Summary Aloud
                      </span>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {isSpeaking ? "Speaking with your system voice…" : "Uses the text-to-speech voices built into Windows. Works offline."}
                      </p>
                    </div>
                  </div>
                  <select
                    value={speechRate}
                    onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                    className="bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300 rounded px-1.5 py-1"
                  >
                    <option value={1}>1.0x</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.5}>1.5x</option>
                  </select>
                </div>
              )}

              {/* SUMMARY */}
              {activeTab === "summary" && (
                <div className="space-y-6">
                  <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80 space-y-2">
                    <span className="text-xs font-mono uppercase tracking-wider text-cyan-400 font-semibold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Executive Summary
                    </span>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{currentDoc.summary}</p>
                  </div>
                  {currentDoc.key_points?.length > 0 && (
                    <div className="space-y-3">
                      <span className="text-xs font-mono uppercase tracking-wider text-slate-300 font-semibold block">Key Takeaways</span>
                      <div className="space-y-2">
                        {currentDoc.key_points.map((kp: string, idx: number) => (
                          <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-slate-900/40 border border-slate-800/60 text-xs sm:text-sm text-slate-300">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-300 text-xs font-mono font-bold">
                              {idx + 1}
                            </span>
                            <span className="leading-relaxed">{kp}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {currentDoc.raw_text && (
                    <div className="space-y-2">
                      <span className="text-xs font-mono uppercase tracking-wider text-slate-400 block">Extracted Text</span>
                      <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs font-mono text-slate-400 max-h-48 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                        {currentDoc.raw_text}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* NOTES */}
              {activeTab === "notes" && (
                <div className="p-5 rounded-xl bg-slate-900/50 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <span className="text-xs font-mono uppercase text-cyan-400 font-bold flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4" /> Study Notes
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">Written by the local model</span>
                  </div>
                  {currentDoc.study_notes ? (
                    <Markdown text={currentDoc.study_notes} />
                  ) : (
                    <p className="text-xs text-slate-400">No notes yet. Click Re-analyse to generate them.</p>
                  )}
                </div>
              )}

              {/* FLASHCARDS */}
              {activeTab === "flashcards" && (
                <div className="space-y-6">
                  {flashcards.length > 0 ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                        <span>CARD {currentCardIndex + 1} OF {flashcards.length}</span>
                        <span>{flashcards[currentCardIndex]?.category}</span>
                      </div>
                      <div
                        onClick={() => setIsFlipped(!isFlipped)}
                        className="min-h-[220px] p-6 rounded-2xl glass-panel-glow border border-cyan-500/40 cursor-pointer flex flex-col justify-between transition-all hover:scale-[1.01] bg-gradient-to-br from-slate-900 via-[#0e1628] to-slate-900 select-none"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                            {isFlipped ? "ANSWER" : "QUESTION"}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">Click to flip</span>
                        </div>
                        <div className="my-auto py-4 text-center">
                          <p className="text-base sm:text-lg font-bold text-white leading-relaxed">
                            {isFlipped ? flashcards[currentCardIndex]?.answer : flashcards[currentCardIndex]?.question}
                          </p>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                          <span>Difficulty: {flashcards[currentCardIndex]?.difficulty}</span>
                          <span className="text-cyan-400 flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Flip</span>
                        </div>
                      </div>

                      {isFlipped && (
                        <div className="flex flex-wrap items-center gap-2 justify-center">
                          <span className="text-[11px] text-slate-400 font-mono mr-1">How well did you know it?</span>
                          {[
                            ["again", "Again", "bg-rose-600/30 border-rose-500/40 text-rose-200"],
                            ["hard", "Hard", "bg-amber-600/30 border-amber-500/40 text-amber-200"],
                            ["good", "Good", "bg-cyan-600/30 border-cyan-500/40 text-cyan-200"],
                            ["easy", "Easy", "bg-emerald-600/30 border-emerald-500/40 text-emerald-200"],
                          ].map(([g, label, cls]) => (
                            <button key={g} onClick={() => gradeCard(g)} className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${cls}`}>
                              {label}
                            </button>
                          ))}
                          {gradeResult && <span className="w-full text-center text-[11px] font-mono text-slate-300">{gradeResult}</span>}
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2">
                        <button
                          disabled={currentCardIndex === 0}
                          onClick={() => {
                            setCurrentCardIndex((p) => p - 1);
                            setIsFlipped(false);
                            setGradeResult("");
                          }}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-200 transition-all cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" /> Previous
                        </button>
                        <button
                          onClick={generateStudy}
                          disabled={isGeneratingStudy}
                          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] text-slate-400 hover:text-slate-200 disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingStudy ? "animate-spin" : ""}`} /> Regenerate
                        </button>
                        <button
                          disabled={currentCardIndex === flashcards.length - 1}
                          onClick={() => {
                            setCurrentCardIndex((p) => p + 1);
                            setIsFlipped(false);
                            setGradeResult("");
                          }}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-200 transition-all cursor-pointer"
                        >
                          Next <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <GenerateStudyPrompt what="flashcards" />
                  )}
                </div>
              )}

              {/* QUIZ */}
              {activeTab === "quiz" && (
                <div className="space-y-6">
                  {quiz.length > 0 ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                        <span>QUESTION {currentQuizIndex + 1} OF {quiz.length}</span>
                        <span>Score: {quizScore} / {Object.keys(selectedAnswers).length} answered</span>
                      </div>
                      <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-4">
                        <h3 className="text-sm sm:text-base font-bold text-white">{quiz[currentQuizIndex]?.question}</h3>
                        <div className="space-y-2.5">
                          {quiz[currentQuizIndex]?.options?.map((opt: string, optIdx: number) => {
                            const isSelected = selectedAnswers[currentQuizIndex] === optIdx;
                            const isAnswered = selectedAnswers[currentQuizIndex] !== undefined;
                            const isCorrect = optIdx === quiz[currentQuizIndex].correct_index;
                            let optStyle = "bg-slate-900/60 border-slate-800 text-slate-300 hover:border-cyan-500/40 hover:bg-slate-800/40";
                            if (isAnswered) {
                              if (isCorrect) optStyle = "bg-emerald-500/20 border-emerald-500/50 text-emerald-200 font-semibold";
                              else if (isSelected) optStyle = "bg-rose-500/20 border-rose-500/50 text-rose-200 font-semibold";
                            }
                            return (
                              <button
                                key={optIdx}
                                disabled={isAnswered}
                                onClick={() => setSelectedAnswers({ ...selectedAnswers, [currentQuizIndex]: optIdx })}
                                className={`w-full text-left p-3.5 rounded-xl border text-xs sm:text-sm transition-all flex items-center justify-between cursor-pointer ${optStyle}`}
                              >
                                <span className="leading-snug">{opt}</span>
                                {isAnswered && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 ml-2" />}
                                {isAnswered && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-400 shrink-0 ml-2" />}
                              </button>
                            );
                          })}
                        </div>
                        {selectedAnswers[currentQuizIndex] !== undefined && (
                          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                            <span className="font-semibold text-cyan-400 block mb-0.5">Explanation:</span>
                            {quiz[currentQuizIndex]?.explanation}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-2">
                        <button
                          disabled={currentQuizIndex === 0}
                          onClick={() => setCurrentQuizIndex((p) => p - 1)}
                          className="flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-medium text-slate-200 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" /> Previous
                        </button>
                        <button
                          disabled={currentQuizIndex === quiz.length - 1}
                          onClick={() => setCurrentQuizIndex((p) => p + 1)}
                          className="flex items-center gap-1 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-xs font-medium text-white cursor-pointer"
                        >
                          Next <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <GenerateStudyPrompt what="quiz questions" />
                  )}
                </div>
              )}

              {/* ASK (RAG chat) */}
              {activeTab === "ask" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono uppercase text-cyan-400 font-bold flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4" /> Ask your documents
                    </span>
                    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px]">
                      {(["this", "all"] as const).map((s) => (
                        <button
                          key={s}
                          onClick={() => setAskScope(s)}
                          className={`px-2.5 py-1 rounded-md cursor-pointer ${askScope === s ? "bg-slate-700 text-white" : "text-slate-400"}`}
                        >
                          {s === "this" ? "This document" : "All documents"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="min-h-[300px] max-h-[520px] overflow-y-auto space-y-4 p-3 rounded-xl bg-slate-950/50 border border-slate-800">
                    {chat.length === 0 && (
                      <div className="text-center text-xs text-slate-500 py-16 space-y-2">
                        <Bot className="w-8 h-8 mx-auto text-slate-600" />
                        <p>Ask anything about {askScope === "this" ? "this document" : "your documents"}.</p>
                        <p>The answer cites the passages it used, and the Q&amp;A is saved to AI Memory.</p>
                      </div>
                    )}
                    {chat.map((m, i) => (
                      <div key={i} className={`flex gap-2.5 ${m.role === "user" ? "justify-end" : ""}`}>
                        {m.role === "assistant" && <Bot className="w-5 h-5 text-cyan-400 shrink-0 mt-1" />}
                        <div
                          className={`max-w-[85%] rounded-xl p-3 ${
                            m.role === "user" ? "bg-cyan-600/30 border border-cyan-500/30 text-slate-100 text-sm" : "bg-slate-900 border border-slate-800"
                          }`}
                        >
                          {m.role === "user" ? (
                            m.content
                          ) : m.error ? (
                            <span className="text-xs text-rose-300">{m.error}</span>
                          ) : m.content ? (
                            <Markdown text={m.content} />
                          ) : (
                            <span className="text-xs text-slate-400 flex items-center gap-1.5">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching documents and thinking…
                            </span>
                          )}
                          {m.sources && m.sources.length > 0 && m.content && (
                            <details className="mt-3 text-[11px]">
                              <summary className="cursor-pointer text-slate-400 hover:text-slate-200 font-mono">
                                {m.sources.length} sources
                              </summary>
                              <div className="mt-2 space-y-2">
                                {m.sources.map((s) => (
                                  <div key={s.n} className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                                    <div className="font-mono text-cyan-400">
                                      [{s.n}] {s.filename} <span className="text-slate-500">· similarity {s.score.toFixed(2)}</span>
                                    </div>
                                    <p className="text-slate-400 mt-1 line-clamp-3">{s.text}</p>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}
                          {m.stats && (
                            <div className="mt-2 text-[10px] font-mono text-slate-500">
                              {m.stats.model} · {m.stats.output_tokens} tokens · {m.stats.tokens_per_sec} tok/s · first token {m.stats.ttft_ms} ms
                            </div>
                          )}
                        </div>
                        {m.role === "user" && <User className="w-5 h-5 text-slate-400 shrink-0 mt-1" />}
                      </div>
                    ))}
                    <div ref={chatEndRef} />
                  </div>

                  <form onSubmit={ask} className="flex gap-2">
                    <input
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="e.g. What are the main limitations the authors mention?"
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/50"
                    />
                    <button
                      type="submit"
                      disabled={isAsking || !question.trim()}
                      className="px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-40 cursor-pointer"
                    >
                      {isAsking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </button>
                  </form>
                </div>
              )}
            </div>
          ) : (
            <div className="glass-panel p-12 rounded-2xl border border-slate-800 text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-300">Select a document from the library</p>
              <p className="text-xs text-slate-400">Or upload a PDF/DOCX to analyse it locally.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
