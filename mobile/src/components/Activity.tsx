// The vault's history, read straight from the chain. Blocked payments are included: the
// transaction failed, but it is still on-chain with the program's error code.
// The wording comes from the SDK, so it matches the web dashboard.

import { Linking, StyleSheet, View } from "react-native";
import { ActivityItem, describeActivity, FeedIcon, FeedRow } from "@leash/sdk";
import { explorerUrl } from "../lib/config";
import { colors } from "../lib/theme";
import { Card, IconBadge, IconName, PressableScale, Tone, Txt } from "./ui";

// How many rows show before "Show all": the newest ones matter most on a phone.
const FIRST_ROWS = 8;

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

export function Activity({
  items,
  showAll,
  onShowAll,
}: {
  items: ActivityItem[];
  showAll: boolean;
  onShowAll: () => void;
}) {
  const rows = items.flatMap(describeActivity);
  const blocked = rows.filter((r) => r.tone === "blocked").length;
  const visible = showAll ? rows : rows.slice(0, FIRST_ROWS);
  return (
    <Card
      title="Activity"
      subtitle={
        blocked
          ? `Read from the chain. ${blocked} blocked attempt${
              blocked > 1 ? "s" : ""
            }.`
          : "Read from the chain."
      }
    >
      {rows.length === 0 && (
        <Txt variant="caption">
          Nothing yet. Payments, approvals and blocked attempts appear here.
        </Txt>
      )}
      {visible.map((row, i) => {
        const b = badge(row);
        return (
          <PressableScale
            key={row.key}
            onPress={() => Linking.openURL(explorerUrl("tx", row.signature))}
            accessibilityRole="link"
            accessibilityLabel={row.title}
            accessibilityHint="Opens the transaction in Solana Explorer"
            style={[styles.row, i > 0 && styles.rowLine]}
          >
            <IconBadge name={b.name} tone={b.tone} size={30} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt
                variant="body"
                color={row.tone === "blocked" ? colors.badInk : colors.ink}
                style={styles.title}
              >
                {row.title}
              </Txt>
              {row.detail && <Txt variant="caption">{row.detail}</Txt>}
            </View>
            {row.time && (
              <Txt variant="monoSmall" style={{ marginTop: 2 }}>
                {new Date(row.time * 1000).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Txt>
            )}
          </PressableScale>
        );
      })}
      {!showAll && rows.length > FIRST_ROWS && (
        <PressableScale
          onPress={onShowAll}
          accessibilityLabel={`Show all ${rows.length}`}
          style={styles.more}
        >
          <Txt variant="label" color={colors.ink2}>
            Show all {rows.length}
          </Txt>
        </PressableScale>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 11,
  },
  rowLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  title: { fontSize: 14, lineHeight: 19 },
  more: {
    alignSelf: "stretch",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
});
