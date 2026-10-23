"use client";

// The dark "agent console": the agent's world. Used live in the dashboard playground and,
// with a scripted replay, as the product preview on the landing page.

import { ReactNode, useEffect, useRef } from "react";
import { cx } from "./ui";

export type ConsoleTone = "paid" | "pending" | "blocked" | "info" | "agent";

export interface ConsoleLine {
  id: number | string;
  tone: ConsoleTone;
  text: ReactNode;
  detail?: ReactNode;
  href?: string;
}

// Each line starts with a short label, like a log: what kind of event it is.
const TONE: Record<ConsoleTone, { tag: string; className: string }> = {
  agent: { tag: "agent", className: "text-zinc-400" },
  info: { tag: "", className: "text-zinc-500" },
  paid: { tag: "paid", className: "text-[#4ade80]" },
  pending: { tag: "wait", className: "text-[#fbbf24]" },
  blocked: { tag: "block", className: "text-[#f87171]" },
};

export function AgentConsole({
  lines,
  title = "agent",
  status,
  className,
  emptyHint,
}: {
  lines: ConsoleLine[];
  title?: string;
  status?: ReactNode;
  className?: string;
  emptyHint?: ReactNode;
}) {
  // Keep the newest line in view as the agent works.
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [lines.length]);

  return (
    <div
      className={cx(
        "overflow-hidden rounded-2xl border border-console bg-console text-[12.5px] shadow-lift",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-console-line px-4 py-2.5">
        <span className="truncate font-mono text-[11px] text-zinc-500">
          {title}
        </span>
        {status}
      </div>
      <ol
        ref={list}
        className="max-h-[420px] space-y-1.5 overflow-y-auto px-4 py-3.5 font-mono leading-relaxed"
      >
        {lines.length === 0 && emptyHint && (
          <li className="text-zinc-500">{emptyHint}</li>
        )}
        {lines.map((l) => (
          <li
            key={l.id}
            className={cx("flex animate-rise gap-3", TONE[l.tone].className)}
          >
            <span className="w-10 shrink-0 select-none">
              {TONE[l.tone].tag}
            </span>
            <span className="min-w-0">
              <span className={l.tone === "agent" ? "" : "text-zinc-100"}>
                {l.text}
              </span>
              {l.detail && (
                <span className={cx("block", TONE[l.tone].className)}>
                  {l.detail}
                </span>
              )}
              {l.href && (
                <a
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-2 text-zinc-500 underline decoration-zinc-700 hover:text-zinc-200"
                >
                  tx
                </a>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
