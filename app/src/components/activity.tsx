"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CircleCheck,
  Clock3,
  Dot,
  KeyRound,
  OctagonX,
  Play,
  Power,
  SlidersHorizontal,
  Store,
  TimerOff,
  Undo2,
  LockKeyhole,
  X,
} from "lucide-react";
import { ActivityItem, describeActivity, FeedIcon, RowTone } from "@leash/sdk";
import { explorerUrl } from "@/lib/config";
import { Card, cx } from "./ui";

const ICON: Record<RowTone, React.ReactNode> = {
  paid: <CircleCheck className="h-4 w-4 text-good" />,
  pending: <Clock3 className="h-4 w-4 text-warn" />,
  blocked: <OctagonX className="h-4 w-4 text-bad" />,
  info: <Dot className="h-4 w-4 text-ink-3" />,
};

const INFO_ICON: Record<FeedIcon, React.ReactNode> = {
  vault: <LockKeyhole className="h-3.5 w-3.5 text-ink-2" />,
  deposit: <ArrowDownToLine className="h-3.5 w-3.5 text-ink-2" />,
  withdraw: <ArrowUpFromLine className="h-3.5 w-3.5 text-ink-2" />,
  rules: <SlidersHorizontal className="h-3.5 w-3.5 text-ink-2" />,
  "merchant-add": <Store className="h-3.5 w-3.5 text-ink-2" />,
  "merchant-remove": <X className="h-3.5 w-3.5 text-ink-2" />,
  key: <KeyRound className="h-3.5 w-3.5 text-ink-2" />,
  pause: <Power className="h-3.5 w-3.5 text-bad" />,
  resume: <Play className="h-3.5 w-3.5 text-ink-2" />,
  reject: <Undo2 className="h-3.5 w-3.5 text-ink-2" />,
  expire: <TimerOff className="h-3.5 w-3.5 text-ink-2" />,
};

const RING: Record<RowTone, string> = {
  paid: "bg-good-soft",
  pending: "bg-warn-soft",
  blocked: "bg-bad-soft",
  info: "bg-sunken",
};

/** Everything that happened to the vault, read from the chain (newest first). */
export function Activity({ activity }: { activity: ActivityItem[] }) {
  const rows = activity.flatMap(describeActivity);
  const blocked = rows.filter((r) => r.tone === "blocked").length;

  return (
    <Card
      title="Activity"
      subtitle={`Read straight from the chain. ${blocked} blocked attempt${
        blocked === 1 ? "" : "s"
      }.`}
    >
      {rows.length === 0 && (
        <p className="text-[13px] text-ink-3">No activity yet.</p>
      )}
      <ol className="-mx-2">
        {rows.map((row) => (
          <li key={row.key}>
            <a
              href={explorerUrl("tx", row.signature)}
              target="_blank"
              rel="noreferrer"
              className="group flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-paper"
              title="View transaction on Explorer"
            >
              <span
                className={cx(
                  "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                  RING[row.tone]
                )}
              >
                {row.icon ? INFO_ICON[row.icon] : ICON[row.tone]}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cx(
                    "block text-[13px]",
                    row.tone === "blocked"
                      ? "font-medium text-bad-ink"
                      : "text-ink",
                    row.tone === "info" && "text-ink-2"
                  )}
                >
                  {row.title}
                </span>
                {row.detail && (
                  <span className="block truncate text-[12px] text-ink-3">
                    {row.detail}
                  </span>
                )}
              </span>
              <span className="shrink-0 pt-0.5 font-mono text-[11px] tabular-nums text-ink-3 group-hover:text-ink">
                {row.time
                  ? new Date(row.time * 1000).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })
                  : "tx"}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </Card>
  );
}
