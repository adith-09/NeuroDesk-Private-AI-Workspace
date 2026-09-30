"use client";

import React, { useState } from "react";
import { 
  Laptop, 
  Layers, 
  Bell, 
  PlusCircle, 
  ShieldCheck, 
  FileCode2, 
  FileText, 
  Globe, 
  Activity, 
  Check, 
  X,
  Search
} from "lucide-react";

interface ContextItem {
  id: string;
  app_name: string;
  window_title: string;
  document_type: string;
  is_active: number;
}

interface ContextBarProps {
  workspaceName?: string;
  activeItems?: ContextItem[];
  proactiveCount?: number;
  onOpenDrawer: () => void;
  onRefreshContext?: () => void;
  onOpenPalette?: () => void;
}

export default function ContextBar({
  workspaceName = "Snapdragon CleanTech & Edge AI Workspace",
  activeItems = [],
  proactiveCount = 4,
  onOpenDrawer,
  onRefreshContext,
  onOpenPalette
}: ContextBarProps) {
  const [showSimulateModal, setShowSimulateModal] = useState(false);
  const [simApp, setSimApp] = useState("VS Code");
  const [simTitle, setSimTitle] = useState("quantized_model_runner.py");
  const [simDocType, setSimDocType] = useState("Code");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isScanningDesktop, setIsScanningDesktop] = useState(false);
  const [scanResultNotice, setScanResultNotice] = useState<string | null>(null);

  const handleScanDesktop = async () => {
    setIsScanningDesktop(true);
    try {
      const res = await fetch("http://127.0.0.1:8000/api/context/scan-desktop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const data = await res.json();
        setScanResultNotice(`Discovered ${data.detected_count} active applications on this Windows PC!`);
        setTimeout(() => setScanResultNotice(null), 3500);
        if (onRefreshContext) onRefreshContext();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsScanningDesktop(false);
    }
  };

  const handleSimulateSwitch = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await fetch("http://127.0.0.1:8000/api/context/simulate-switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_name: simApp,
          window_title: simTitle,
          file_path: `C:/Users/pvdha/Desktop/Projects/${simTitle}`,
          document_type: simDocType,
          content_preview: `Active context shifted to ${simTitle}. Offloading matrix tensor kernels directly to Hexagon NPU.`
        }),
      });
      setShowSimulateModal(false);
      if (onRefreshContext) onRefreshContext();
    } catch (err) {
      console.error(err);
      setShowSimulateModal(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getAppIcon = (app: string) => {
    const l = app.toLowerCase();
    if (l.includes("code") || l.includes("py") || l.includes("dev")) return <FileCode2 className="w-3.5 h-3.5 text-cyan-400" />;
    if (l.includes("browser") || l.includes("edge") || l.includes("chrome")) return <Globe className="w-3.5 h-3.5 text-blue-400" />;
    return <FileText className="w-3.5 h-3.5 text-emerald-400" />;
  };

  return (
    <>
      <header className="h-16 px-6 glass-panel border-b border-slate-800/80 flex items-center justify-between sticky top-0 z-30 bg-[#070a12]/85 backdrop-blur-md">
        {/* Left: Active Workspace Pill & Context Items */}
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/60 text-xs font-medium text-slate-200 shrink-0">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-semibold text-slate-100">{workspaceName}</span>
          </div>

          <div className="h-4 w-px bg-slate-800 shrink-0" />

          {/* Active Context Items Pills */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 shrink-0 flex items-center gap-1">
              <Activity className="w-3 h-3 text-cyan-400 animate-pulse" /> Live Context:
            </span>

            {activeItems.length > 0 ? (
              activeItems.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800/60 border border-slate-700/40 text-xs text-slate-300 hover:border-cyan-500/40 transition-colors shrink-0"
                  title={`${item.app_name} - ${item.window_title}`}
                >
                  {getAppIcon(item.app_name)}
                  <span className="max-w-[130px] truncate">{item.window_title}</span>
                </div>
              ))
            ) : (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800/60 border border-slate-700/40 text-xs text-slate-300">
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span>Solid-State-Cathode-Dynamics.pdf</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Actions & Proactive Suggestions Trigger */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {scanResultNotice && (
            <span className="hidden sm:inline-flex text-[11px] font-mono px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 animate-pulse">
              {scanResultNotice}
            </span>
          )}

          <button
            onClick={handleScanDesktop}
            disabled={isScanningDesktop}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600/25 hover:bg-cyan-600/45 border border-cyan-500/40 text-cyan-200 text-xs font-medium transition-all shadow-sm cursor-pointer disabled:opacity-50"
            title="Queries native Windows OS APIs to discover your actual open desktop applications"
          >
            <Activity className={`w-3.5 h-3.5 text-cyan-400 ${isScanningDesktop ? "animate-spin" : ""}`} />
            <span>{isScanningDesktop ? "Scanning Host PC..." : "Scan Real Windows (Host)"}</span>
          </button>

          {onOpenPalette && (
            <button
              onClick={onOpenPalette}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs text-slate-300 hover:text-white transition-all shadow-sm cursor-pointer"
              title="Spotlight Command Palette (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-cyan-400" />
              <kbd className="px-1 py-0.2 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-400 font-mono">Ctrl+K</kbd>
            </button>
          )}

          <button
            onClick={() => setShowSimulateModal(true)}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-200 hover:text-white transition-all shadow-sm cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5 text-cyan-400" />
            <span>Simulate Shift</span>
          </button>

          {/* Air-gapped privacy badge */}
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300 font-mono">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Snapdragon Air-Gap Sandbox</span>
          </div>

          {/* Proactive AI Notification Bell */}
          <button
            onClick={onOpenDrawer}
            className="relative p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-slate-300 hover:text-white transition-all cursor-pointer group"
            title="View Proactive AI Suggestions"
          >
            <Bell className="w-4 h-4 group-hover:rotate-12 transition-transform" />
            {proactiveCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-lg shadow-rose-500/50 animate-bounce">
                {proactiveCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Simulate Switch Modal */}
      {showSimulateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl glass-panel-glow bg-[#0b101c] p-6 text-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-semibold text-base flex items-center gap-2">
                <Laptop className="w-4 h-4 text-cyan-400" />
                Simulate Active Window Switch
              </h3>
              <button
                onClick={() => setShowSimulateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSimulateSwitch} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Application</label>
                <select
                  value={simApp}
                  onChange={(e) => setSimApp(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  <option value="VS Code">Visual Studio Code</option>
                  <option value="Adobe Acrobat Reader">Adobe Acrobat Reader</option>
                  <option value="Microsoft Word">Microsoft Word</option>
                  <option value="Edge Browser">Microsoft Edge</option>
                  <option value="PyCharm">JetBrains PyCharm</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Window / Document Title</label>
                <input
                  type="text"
                  value={simTitle}
                  onChange={(e) => setSimTitle(e.target.value)}
                  placeholder="e.g. quantum_battery_simulation.py"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Document Category</label>
                <select
                  value={simDocType}
                  onChange={(e) => setSimDocType(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                >
                  <option value="Code">Source Code / Scripts</option>
                  <option value="Research Paper">Research Paper (PDF)</option>
                  <option value="Document Draft">Draft / Proposal</option>
                  <option value="Technical Documentation">Web / Documentation</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSimulateModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-sm hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-sm transition-all"
                >
                  {isSubmitting ? "Switching..." : "Simulate Focus Shift"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
