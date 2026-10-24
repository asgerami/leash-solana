// No vault yet: the same one-minute setup as the web dashboard. Get test funds, then create a
// vault that uses the hosted demo agent, holds 50 USDC and allows the demo merchant, in one
// transaction (one approval in the wallet app).

import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card, NoticeBanner } from "../components/ui";
import { DEMO, DEMO_DEPOSIT, DEMO_POLICY } from "../lib/config";
import { requestTestFunds } from "../lib/demoApi";
import { colors } from "../lib/theme";
import { useAction } from "../lib/useAction";
import type { Leash } from "../lib/useLeash";
import { shortKey } from "@leash/sdk";

export function SetupScreen({ leash }: { leash: Leash }) {
  const { busy, notice, run } = useAction(leash.refresh);
  const [funded, setFunded] = useState(false);
  const { client, owner } = leash;
  if (!client || !owner) return null;

  const getFunds = () =>
    run(
      "Get test funds",
      async () => {
        await requestTestFunds(owner);
        setFunded(true);
      },
      "Test SOL and 100 test USDC sent to your wallet"
    );

  const createVault = () =>
    run(
      "Create vault",
      () =>
        client.setupVault({
          agent: DEMO.agent,
          mint: DEMO.mint,
          ...DEMO_POLICY,
          deposit: DEMO_DEPOSIT,
          merchants: [DEMO.merchant],
        }),
      "Vault created"
    );

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.headline}>Set up your vault.</Text>
      <Text style={styles.body}>
        Two steps, about a minute. Then let the demo agent loose on it and watch
        the Solana program enforce your rules.
      </Text>
      <NoticeBanner notice={notice} />
      <Card
        title="1. Get test funds"
        subtitle="Devnet SOL for fees and 100 test USDC. No real money."
      >
        <Button
          label={funded ? "Sent" : "Get test funds"}
          variant={funded ? "secondary" : "primary"}
          busy={busy === "Get test funds"}
          disabled={busy !== null}
          onPress={getFunds}
        />
      </Card>
      <Card
        title="2. Create your vault"
        subtitle="50 USDC, max 10 per payment, 25 per day, approval above 5."
      >
        <Button
          label="Create vault"
          variant={funded ? "primary" : "secondary"}
          busy={busy === "Create vault"}
          disabled={busy !== null}
          onPress={createVault}
        />
      </Card>
      <View style={{ alignItems: "center", gap: 10 }}>
        <Text style={styles.small}>Connected as {shortKey(owner)}</Text>
        <Button
          label="Disconnect"
          variant="secondary"
          onPress={leash.disconnect}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    padding: 20,
    paddingTop: 40,
    gap: 16,
    backgroundColor: colors.paper,
  },
  headline: {
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.8,
    color: colors.ink,
  },
  body: { fontSize: 15, lineHeight: 22, color: colors.ink2 },
  small: { fontSize: 12, color: colors.ink3 },
});
