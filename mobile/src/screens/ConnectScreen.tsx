// First screen: what the app does, and a button that opens the phone's wallet app.

import { Image, StyleSheet, View } from "react-native";
import {
  Button,
  IconBadge,
  IconName,
  NoticeBanner,
  Txt,
} from "../components/ui";
import { colors } from "../lib/theme";
import { useAction } from "../lib/useAction";
import type { Leash } from "../lib/useLeash";

const POINTS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "shield",
    title: "Rules on-chain",
    text: "Caps, an allowlist and approvals, enforced by a Solana program.",
  },
  {
    icon: "bell",
    title: "Approve from here",
    text: "Bigger payments wait for you. Your phone tells you when.",
  },
  {
    icon: "power",
    title: "One-tap kill switch",
    text: "Every agent payment fails on-chain until you resume.",
  },
];

export function ConnectScreen({ leash }: { leash: Leash }) {
  const { busy, notice, run } = useAction();
  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <View style={styles.brand}>
          <Image
            source={require("../../assets/icon.png")}
            style={styles.mark}
            accessibilityIgnoresInvertColors
          />
          <Txt variant="title" style={{ fontSize: 18 }}>
            Leash
          </Txt>
        </View>
        <Txt variant="headline" style={styles.headline}>
          Give your AI agent a wallet. Keep it on a leash.
        </Txt>
        <Txt variant="body">
          Your agent pays for things. You set the limits, approve the big
          ones, and watch the chain block the rest.
        </Txt>
      </View>

      <View style={styles.points}>
        {POINTS.map((p) => (
          <View key={p.title} style={styles.point}>
            <IconBadge name={p.icon} tone="accent" size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="title" style={{ fontSize: 15 }}>
                {p.title}
              </Txt>
              <Txt variant="caption">{p.text}</Txt>
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: 12 }}>
        <Button
          label="Connect wallet"
          icon="arrow-up-right"
          busy={busy !== null}
          onPress={() => run("Connect", leash.connect, "Wallet connected")}
        />
        <Txt variant="caption" style={{ textAlign: "center" }}>
          Seed Vault, Phantom or Solflare, set to devnet. Free test funds, no
          real money.
        </Txt>
      </View>

      <View style={styles.noticeLayer} pointerEvents="none">
        <NoticeBanner notice={notice} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 20,
    backgroundColor: colors.paper,
  },
  top: { gap: 16 },
  brand: { flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 20 },
  mark: { width: 32, height: 32, borderRadius: 9 },
  headline: { fontSize: 32, lineHeight: 37 },
  points: { gap: 18 },
  point: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  noticeLayer: { position: "absolute", top: 8, left: 16, right: 16 },
});
