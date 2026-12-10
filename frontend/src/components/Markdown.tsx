"use client";

import React from "react";

/**
 * Tiny Markdown renderer for model output: headings, bullet/numbered lists, **bold**,
 * `code`, fenced code blocks and [1]-style citations.
 *
 * It builds React elements instead of using dangerouslySetInnerHTML, so text coming
 * from the model or from documents can never inject HTML/script into the page.
 */
function inline(text: string, key: string | number): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[\d+\])/g).filter(Boolean);
  return parts.map((p, i) => {
    const k = `${key}-${i}`;
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={k} className="text-white font-semibold">{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`")) return <code key={k} className="px-1 py-0.5 rounded bg-slate-800 text-cyan-300 font-mono text-[0.9em]">{p.slice(1, -1)}</code>;
    if (/^\[\d+\]$/.test(p)) return <sup key={k} className="text-cyan-400 font-mono font-bold mx-0.5">{p}</sup>;
    return <React.Fragment key={k}>{p}</React.Fragment>;
  });
}

export default function Markdown({ text, className = "" }: { text: string; className?: string }) {
  const lines = (text || "").replace(/\r/g, "").split("\n");
  const out: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let code: string[] | null = null;

  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    out.push(
      <Tag key={`l${out.length}`} className={`${list.ordered ? "list-decimal" : "list-disc"} pl-5 space-y-1 text-slate-300`}>
        {list.items.map((it, i) => <li key={i}>{inline(it, i)}</li>)}
      </Tag>,
    );
    list = null;
  };

  lines.forEach((raw, idx) => {
    const line = raw.trimEnd();
    if (line.trim().startsWith("```")) {
      if (code) {
        out.push(<pre key={`c${idx}`} className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300 overflow-x-auto">{code.join("\n")}</pre>);
        code = null;
      } else {
        flushList();
        code = [];
      }
      return;
    }
    if (code) {
      code.push(raw);
      return;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    const ul = line.match(/^\s*[-*•]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (h) {
      flushList();
      const size = h[1].length <= 1 ? "text-base" : h[1].length === 2 ? "text-sm" : "text-sm";
      out.push(<h4 key={idx} className={`${size} font-bold text-cyan-300 mt-3`}>{inline(h[2], idx)}</h4>);
    } else if (ul || ol) {
      const ordered = !!ol;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push((ul || ol)![1]);
    } else if (!line.trim()) {
      flushList();
    } else {
      flushList();
      out.push(<p key={idx} className="text-slate-300 leading-relaxed">{inline(line, idx)}</p>);
    }
  });
  flushList();
  if (code) out.push(<pre key="c-end" className="p-3 rounded-lg bg-slate-950 text-xs font-mono">{(code as string[]).join("\n")}</pre>);

  return <div className={`space-y-2 text-xs sm:text-sm ${className}`}>{out}</div>;
}
