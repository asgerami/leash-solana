// First screen: what the app does, and a button that opens the phone's wallet app.

import { Image, StyleSheet, Text, View } from "react-native";
import { Button, NoticeBanner } from "../components/ui";
import { colors } from "../lib/theme";
import { useAction } from "../lib/useAction";
import type { Leash } from "../lib/useLeash";

export function ConnectScreen({ leash }: { leash: Leash }) {
  const { busy, notice, run } = useAction();
  return (
    <View style={styles.screen}>
      <View style={{ gap: 18 }}>
        <Image
          source={require("../../assets/splash-icon.png")}
          style={styles.logo}
        />
        <Text style={styles.headline}>
          Your AI agent spends. You hold the leash.
        </Text>
        <Text style={styles.body}>
          Approve your agent&apos;s bigger payments, see every payment the chain
          blocked, and stop the agent with one switch. The rules live in a
          Solana program, so they hold even if the agent is compromised.
        </Text>
      </View>
      <View style={{ gap: 12 }}>
        <NoticeBanner notice={notice} />
        <Button
          label="Connect wallet"
          busy={busy !== null}
          onPress={() => run("Connect", leash.connect, "Wallet connected")}
        />
        <Text style={styles.small}>
          Works with any Mobile Wallet Adapter wallet: Seed Vault on Seeker,
          Phantom or Solflare. Runs on devnet with free test funds.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: "space-between",
    padding: 24,
    paddingTop: 48,
    backgroundColor: colors.paper,
  },
  logo: { width: 56, height: 56 },
  headline: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: colors.ink,
  },
  body: { fontSize: 16, lineHeight: 24, color: colors.ink2 },
  small: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.ink3,
    textAlign: "center",
  },
});
