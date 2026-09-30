"use client";

import React from "react";
import { Cpu, Zap, Thermometer, ShieldCheck, Activity } from "lucide-react";

interface TelemetryData {
  device?: string;
  accelerator?: string;
  npu_tops_max?: number;
  npu_tops_current?: number;
  npu_load_percent?: number;
  power_watts?: number;
  temperature_c?: number;
  active_model?: string;
  mode?: string;
  is_offline?: boolean;
  tokens_per_sec?: number;
  latency_ms?: number;
}

export default function NpuStatusCard({ telemetry }: { telemetry?: TelemetryData }) {
  const data = telemetry || {
    device: "Snapdragon(R) X Elite - Hexagon(TM) NPU",
    accelerator: "Qualcomm Hexagon NPU (DirectML / QNN)",
    npu_tops_max: 45.0,
    npu_tops_current: 36.8,
    npu_load_percent: 41.5,
    power_watts: 2.75,
    temperature_c: 41.2,
    active_model: "Llama-3.2-3B-Instruct (INT4 QNN)",
    mode: "Balanced High-Performance",
    is_offline: true,
    tokens_per_sec: 42.5,
    latency_ms: 14.2
  };

  return (
    <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 relative overflow-hidden bg-gradient-to-br from-slate-900/90 via-[#0a0e1c]/90 to-slate-950/90">
      {/* Background ambient glow */}
      <div className="absolute -top-16 -right-16 w-44 h-44 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-44 h-44 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 p-0.5 flex items-center justify-center shadow-lg shadow-rose-500/20">
            <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
              <Cpu className="w-5 h-5 text-rose-400" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-slate-100 text-sm tracking-tight font-mono">
                {data.device}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                45 TOPS NPU
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">{data.accelerator}</p>
          </div>
        </div>

        {/* Air-gap Privacy Lock Indicator */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span className="font-semibold">Air-Gapped: 100% On-Device</span>
        </div>
      </div>

      {/* Real-time Telemetry Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
        {/* NPU Compute Throughput */}
        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="flex items-center gap-1 font-mono">
              <Activity className="w-3.5 h-3.5 text-cyan-400" /> Compute Load
            </span>
            <span className="text-[10px] text-cyan-300">{data.npu_load_percent}%</span>
          </div>
          <div className="text-lg font-bold text-slate-100 font-mono flex items-baseline gap-1">
            {data.npu_tops_current} <span className="text-xs text-slate-400 font-normal">/ {data.npu_tops_max} TOPS</span>
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${data.npu_load_percent}%` }}
            />
          </div>
        </div>

        {/* System Power Draw */}
        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="flex items-center gap-1 font-mono">
              <Zap className="w-3.5 h-3.5 text-amber-400" /> Power Draw
            </span>
            <span className="text-[10px] text-emerald-400">Ultra-Low</span>
          </div>
          <div className="text-lg font-bold text-slate-100 font-mono flex items-baseline gap-1">
            {data.power_watts} <span className="text-xs text-slate-400 font-normal">Watts</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1 font-mono">~3.8x lower vs CPU/GPU</p>
        </div>

        {/* Thermal Envelope */}
        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="flex items-center gap-1 font-mono">
              <Thermometer className="w-3.5 h-3.5 text-indigo-400" /> Thermal State
            </span>
            <span className="text-[10px] text-emerald-400">Optimal</span>
          </div>
          <div className="text-lg font-bold text-slate-100 font-mono flex items-baseline gap-1">
            {data.temperature_c} <span className="text-xs text-slate-400 font-normal">°C</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1 font-mono">Fanless / Silent state</p>
        </div>

        {/* Inference Token Rate */}
        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="flex items-center gap-1 font-mono">
              <Cpu className="w-3.5 h-3.5 text-rose-400" /> Generation
            </span>
            <span className="text-[10px] text-cyan-300">INT4 QNN</span>
          </div>
          <div className="text-lg font-bold text-slate-100 font-mono flex items-baseline gap-1">
            {data.tokens_per_sec} <span className="text-xs text-slate-400 font-normal">tok/s</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1 font-mono">Latency: {data.latency_ms} ms</p>
        </div>
      </div>
    </div>
  );
}
