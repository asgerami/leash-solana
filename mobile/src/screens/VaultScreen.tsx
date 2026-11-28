// The owner's vault: balance and today's spend, payments waiting for approval, the kill
// switch, a way to make the demo agent act, and the history.

import { useEffect, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { formatUsdc, shortKey, spentToday } from "@leash/sdk";
import { Activity } from "../components/Activity";
import { Approvals } from "../components/Approvals";
import { Button, Card, NoticeBanner, StatusPill } from "../components/ui";
import { DEMO } from "../lib/config";
import { alertsAreOn, turnOnAlerts } from "../lib/alerts";
import { AgentStep, askAgent } from "../lib/demoApi";
import { colors } from "../lib/theme";
import { useAction } from "../lib/useAction";
import type { Leash, VaultState } from "../lib/useLeash";

export function VaultScreen({
  leash,
  state,
}: {
  leash: Leash;
  state: VaultState;
}) {
  const { client, vaultAddress, owner } = leash;
  const { busy, notice, run } = useAction(leash.refresh);
  const [refreshing, setRefreshing] = useState(false);

  // Whether this phone already signed up for alerts (the phone remembers it).
  const [alertsOn, setAlertsOn] = useState(false);
  const ownerKey = owner?.toBase58();
  useEffect(() => {
    if (!owner) return;
    let current = true;
    alertsAreOn(owner).then((on) => current && setAlertsOn(on));
    return () => {
      current = false;
    };
    // ownerKey, not owner: the same wallet can come back as a new PublicKey object.
  }, [ownerKey]);

  if (!client || !vaultAddress || !owner) return null;

  const { vault, balance, pending, activity } = state;
  const spent = spentToday(vault);
  const pct = vault.dailyCap.isZero()
    ? 0
    : Math.min(100, (spent.toNumber() / vault.dailyCap.toNumber()) * 100);

  // The demo agent only works on vaults that use it as their agent.
  const usesDemoAgent = vault.agent.equals(DEMO.agent);
  // The chain blocking the agent is not an app error, it is the point of the demo: show the
  // agent's own report either way.
  const agentAct = (step: AgentStep, label: string) =>
    run(
      label,
      () => askAgent(owner, step),
      (result) => ({
        tone: result.status === "blocked" ? "bad" : "good",
        text: result.reason
          ? `${result.message}. ${result.reason}`
          : result.message,
      })
    );

  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await leash.refresh();
            setRefreshing(false);
          }}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.brand}>Leash</Text>
        <Text style={styles.small}>{shortKey(owner)}</Text>
      </View>

      <NoticeBanner notice={notice} />

      {/* Balance and today's spend: the leash itself */}
      <Card>
        <Text style={styles.label}>Vault balance</Text>
        <View style={styles.balanceRow}>
          <Text style={styles.balance}>{formatUsdc(balance)}</Text>
          <Text style={styles.unit}>USDC</Text>
        </View>
        <View style={styles.spentRow}>
          <Text style={styles.label}>Spent today</Text>
          <Text style={styles.small}>
            {formatUsdc(spent)} / {formatUsdc(vault.dailyCap)} USDC
          </Text>
        </View>
        <View
          style={[
            styles.track,
            {
              backgroundColor: pct >= 80 ? colors.warnSoft : colors.accentSoft,
            },
          ]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
        >
          <View
            style={[
              styles.fill,
              {
                width: `${Math.max(pct, pct > 0 ? 2 : 0)}%`,
                backgroundColor: pct >= 80 ? colors.warn : colors.accent,
              },
            ]}
          />
        </View>
        <Text style={[styles.small, { marginTop: 10 }]}>
          Max {formatUsdc(vault.perTxCap)} per payment. Approval above{" "}
          {formatUsdc(vault.approvalThreshold)}. Resets 00:00 UTC.
        </Text>
      </Card>

      <Approvals
        client={client}
        vaultAddress={vaultAddress}
        pending={pending}
        threshold={formatUsdc(vault.approvalThreshold)}
        busy={busy}
        run={run}
      />

      {/* Push alerts: the phone buzzes when the agent asks for approval. */}
      <Card
        title="Approval alerts"
        subtitle={
          alertsOn
            ? "This phone gets a notification the moment your agent asks for approval."
            : "Get a notification on this phone the moment your agent asks for approval."
        }
      >
        <View style={{ gap: 10 }}>
          {alertsOn && <StatusPill tone="active" label="Alerts on" />}
          <Button
            label={alertsOn ? "Turn on again" : "Turn on alerts"}
            variant="secondary"
            busy={busy === "Alerts"}
            disabled={busy !== null}
            onPress={() =>
              run(
                "Alerts",
                async () => {
                  await turnOnAlerts(owner, leash.signMessage);
                  setAlertsOn(true);
                },
                "Alerts on: this phone will tell you when your agent asks"
              )
            }
          />
        </View>
      </Card>

      {/* Kill switch: pausing makes every agent payment fail on-chain */}
      <Card>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, gap: 6 }}>
            <StatusPill tone={vault.paused ? "paused" : "active"} />
            <Text style={styles.switchTitle}>
              {vault.paused ? "Agent is blocked" : "Agent can spend"}
            </Text>
            <Text style={styles.small}>
              {vault.paused
                ? "Every payment fails on-chain until you resume."
                : "Within the rules above. Flip to stop it instantly."}
            </Text>
          </View>
          <Switch
            value={!vault.paused}
            disabled={busy !== null}
            accessibilityLabel="Kill switch: agent can spend"
            trackColor={{ true: colors.good, false: colors.bad }}
            thumbColor="#ffffff"
            onValueChange={(canSpend) =>
              canSpend
                ? run(
                    "Resume agent",
                    () => client.unpause(vaultAddress),
                    "Agent resumed"
                  )
                : run(
                    "Kill switch",
                    () => client.pause(vaultAddress),
                    "Agent paused: every payment will fail"
                  )
            }
          />
        </View>
      </Card>

      {usesDemoAgent && (
        <Card
          title="Try the demo agent"
          subtitle="Our hosted agent spends from your vault. Nothing in this app checks limits: the program does."
        >
          <View style={{ gap: 10 }}>
            <Button
              label="Buy a dataset, 8 USDC"
              variant="secondary"
              busy={busy === "Dataset"}
              disabled={busy !== null}
              onPress={() => agentAct("dataset", "Dataset")}
            />
            <Button
              label="Pay a stranger, 2 USDC"
              variant="secondary"
              busy={busy === "Stranger"}
              disabled={busy !== null}
              onPress={() => agentAct("injection", "Stranger")}
            />
            <Button
              label="Overspend, 50 USDC"
              variant="secondary"
              busy={busy === "Overspend"}
              disabled={busy !== null}
              onPress={() => agentAct("cluster", "Overspend")}
            />
          </View>
        </Card>
      )}

      <Activity items={activity} />

      <View style={{ alignItems: "center", gap: 8, paddingBottom: 24 }}>
        {leash.error && (
          <Text style={styles.small}>Last refresh failed; retrying.</Text>
        )}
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
    padding: 16,
    paddingTop: 20,
    gap: 14,
    backgroundColor: colors.paper,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  brand: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.4,
    color: colors.ink,
  },
  label: { fontSize: 13, color: colors.ink3 },
  small: { fontSize: 12, color: colors.ink3, lineHeight: 17 },
  balanceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 4,
  },
  balance: {
    fontSize: 46,
    fontWeight: "800",
    letterSpacing: -1.5,
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  unit: { fontSize: 15, fontWeight: "600", color: colors.ink3 },
  spentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
    marginBottom: 8,
  },
  track: { height: 10, borderRadius: 5, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 5 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  switchTitle: { fontSize: 16, fontWeight: "700", color: colors.ink },
});
