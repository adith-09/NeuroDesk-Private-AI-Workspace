"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  BrainCircuit,
  ChevronRight,
  CircleCheck,
  Clock3,
  Eye,
  FileLock2,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { fetchApi } from "@/lib/api";

type Action = {
  id: string;
  title: string;
  description: string;
  destination: string;
  estimated_seconds: number;
  scope: string[];
  evidence: string[];
  risk: string;
};

type LedgerEntry = {
  id: string;
  action_id: string;
  title: string;
  status: "approved" | "completed";
  scope: string[];
  evidence: string[];
  created_at: string;
  result?: string | null;
};

type MissionData = {
  actions: Action[];
  history: LedgerEntry[];
  privacy: { processing: string; egress: string; consent: string };
};

export default function MissionControlPage() {
  const [data, setData] = useState<MissionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const refresh = async () => {
    try {
      setData(await fetchApi<MissionData>("/api/mission-control"));
    } catch {
      setNotice("Start the local backend to load the live action queue.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  const approve = async (action: Action) => {
    setBusyAction(action.id);
    setNotice("");
    try {
      const result = await fetchApi<{ ledger_id: string }>("/api/mission-control/approve", {
        method: "POST",
        body: JSON.stringify({ action_id: action.id }),
      });
      setNotice(`Approved locally. The review record is ${result.ledger_id}.`);
      await refresh();
    } catch {
      setNotice("NeuroDesk could not save this approval. Please try again.");
    } finally {
      setBusyAction(null);
    }
  };

  const run = async (entry: LedgerEntry) => {
    setBusyAction(entry.id);
    setNotice("");
    try {
      const result = await fetchApi<{ result: string }>(`/api/mission-control/${entry.id}/run`, { method: "POST" });
      setNotice(result.result);
      await refresh();
    } catch {
      setNotice("This action could not run. Refresh the local queue and try again.");
    } finally {
      setBusyAction(null);
    }
  };

  const approvedFor = (actionId: string) => data?.history.find((entry) => entry.action_id === actionId && entry.status === "approved");

  return (
    <div className="max-w-6xl mx-auto space-y-7 pb-12">
      <section className="relative overflow-hidden rounded-3xl border border-cyan-500/25 bg-gradient-to-br from-cyan-950/40 via-slate-950 to-indigo-950/30 px-6 py-7 sm:px-8">
        <div className="absolute -right-16 -top-20 w-64 h-64 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="relative max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-300 uppercase tracking-wider">
            <BrainCircuit className="w-4 h-4" /> Explainable ambient intelligence
          </div>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">Mission Control</h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300 max-w-2xl">
            NeuroDesk turns the current workspace into proposed local actions. Every action shows its evidence,
            asks for approval, and leaves a reviewable record before it runs.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "Processing boundary", value: data?.privacy.processing || "Loading local policy", icon: FileLock2, tone: "text-cyan-300" },
          { label: "Network boundary", value: data?.privacy.egress || "Loading local policy", icon: ShieldCheck, tone: "text-emerald-300" },
          { label: "Human control", value: data?.privacy.consent || "Loading local policy", icon: Eye, tone: "text-indigo-300" },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="glass-panel rounded-2xl p-4 border border-slate-800/80">
            <Icon className={`w-5 h-5 ${tone}`} />
            <p className="mt-3 text-[11px] uppercase font-mono tracking-wider text-slate-500">{label}</p>
            <p className="mt-1 text-sm font-semibold text-slate-200">{value}</p>
          </div>
        ))}
      </section>

      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100">
          <CircleCheck className="w-5 h-5 shrink-0 text-cyan-300" /> <span className="whitespace-pre-wrap">{notice}</span>
        </div>
      )}

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-cyan-400" />
          <h2 className="text-lg font-bold text-white">Suggested next actions</h2>
          <span className="text-xs font-mono text-slate-500">Derived from visible local context</span>
        </div>

        {loading ? (
          <div className="glass-panel rounded-2xl p-8 flex items-center gap-3 text-slate-400"><Loader2 className="animate-spin w-5 h-5" /> Reading local workspace signals</div>
        ) : data?.actions.length ? data.actions.map((action) => {
          const approval = approvedFor(action.id);
          return (
            <article key={action.id} className="glass-panel rounded-2xl border border-slate-800/80 p-5 sm:p-6">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-300 uppercase tracking-wider"><Clock3 className="w-3.5 h-3.5" /> Estimated {action.estimated_seconds}s local review</div>
                  <h3 className="mt-2 text-lg font-bold text-white">{action.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{action.description}</p>
                  <div className="mt-4 grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl bg-slate-950/60 p-3 border border-slate-800/80">
                      <p className="font-mono text-slate-500 uppercase">Evidence read</p>
                      <p className="mt-1.5 text-slate-300">{action.evidence.join(" · ")}</p>
                    </div>
                    <div className="rounded-xl bg-slate-950/60 p-3 border border-slate-800/80">
                      <p className="font-mono text-slate-500 uppercase">Bounded scope</p>
                      <p className="mt-1.5 text-slate-300">{action.scope.join(" · ")}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-amber-200/80">{action.risk}</p>
                </div>
                <div className="shrink-0 flex flex-row lg:flex-col gap-2">
                  {!approval ? (
                    <button onClick={() => approve(action)} disabled={busyAction === action.id} className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors">
                      {busyAction === action.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <BadgeCheck className="w-4 h-4" />} Approve locally
                    </button>
                  ) : (
                    <button onClick={() => run(approval)} disabled={busyAction === approval.id} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors">
                      {busyAction === approval.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />} Run approved action
                    </button>
                  )}
                  <Link href={action.destination} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 hover:border-cyan-500/50 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors">
                    Review workspace <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </article>
          );
        }) : (
          <div className="glass-panel rounded-2xl p-8 text-slate-400">Open a research paper, draft, or code file to build a local action queue.</div>
        )}
      </section>

      {!!data?.history.length && (
        <section className="glass-panel rounded-2xl border border-slate-800/80 p-5">
          <h2 className="text-base font-bold text-white">Local approval ledger</h2>
          <div className="mt-4 space-y-2">
            {data.history.slice(0, 5).map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-4 rounded-xl bg-slate-950/50 border border-slate-800/70 px-4 py-3">
                <div className="min-w-0"><p className="text-sm text-slate-200 truncate">{entry.title}</p><p className="text-xs text-slate-500">{entry.evidence.join(" · ")}</p>{entry.result && <p className="text-xs text-slate-400 mt-1 whitespace-pre-wrap">{entry.result}</p>}</div>
                <span className={`shrink-0 text-xs font-mono px-2.5 py-1 rounded-full ${entry.status === "completed" ? "bg-emerald-500/15 text-emerald-300" : "bg-cyan-500/15 text-cyan-300"}`}>{entry.status}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
