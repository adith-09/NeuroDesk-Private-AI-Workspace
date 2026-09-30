"use client";

import React, { useState, useEffect } from "react";
import { 
  Settings, 
  Cpu, 
  ShieldCheck, 
  Zap, 
  HardDrive, 
  Sliders, 
  RotateCcw, 
  Check, 
  CheckCircle2, 
  Lock, 
  Activity, 
  SlidersHorizontal 
} from "lucide-react";

export default function SettingsPage() {
  const [accelerator, setAccelerator] = useState("Qualcomm Hexagon NPU (DirectML / QNN)");
  const [quantization, setQuantization] = useState("INT4 (QNN Optimized)");
  const [powerProfile, setPowerProfile] = useState("Balanced (Performance & Thermal Optimal)");
  const [activeModel, setActiveModel] = useState("Llama-3.2-3B-Instruct (INT4 QNN)");
  const [privacyVault, setPrivacyVault] = useState(true);
  const [contextSensitivity, setContextSensitivity] = useState("High");
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("http://127.0.0.1:8000/api/settings");
        if (res.ok) {
          const data = await res.json();
          if (data.accelerator) setAccelerator(data.accelerator);
          if (data.npu_power_profile) setPowerProfile(data.npu_power_profile);
          if (data.active_model) setActiveModel(data.active_model);
        }
      } catch (e) {
        console.error(e);
      }
    };
    fetchSettings();
  }, []);

  const handleSaveSettings = async () => {
    try {
      await fetch("http://127.0.0.1:8000/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            accelerator,
            quantization,
            npu_power_profile: powerProfile,
            active_model: activeModel,
            privacy_vault: privacyVault ? "Enforced" : "Standard",
            context_engine_sensitivity: contextSensitivity
          }
        }),
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleResetDemoData = async () => {
    try {
      await fetch("http://127.0.0.1:8000/api/seed", { method: "POST" });
      setResetSuccess(true);
      setTimeout(() => setResetSuccess(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              Hardware & Workspace Settings
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
              Snapdragon NPU Control Center
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Configure Qualcomm Hexagon NPU execution providers, quantization modes, thermal profiles, and local privacy vaults.
          </p>
        </div>

        <button
          onClick={handleSaveSettings}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs sm:text-sm transition-all shadow-lg shadow-cyan-600/25 cursor-pointer"
        >
          {savedSuccess ? (
            <>
              <Check className="w-4 h-4 text-white" />
              <span>Settings Saved</span>
            </>
          ) : (
            <span>Apply Hardware Settings</span>
          )}
        </button>
      </div>

      {/* 1. Snapdragon NPU Acceleration Studio */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
          <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-100 font-mono">
              Qualcomm Hexagon NPU Acceleration
            </h3>
            <p className="text-xs text-slate-400">Target inference runtime and hardware offloading provider</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">
              Primary Hardware Accelerator
            </label>
            <select
              value={accelerator}
              onChange={(e) => setAccelerator(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="Qualcomm Hexagon NPU (DirectML / QNN)">
                Qualcomm Hexagon NPU (DirectML / QNN) - 45 TOPS [Recommended]
              </option>
              <option value="Qualcomm Adreno GPU (DirectML)">
                Qualcomm Adreno GPU (DirectML Accelerated)
              </option>
              <option value="Snapdragon Oryon CPU (ARM64 SIMD)">
                Snapdragon Oryon CPU (12 Cores ARM NEON Fallback)
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">
              Quantization Precision Mode
            </label>
            <select
              value={quantization}
              onChange={(e) => setQuantization(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="INT4 (QNN Optimized)">
                INT4 Symmetric (QNN Optimized - Peak Speed & 3.8x Battery Savings)
              </option>
              <option value="FP16 (DirectML)">
                FP16 Floating Point (High Mathematical Precision)
              </option>
              <option value="INT8 (Hybrid)">
                INT8 Quantized (Balanced Research Modeling)
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">
              Power & Thermal Profile
            </label>
            <select
              value={powerProfile}
              onChange={(e) => setPowerProfile(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="Balanced (Performance & Thermal Optimal)">
                Balanced: 2.75W Draw (Optimal All-Day Efficiency)
              </option>
              <option value="Maximum Performance">
                High Performance: Full 45 TOPS (Active Cooling)
              </option>
              <option value="Ultra-Power Saver">
                Ultra-Power Saver: 1.5W Draw (Emergency Battery Extension)
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-slate-400 mb-1.5">
              Active On-Device Model
            </label>
            <select
              value={activeModel}
              onChange={(e) => setActiveModel(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="Llama-3.2-3B-Instruct (INT4 QNN)">
                Llama-3.2-3B-Instruct (INT4 QNN) - Active
              </option>
              <option value="Phi-3.5-mini-instruct (INT4 DirectML)">
                Phi-3.5-mini-instruct (INT4 DirectML)
              </option>
              <option value="BGE-micro-v2 (ARM64 Vector Embeddings)">
                BGE-micro-v2 (Vector Embeddings Engine)
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* 2. Privacy & Air-Gap Vault */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
          <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-100 font-mono">
              Privacy & Air-Gap Data Vault
            </h3>
            <p className="text-xs text-slate-400">Strict local storage and zero cloud egress enforcement</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
          <div>
            <h4 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              Air-Gapped Local Inference Engine
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Prevents any document chunks, prompt tokens, or context snapshots from leaving this HP PC.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            Enforced (100% On-Device)
          </span>
        </div>
      </div>

      {/* 3. Context Engine Preferences */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-4">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
          <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-100 font-mono">
              Context Engine Sensitivity
            </h3>
            <p className="text-xs text-slate-400">Controls how proactively suggestions appear as you switch apps</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {["High", "Medium", "Quiet"].map((level) => (
            <button
              key={level}
              onClick={() => setContextSensitivity(level)}
              className={`p-3 rounded-xl border text-xs text-left transition-all cursor-pointer ${
                contextSensitivity === level
                  ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-200 font-semibold"
                  : "bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700"
              }`}
            >
              <div className="font-bold mb-1">{level} Sensitivity</div>
              <p className="text-[11px] text-slate-400 font-normal">
                {level === "High"
                  ? "Immediate proactive triggers on 2+ document shifts"
                  : level === "Medium"
                  ? "Emits suggestions on explicit focus changes"
                  : "Only updates badge without drawer alerts"}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* 4. Database Reset / Factory Demo Seed */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-xs font-semibold text-slate-200 font-mono flex items-center gap-1.5">
            <RotateCcw className="w-4 h-4 text-cyan-400" />
            Reset Sample Dataset
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Re-seeds clean initial data (solid-state battery papers, active context items, coding sessions, and AWS memory).
          </p>
        </div>

        <button
          onClick={handleResetDemoData}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          {resetSuccess ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">Data Re-seeded!</span>
            </>
          ) : (
            <span>Reload Sample Demo State</span>
          )}
        </button>
      </div>
    </div>
  );
}
