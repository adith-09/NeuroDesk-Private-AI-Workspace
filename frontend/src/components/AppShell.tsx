"use client";

import React, { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import ContextBar from "@/components/ContextBar";
import ProactiveDrawer, { ProactiveSuggestion } from "@/components/ProactiveDrawer";
import JudgeDemoTourModal from "@/components/JudgeDemoTourModal";
import NpuBenchmarkModal from "@/components/NpuBenchmarkModal";
import CommandPalette from "@/components/CommandPalette";
import { API_BASE } from "@/lib/api";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [isBenchmarkOpen, setIsBenchmarkOpen] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);

  const [workspaceName, setWorkspaceName] = useState("Workspace");
  const [activeItems, setActiveItems] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<ProactiveSuggestion[]>([]);

  const fetchContextData = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/context`);
      if (res.ok) {
        const data = await res.json();
        if (data.workspace?.name) setWorkspaceName(data.workspace.name);
        if (data.items) setActiveItems(data.items);
        if (data.proactive_suggestions) setSuggestions(data.proactive_suggestions);
      }
    } catch (e) {
      // Backend not reached, fall back to initial default items
      setActiveItems([
        { id: "ctx-1", app_name: "Adobe Acrobat", window_title: "Solid-State-Cathode-Dynamics-2026.pdf", is_active: 1, document_type: "Research Paper" },
        { id: "ctx-4", app_name: "VS Code", window_title: "npu_tensor_pipeline.py", is_active: 1, document_type: "Code" },
        { id: "ctx-3", app_name: "Microsoft Word", window_title: "Battery-Recycling-Grant-Proposal.docx", is_active: 1, document_type: "Document Draft" },
      ]);
    }
  };

  useEffect(() => {
    fetchContextData();
    const interval = setInterval(fetchContextData, 8000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#06080e] text-slate-100">
      {/* Sidebar with modal trigger callbacks */}
      <Sidebar
        onOpenTour={() => setIsTourOpen(true)}
        onOpenBenchmark={() => setIsBenchmarkOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Context Bar */}
        <ContextBar
          workspaceName={workspaceName}
          activeItems={activeItems}
          proactiveCount={suggestions.length}
          onOpenDrawer={() => setIsDrawerOpen(true)}
          onRefreshContext={fetchContextData}
          onOpenPalette={() => setIsPaletteOpen(true)}
        />

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Proactive Drawer */}
      <ProactiveDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        suggestions={suggestions}
      />

      {/* Hackathon Judge 2-Minute Demo Tour Modal */}
      <JudgeDemoTourModal
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
      />

      {/* Live NPU vs Cloud AI Benchmark Modal */}
      <NpuBenchmarkModal
        isOpen={isBenchmarkOpen}
        onClose={() => setIsBenchmarkOpen(false)}
      />

      {/* Spotlight Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={isPaletteOpen}
        onClose={() => setIsPaletteOpen(false)}
        onOpenTour={() => setIsTourOpen(true)}
        onOpenBenchmark={() => setIsBenchmarkOpen(true)}
        onContextChanged={fetchContextData}
      />
    </div>
  );
}
