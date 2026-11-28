// The vault's history, read straight from the chain. Blocked payments are included: the
// transaction failed, but it is still on-chain with the program's error code.
// The wording comes from the SDK, so it matches the web dashboard.

import { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { ActivityItem, describeActivity, FeedIcon, FeedRow } from "@leash/sdk";
import { explorerUrl } from "../lib/config";
import { colors, fonts, radius } from "../lib/theme";
import { IconBadge, IconName, PressableScale, Tone, Txt } from "./ui";

/** The vault's history as display rows, newest first. */
export function feedRows(items: ActivityItem[]): FeedRow[] {
  return items.flatMap(describeActivity);
}

// Informational rows get an icon for what happened; payments use their status icon.
const FEED_ICONS: Record<FeedIcon, IconName> = {
  vault: "lock",
  deposit: "download",
  withdraw: "upload",
  rules: "sliders",
  "merchant-add": "user-plus",
  "merchant-remove": "user-minus",
  key: "key",
  pause: "pause-circle",
  resume: "play-circle",
  reject: "slash",
  expire: "clock",
};

function badge(row: FeedRow): { name: IconName; tone: Tone } {
  if (row.icon) return { name: FEED_ICONS[row.icon], tone: "info" };
  if (row.tone === "paid") return { name: "check-circle", tone: "paid" };
  if (row.tone === "pending") return { name: "clock", tone: "pending" };
  if (row.tone === "blocked") return { name: "x-circle", tone: "blocked" };
  return { name: "activity", tone: "info" };
}

const time = (t: number) =>
  new Date(t * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

/** One transaction. Tapping it opens it in Solana Explorer. */
function Row({ row, first }: { row: FeedRow; first: boolean }) {
  const b = badge(row);
  return (
    <PressableScale
      onPress={() => Linking.openURL(explorerUrl("tx", row.signature))}
      accessibilityRole="link"
      accessibilityLabel={row.title}
      accessibilityHint="Opens the transaction in Solana Explorer"
      style={[styles.row, !first && styles.rowLine]}
    >
      <IconBadge name={b.name} tone={b.tone} size={36} />
      <View style={{ flex: 1, gap: 3 }}>
        <Txt
          variant="body"
          color={row.tone === "blocked" ? colors.badInk : colors.text}
          style={styles.title}
        >
          {row.title}
        </Txt>
        {row.detail && (
          <Txt variant="caption" numberOfLines={2}>
            {row.detail}
          </Txt>
        )}
      </View>
      {row.time && <Txt variant="monoSmall">{time(row.time)}</Txt>}
    </PressableScale>
  );
}

/** A panel of transaction rows. */
export function ActivityList({ rows }: { rows: FeedRow[] }) {
  return (
    <View style={styles.panel}>
      {rows.map((row, i) => (
        <Row key={row.key} row={row} first={i === 0} />
      ))}
    </View>
  );
}

type Filter = "all" | "paid" | "pending" | "blocked";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "paid", label: "Paid" },
  { key: "pending", label: "Waiting" },
  { key: "blocked", label: "Blocked" },
];

/** "Today", "Yesterday" or the date, for grouping rows by day. */
function dayLabel(t: number | null): string {
  if (!t) return "Pending confirmation";
  const d = new Date(t * 1000);
  const today = new Date();
  const start = (x: Date) =>
    new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(today) - start(d)) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

/** The full history: filter by status, grouped by day. */
export function ActivityPage({ items }: { items: ActivityItem[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const all = feedRows(items);
  const rows = filter === "all" ? all : all.filter((r) => r.tone === filter);
  const counts: Record<Filter, number> = {
    all: all.length,
    paid: all.filter((r) => r.tone === "paid").length,
    pending: all.filter((r) => r.tone === "pending").length,
    blocked: all.filter((r) => r.tone === "blocked").length,
  };

  // Rows are newest first, so each day's rows are already together.
  const groups: { day: string; rows: FeedRow[] }[] = [];
  for (const row of rows) {
    const day = dayLabel(row.time);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.rows.push(row);
    else groups.push({ day, rows: [row] });
  }

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.filters} accessibilityRole="tablist">
        {FILTERS.map((f) => {
          const on = f.key === filter;
          return (
            <PressableScale
              key={f.key}
              onPress={() => setFilter(f.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${f.label}, ${counts[f.key]}`}
              style={[styles.filter, on && styles.filterOn]}
            >
              <Text style={[styles.filterText, on && { color: colors.text }]}>
                {f.label}
              </Text>
              <Text style={[styles.filterCount, on && { color: colors.accentInk }]}>
                {counts[f.key]}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      {groups.length === 0 ? (
        <View style={styles.empty}>
          <Txt variant="label">
            {all.length === 0
              ? "Nothing yet. Payments, approvals and blocked attempts appear here."
              : "No transactions with this status yet."}
          </Txt>
        </View>
      ) : (
        groups.map((g) => (
          <View key={g.day} style={{ gap: 8 }}>
            <Txt variant="label" style={{ paddingHorizontal: 4 }}>
              {g.day}
            </Txt>
            <ActivityList rows={g.rows} />
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
  },
  rowLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  title: { fontSize: 14, lineHeight: 19 },
  filters: { flexDirection: "row", gap: 8 },
  filter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterOn: { backgroundColor: colors.raised, borderColor: colors.lineStrong },
  filterText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text3 },
  filterCount: { fontFamily: fonts.mono, fontSize: 11.5, color: colors.text3 },
  empty: {
    borderRadius: radius.panel,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.lineStrong,
    padding: 20,
    alignItems: "center",
  },
});
