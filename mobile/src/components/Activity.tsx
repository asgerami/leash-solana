// The vault's history, read straight from the chain. Blocked payments are included: the
// transaction failed, but it is still on-chain with the program's error code.
// The wording comes from the SDK, so it matches the web dashboard.

import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { ActivityItem, describeActivity } from "@leash/sdk";
import { explorerUrl } from "../lib/config";
import { colors } from "../lib/theme";
import { Card, toneDot } from "./ui";

export function Activity({ items }: { items: ActivityItem[] }) {
  const rows = items.flatMap(describeActivity);
  const blocked = rows.filter((r) => r.tone === "blocked").length;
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
      {rows.length === 0 && <Text style={styles.detail}>Nothing yet.</Text>}
      {rows.map((row) => (
        <Pressable
          key={row.key}
          onPress={() => Linking.openURL(explorerUrl("tx", row.signature))}
          accessibilityRole="link"
          accessibilityHint="Opens the transaction in Solana Explorer"
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}
        >
          <View style={[styles.dot, { backgroundColor: toneDot(row.tone) }]} />
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.title,
                row.tone === "blocked" && { color: colors.badInk },
              ]}
            >
              {row.title}
            </Text>
            {row.detail && <Text style={styles.detail}>{row.detail}</Text>}
          </View>
          {row.time && (
            <Text style={styles.time}>
              {new Date(row.time * 1000).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          )}
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  dot: { width: 9, height: 9, borderRadius: 5, marginTop: 5 },
  title: { fontSize: 14, color: colors.ink, lineHeight: 19 },
  detail: { fontSize: 12, color: colors.ink3, marginTop: 2, lineHeight: 17 },
  time: {
    fontSize: 11,
    color: colors.ink3,
    fontFamily: "monospace",
    marginTop: 2,
  },
});
