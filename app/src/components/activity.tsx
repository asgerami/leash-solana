"use client";

import { ActivityItem } from "@leash/sdk";
import { explorerUrl } from "@/lib/config";
import { describeActivity, RowTone } from "@/lib/describe";
import { Card } from "./ui";

const DOT: Record<RowTone, string> = {
  paid: "bg-emerald-400",
  pending: "bg-amber-400",
  blocked: "bg-red-500",
  info: "bg-zinc-500",
};

const TITLE: Record<RowTone, string> = {
  paid: "text-white",
  pending: "text-amber-200",
  blocked: "text-red-300",
  info: "text-zinc-300",
};

/** Everything that happened to the vault, read from the chain (newest first). */
export function Activity({ activity }: { activity: ActivityItem[] }) {
  const rows = activity.flatMap(describeActivity);
  const blocked = rows.filter((r) => r.tone === "blocked").length;

  return (
    <Card
      title="Activity"
      subtitle={`Read from the chain. ${blocked} blocked attempt${
        blocked === 1 ? "" : "s"
      } shown in red.`}
    >
      {rows.length === 0 && (
        <p className="text-sm text-zinc-500">No activity yet.</p>
      )}
      <ol className="space-y-1">
        {rows.map((row) => (
          <li
            key={row.key}
            className="flex gap-3 rounded-lg px-2 py-2 hover:bg-white/[0.03]"
          >
            <span
              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                DOT[row.tone]
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className={`text-sm ${TITLE[row.tone]}`}>{row.title}</div>
              {row.detail && (
                <div className="truncate text-xs text-zinc-500">
                  {row.detail}
                </div>
              )}
            </div>
            <a
              href={explorerUrl("tx", row.signature)}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 text-xs text-zinc-500 hover:text-white"
              title="View transaction"
            >
              {row.time ? new Date(row.time * 1000).toLocaleTimeString() : "tx"}
            </a>
          </li>
        ))}
      </ol>
    </Card>
  );
}
