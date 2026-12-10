"use client";

import React from "react";
import { Cpu, Zap, Thermometer, ShieldCheck, Activity, MemoryStick, AlertTriangle, BatteryMedium } from "lucide-react";

// Shape returned by GET /api/telemetry (backend/ai_service.py -> get_telemetry).
// Every number here is measured; anything unavailable is null and shown as "n/a".
export interface Telemetry {
  device: string;
  accelerator: string;
  hardware: {
    cpu_name: string;
    architecture: string;
    logical_cores: number;
    ram_total_gb: number;
    is_snapdragon: boolean;
    npu: string | null;
    gpu_name: string | null;
    gpu_vram_gb: number | null;
  };
  live: {
    cpu_percent: number;
    ram_used_gb: number;
    ram_total_gb: number;
    ram_percent: number;
    battery: { percent: number; plugged_in: boolean; minutes_left: number | null } | null;
    gpu: {
      utilization_percent: number | null;
      vram_used_gb: number;
      vram_total_gb: number;
      temperature_c: number | null;
      power_watts: number | null;
    } | null;
  };
  ai: {
    online: boolean;
    model: string;
    model_ready: boolean;
    embed_model: string;
    embed_model_ready: boolean;
    loaded: boolean;
    processor: string | null;
    error: string | null;
    last_tokens_per_sec: number | null;
    last_ttft_ms: number | null;
    avg_tokens_per_sec: number | null;
  };
}

const na = (v: number | null | undefined, unit = "") => (v === null || v === undefined ? "n/a" : `${v}${unit}`);

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
      <div className={`${color} h-full rounded-full transition-all duration-500`} style={{ width: `${Math.min(100, pct || 0)}%` }} />
    </div>
  );
}

export default function NpuStatusCard({ telemetry }: { telemetry?: Telemetry | null }) {
  if (!telemetry) {
    return (
      <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 text-xs text-slate-400 font-mono">
        Reading hardware telemetry… (is the backend running on port 8000?)
      </div>
    );
  }
  const { hardware: hw, live, ai } = telemetry;
  const gpu = live.gpu;
  const aiState = !ai.online
    ? { label: "AI engine offline", cls: "bg-rose-500/15 border-rose-500/30 text-rose-300" }
    : !ai.model_ready
    ? { label: `Model ${ai.model} not downloaded`, cls: "bg-amber-500/15 border-amber-500/30 text-amber-300" }
    : { label: "Local AI ready · nothing leaves this PC", cls: "bg-emerald-500/15 border-emerald-500/30 text-emerald-300" };

  return (
    <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 relative overflow-hidden bg-gradient-to-br from-slate-900/90 via-[#0a0e1c]/90 to-slate-950/90">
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
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-slate-100 text-sm tracking-tight font-mono">{hw.cpu_name}</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                {hw.architecture} · {hw.logical_cores} threads · {hw.ram_total_gb} GB
              </span>
              {hw.npu && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  {hw.npu}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Model <span className="text-cyan-300">{ai.model}</span> on {ai.processor || telemetry.accelerator}
              {!ai.loaded && ai.online && " (loads on first request)"}
            </p>
          </div>
        </div>

        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono ${aiState.cls}`}>
          {ai.online && ai.model_ready ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span className="font-semibold">{aiState.label}</span>
        </div>
      </div>

      {!ai.online && ai.error && (
        <p className="mt-3 text-[11px] font-mono text-rose-300/90">{ai.error}</p>
      )}

      {/* Live grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="flex items-center gap-1 font-mono"><Activity className="w-3.5 h-3.5 text-cyan-400" /> CPU Load</span>
            <span className="text-[10px] text-slate-400">{hw.logical_cores} threads</span>
          </div>
          <div className="text-lg font-bold text-slate-100 font-mono">{live.cpu_percent}%</div>
          <Bar pct={live.cpu_percent} color="bg-gradient-to-r from-cyan-500 to-blue-500" />
        </div>

        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="flex items-center gap-1 font-mono"><MemoryStick className="w-3.5 h-3.5 text-indigo-400" /> RAM</span>
            <span className="text-[10px] text-slate-400">{live.ram_percent}%</span>
          </div>
          <div className="text-lg font-bold text-slate-100 font-mono flex items-baseline gap-1">
            {live.ram_used_gb} <span className="text-xs text-slate-400 font-normal">/ {live.ram_total_gb} GB</span>
          </div>
          <Bar pct={live.ram_percent} color="bg-gradient-to-r from-indigo-500 to-purple-500" />
        </div>

        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="flex items-center gap-1 font-mono"><Zap className="w-3.5 h-3.5 text-amber-400" /> GPU</span>
            <span className="text-[10px] text-slate-400 truncate max-w-[60%]">{hw.gpu_name || "none detected"}</span>
          </div>
          {gpu ? (
            <>
              <div className="text-lg font-bold text-slate-100 font-mono flex items-baseline gap-1">
                {na(gpu.utilization_percent, "%")}
                <span className="text-xs text-slate-400 font-normal">· {gpu.vram_used_gb}/{gpu.vram_total_gb} GB</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 font-mono flex items-center gap-2">
                <span className="flex items-center gap-0.5"><Thermometer className="w-3 h-3" />{na(gpu.temperature_c, "°C")}</span>
                <span>{na(gpu.power_watts, " W")}</span>
              </p>
            </>
          ) : (
            <div className="text-lg font-bold text-slate-500 font-mono">n/a</div>
          )}
        </div>

        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/60">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="flex items-center gap-1 font-mono"><Cpu className="w-3.5 h-3.5 text-rose-400" /> Generation</span>
            <span className="text-[10px] text-cyan-300">measured</span>
          </div>
          <div className="text-lg font-bold text-slate-100 font-mono flex items-baseline gap-1">
            {na(ai.last_tokens_per_sec)} <span className="text-xs text-slate-400 font-normal">tok/s</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-1 font-mono">
            First token: {na(ai.last_ttft_ms, " ms")} · avg {na(ai.avg_tokens_per_sec)} tok/s
          </p>
        </div>
      </div>

      {live.battery && (
        <p className="mt-3 text-[11px] text-slate-400 font-mono flex items-center gap-1.5">
          <BatteryMedium className="w-3.5 h-3.5 text-emerald-400" />
          Battery {live.battery.percent}% · {live.battery.plugged_in ? "plugged in" : "on battery"}
          {live.battery.minutes_left !== null && !live.battery.plugged_in &&
            ` · ~${Math.floor(live.battery.minutes_left / 60)}h ${live.battery.minutes_left % 60}m left`}
        </p>
      )}
    </div>
  );
}
