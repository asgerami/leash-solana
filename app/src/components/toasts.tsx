"use client";

import { CircleCheck, OctagonX } from "lucide-react";
import { Toast } from "@/lib/useAction";
import { explorerUrl } from "@/lib/config";

export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    // On phones the toasts sit over the balance, so only the newest one is shown there.
    <div className="pointer-events-none fixed right-4 top-16 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 sm:bottom-4 sm:top-auto max-sm:[&>*:not(:last-child)]:hidden">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto enter-up flex items-start gap-2.5 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] shadow-lift"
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
