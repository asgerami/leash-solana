// No vault yet: the same one-minute setup as the web dashboard. Get test funds, then create a
// vault that uses the hosted demo agent, holds 50 USDC and allows the demo merchant, in one
// transaction (one approval in the wallet app).

import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { formatUsdc, shortKey } from "@leash/sdk";
import {
  AccountPill,
  Button,
  Card,
  Chip,
  Header,
  Icon,
  NoticeBanner,
  Txt,
} from "../components/ui";
import { DEMO, DEMO_DEPOSIT, DEMO_POLICY } from "../lib/config";
import { requestTestFunds } from "../lib/demoApi";
import { colors, fonts } from "../lib/theme";
import { useAction } from "../lib/useAction";
import type { Leash } from "../lib/useLeash";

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
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.screen}>
        <Header right={<AccountPill address={shortKey(owner)} />} />

        <View style={{ gap: 8, marginTop: 12 }}>
          <Txt variant="headline">Set up your vault.</Txt>
          <Txt variant="body">
            Two steps, about a minute. Then let the demo agent loose on it and
            watch the Solana program enforce your rules.
          </Txt>
        </View>

        <Card>
          <Step n={1} done={funded} title="Test funds">
            Devnet SOL for fees and 100 test USDC. No real money.
          </Step>
          <Button
            label={funded ? "Sent" : "Get test funds"}
            variant={funded ? "secondary" : "primary"}
            icon={funded ? "check" : "download"}
            style={{ marginTop: 14 }}
            busy={busy === "Get test funds"}
            disabled={busy !== null}
            onPress={getFunds}
          />
        </Card>

        <Card>
          <Step n={2} title="Create your vault">
            One approval in your wallet sets up all of this:
          </Step>
          <View style={styles.chips}>
            <Chip label="Deposit" value={formatUsdc(DEMO_DEPOSIT)} />
            <Chip label="Max per payment" value={formatUsdc(DEMO_POLICY.perTxCap)} />
            <Chip label="Per day" value={formatUsdc(DEMO_POLICY.dailyCap)} />
            <Chip
              label="Approval above"
              value={formatUsdc(DEMO_POLICY.approvalThreshold)}
            />
          </View>
          <Button
            label="Create vault"
            icon="lock"
            variant={funded ? "primary" : "secondary"}
            style={{ marginTop: 14 }}
            busy={busy === "Create vault"}
            disabled={busy !== null}
            onPress={createVault}
          />
        </Card>

        <Button
          label="Disconnect"
          variant="ghost"
          size="sm"
          icon="log-out"
          style={{ alignSelf: "center" }}
          onPress={leash.disconnect}
        />
      </ScrollView>

      <View style={styles.noticeLayer} pointerEvents="none">
        <NoticeBanner notice={notice} />
      </View>
    </View>
  );
}

/** A numbered step heading; the number turns into a check once it is done. */
function Step({
  n,
  title,
  done,
  children,
}: {
  n: number;
  title: string;
  done?: boolean;
  children: string;
}) {
  return (
    <View style={styles.step}>
      <View
        style={[
          styles.stepNumber,
          done && { backgroundColor: colors.goodSoft, borderColor: colors.goodSoft },
        ]}
      >
        {done ? (
          <Icon name="check" size={14} color={colors.good} />
        ) : (
          <Text style={styles.stepNumberText}>{n}</Text>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="title">{title}</Txt>
        <Txt variant="caption">{children}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
    gap: 12,
    backgroundColor: colors.paper,
  },
  step: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberText: { fontFamily: fonts.monoMedium, fontSize: 13, color: colors.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  noticeLayer: { position: "absolute", top: 8, left: 16, right: 16 },
});
