"use client";

import { CircleCheck, OctagonX } from "lucide-react";
import { Toast } from "@/lib/useAction";
import { explorerUrl } from "@/lib/config";

export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none fixed right-4 top-16 z-50 flex sm:bottom-4 sm:top-auto w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex animate-rise items-start gap-2.5 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] shadow-lift"
        >
          {t.kind === "success" ? (
            <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-good" />
          ) : (
            <OctagonX className="mt-0.5 h-4 w-4 shrink-0 text-bad" />
          )}
          <span className="min-w-0">
            <span className={t.kind === "error" ? "text-bad-ink" : "text-ink"}>
              {t.text}
            </span>
            {t.signature && (
              <a
                className="ml-2 text-ink-3 underline hover:text-ink"
                href={explorerUrl("tx", t.signature)}
                target="_blank"
                rel="noreferrer"
              >
                View tx
              </a>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
