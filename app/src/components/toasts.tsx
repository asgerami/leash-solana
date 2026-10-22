"use client";

import { Toast } from "@/lib/useAction";
import { explorerUrl } from "@/lib/config";

export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-lg ring-1 ${
            t.kind === "success"
              ? "bg-emerald-950 text-emerald-100 ring-emerald-500/40"
              : "bg-red-950 text-red-100 ring-red-500/40"
          }`}
        >
          {t.text}
          {t.signature && (
            <a
              className="ml-2 underline"
              href={explorerUrl("tx", t.signature)}
              target="_blank"
              rel="noreferrer"
            >
              View tx
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
