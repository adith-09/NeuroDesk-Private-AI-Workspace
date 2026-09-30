'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Search, Cpu, Sparkles, Terminal, FileText, 
  BrainCircuit, Compass, Network, Award, Zap, 
  RefreshCw, X, ArrowRight, CornerDownLeft
} from 'lucide-react';
import { scanDesktopProcesses, switchContextScenario } from '@/lib/api';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenTour: () => void;
  onOpenBenchmark: () => void;
  onContextChanged?: () => void;
}

export default function CommandPalette({
  isOpen,
  onClose,
  onOpenTour,
  onOpenBenchmark,
  onContextChanged
}: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [loadingAction, setLoadingAction] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          // Open handled by parent, but if toggling:
        }
      } else if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNavigate = (path: string) => {
    router.push(path);
    onClose();
  };

  const handleScanDesktop = async () => {
    setLoadingAction('Scanning Windows desktop...');
    try {
      await scanDesktopProcesses();
      if (onContextChanged) onContextChanged();
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAction(null);
      onClose();
    }
  };

  const handleScenario = async (scenario: string) => {
    setLoadingAction(`Activating ${scenario} persona...`);
    try {
      await switchContextScenario(scenario);
      if (onContextChanged) onContextChanged();
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAction(null);
      onClose();
    }
  };

  const actions = [
    {
      id: 'tour',
      title: 'Start 2-Minute Judge Demo Tour',
      category: 'Hackathon Quick Start',
      icon: Award,
      run: () => { onClose(); onOpenTour(); }
    },
    {
      id: 'benchmark',
      title: 'Run Live NPU vs Cloud Benchmark',
      category: 'Hardware Telemetry',
      icon: Cpu,
      run: () => { onClose(); onOpenBenchmark(); }
    },
    {
      id: 'scan',
      title: 'Scan Real Windows Desktop Processes',
      category: 'Context Engine',
      icon: RefreshCw,
      run: handleScanDesktop
    },
    {
      id: 'pitch',
      title: 'Open Hackathon Pitch Presentation Deck',
      category: 'Presentation',
      icon: Sparkles,
      run: () => handleNavigate('/pitch')
    },
    {
      id: 'dev_mode',
      title: 'Switch Persona: Developer (FastAPI + PyTorch)',
      category: 'Scenarios',
      icon: Terminal,
      run: () => handleScenario('developer')
    },
    {
      id: 'res_mode',
      title: 'Switch Persona: Researcher (Perovskite Solar Cells)',
      category: 'Scenarios',
      icon: Compass,
      run: () => handleScenario('researcher')
    },
    {
      id: 'stu_mode',
      title: 'Switch Persona: Student (Quantum Computing Notes)',
      category: 'Scenarios',
      icon: FileText,
      run: () => handleScenario('student')
    },
    {
      id: 'exe_mode',
      title: 'Switch Persona: Executive (Q3 Earnings & Air-Gap)',
      category: 'Scenarios',
      icon: Zap,
      run: () => handleScenario('executive')
    },
    {
      id: 'nav_docs',
      title: 'Open Smart Documents Assistant',
      category: 'Navigation',
      icon: FileText,
      run: () => handleNavigate('/documents')
    },
    {
      id: 'nav_code',
      title: 'Open Coding Assistant & Python Sandbox',
      category: 'Navigation',
      icon: Terminal,
      run: () => handleNavigate('/coding')
    },
    {
      id: 'nav_graph',
      title: 'Open 2D Knowledge Graph',
      category: 'Navigation',
      icon: Network,
      run: () => handleNavigate('/graph')
    },
    {
      id: 'nav_mem',
      title: 'Open Episodic AI Memory',
      category: 'Navigation',
      icon: BrainCircuit,
      run: () => handleNavigate('/memory')
    }
  ];

  const filteredActions = actions.filter(a => 
    a.title.toLowerCase().includes(query.toLowerCase()) || 
    a.category.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-20 p-4 animate-in fade-in duration-150">
      <div 
        className="w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <Search className="w-5 h-5 text-cyan-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command, persona, or action... (e.g. 'benchmark', 'developer')"
            autoFocus
            className="w-full bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action List */}
        <div className="max-h-[380px] overflow-y-auto p-2 divide-y divide-slate-800/40">
          {loadingAction ? (
            <div className="p-8 text-center text-sm text-cyan-400 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>{loadingAction}</span>
            </div>
          ) : filteredActions.length > 0 ? (
            filteredActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  onClick={action.run}
                  className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-800/80 text-left transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 group-hover:text-cyan-400 group-hover:border-cyan-500/40 transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-200 group-hover:text-cyan-300">
                        {action.title}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {action.category}
                      </div>
                    </div>
                  </div>
                  <CornerDownLeft className="w-3.5 h-3.5 text-slate-600 group-hover:text-cyan-400 opacity-0 group-hover:opacity-100 transition-all" />
                </button>
              );
            })
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              No matching commands found for "{query}"
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 bg-slate-950/80 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">Esc</kbd> close</span>
            <span><kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">Ctrl+K</kbd> toggle</span>
          </div>
          <span className="text-cyan-400/80">NeuroDesk Quick Launch</span>
        </div>
      </div>
    </div>
  );
}
