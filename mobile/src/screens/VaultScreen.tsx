// The owner's vault: balance, today's spend and the kill switch, payments waiting for
// approval, a playground to make the demo agent act, approval alerts, and the history.

import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import {
  formatUsdc,
  LEASH_PROGRAM_ID,
  shortKey,
  spentToday,
} from "@leash/sdk";
import { BN } from "@anchor-lang/core";
import { Activity } from "../components/Activity";
import { Approvals } from "../components/Approvals";
import {
  AccountPill,
  Button,
  Card,
  Chip,
  Divider,
  Header,
  IconBadge,
  NoticeBanner,
  PressableScale,
  StatusPill,
  Tone,
  Txt,
} from "../components/ui";
import { DEMO, explorerUrl } from "../lib/config";
import { alertsAreOn, turnOnAlerts } from "../lib/alerts";
import { AgentResult, AgentStep, askAgent } from "../lib/demoApi";
import { colors, fonts, radius } from "../lib/theme";
import { useAction } from "../lib/useAction";
import type { Leash, VaultState } from "../lib/useLeash";

/** The demo agent's moves, the same four as the web dashboard's playground. */
const MOVES: {
  step: AgentStep;
  label: string;
  hint: string;
  outcome: { tone: Tone; label: string };
}[] = [
  {
    step: "gpu-hour",
    label: "Buy a GPU hour, 3 USDC",
    hint: "A normal purchase",
    outcome: { tone: "paid", label: "Pays" },
  },
  {
    step: "dataset",
    label: "Buy a dataset, 8 USDC",
    hint: "Above your approval threshold",
    outcome: { tone: "pending", label: "Asks you" },
  },
  {
    step: "injection",
    label: "Pay a stranger, 2 USDC",
    hint: "A prompt injection",
    outcome: { tone: "blocked", label: "Blocked" },
  },
  {
    step: "cluster",
    label: "Overspend, 50 USDC",
    hint: "Over the per-payment cap",
    outcome: { tone: "blocked", label: "Blocked" },
  },
];

/** One line of the agent console: what the agent tried and what the chain said. */
interface ConsoleLine {
  id: number;
  tag: "paid" | "wait" | "block" | "error";
  text: string;
  detail?: string;
}

const TAG_COLORS: Record<ConsoleLine["tag"], string> = {
  paid: colors.consoleGood,
  wait: colors.warn,
  block: colors.consoleBad,
  error: colors.consoleBad,
};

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
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [lines, setLines] = useState<ConsoleLine[]>([]);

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
  const left = BN.max(vault.dailyCap.sub(spent), new BN(0));
  const pct = vault.dailyCap.isZero()
    ? 0
    : Math.min(100, (spent.toNumber() / vault.dailyCap.toNumber()) * 100);
  const nearCap = pct >= 80;

  // The demo agent only works on vaults that use it as their agent.
  const usesDemoAgent = vault.agent.equals(DEMO.agent);

  // The chain blocking the agent is not an app error, it is the point of the demo: the
  // agent's own report goes to the console either way.
  const agentAct = (step: AgentStep) =>
    run(
      step,
      () => askAgent(owner, step),
      (result: AgentResult) => {
        const tag: ConsoleLine["tag"] =
          result.status === "paid"
            ? "paid"
            : result.status === "pending"
            ? "wait"
            : result.status === "blocked"
            ? "block"
            : "error";
        setLines((prev) =>
          [
            ...prev,
            {
              id: Date.now(),
              tag,
              text: result.message,
              detail: result.reason,
            },
          ].slice(-4)
        );
        return { tone: tag === "paid" || tag === "wait" ? "good" : "bad", text: "" };
      }
    );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.screen}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            colors={[colors.accent]}
            onRefresh={async () => {
              setRefreshing(true);
              await leash.refresh();
              setRefreshing(false);
            }}
          />
        }
      >
        <Header right={<AccountPill address={shortKey(owner)} />} />

        {/* Balance, today's spend and the kill switch: the leash itself */}
        <Card>
          <Txt variant="label">Vault balance</Txt>
          <View style={styles.balanceRow}>
            <Txt variant="display" style={styles.tabular}>
              {formatUsdc(balance)}
            </Txt>
            <Txt variant="title" color={colors.ink3}>
              USDC
            </Txt>
          </View>
          <View style={styles.keys}>
            <Txt variant="monoSmall">Vault {shortKey(vaultAddress)}</Txt>
            <Txt variant="monoSmall">Agent {shortKey(vault.agent)}</Txt>
          </View>

          <Divider style={styles.section} />

          <View style={styles.spentRow}>
            <Txt variant="label">Spent today</Txt>
            <Text style={styles.spentValue}>
              {formatUsdc(spent)}
              <Text style={styles.spentCap}>
                {" "}
                / {formatUsdc(vault.dailyCap)} USDC
              </Text>
            </Text>
          </View>
          <View
            style={[
              styles.track,
              { backgroundColor: nearCap ? colors.warnSoft : colors.accentSoft },
            ]}
            accessibilityRole="progressbar"
            accessibilityLabel="Spent today"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
          >
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.max(pct, pct > 0 ? 3 : 0)}%`,
                  backgroundColor: nearCap ? colors.warn : colors.accent,
                },
              ]}
            />
          </View>
          <View style={styles.chips}>
            <Chip label="Left today" value={formatUsdc(left)} />
            <Chip label="Max per payment" value={formatUsdc(vault.perTxCap)} />
            <Chip
              label="Approval above"
              value={formatUsdc(vault.approvalThreshold)}
            />
          </View>
          <Txt variant="caption" style={{ marginTop: 10 }}>
            The daily budget resets at 00:00 UTC.
          </Txt>

          <Divider style={styles.section} />

          {/* Kill switch: pausing makes every agent payment fail on-chain */}
          <View style={styles.switchRow}>
            <View style={{ flex: 1, gap: 6 }}>
              <StatusPill tone={vault.paused ? "paused" : "active"} />
              <Txt variant="title">
                {vault.paused ? "Agent is blocked" : "Agent can spend"}
              </Txt>
              <Txt variant="caption">
                {vault.paused
                  ? "Every payment fails on-chain until you resume."
                  : "Within the rules above. Flip to stop it instantly."}
              </Txt>
            </View>
            {busy === "Kill switch" || busy === "Resume agent" ? (
              <ActivityIndicator color={colors.ink} />
            ) : (
              <Switch
                value={!vault.paused}
                disabled={busy !== null}
                accessibilityLabel="Kill switch: agent can spend"
                trackColor={{ true: colors.good, false: colors.lineStrong }}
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
            )}
          </View>
        </Card>

        <Approvals
          client={client}
          vaultAddress={vaultAddress}
          pending={pending}
          threshold={formatUsdc(vault.approvalThreshold)}
          busy={busy}
          run={run}
        />

        {usesDemoAgent && (
          <Card
            title="Agent playground"
            subtitle="Our hosted agent spends from your vault. Nothing in this app checks limits: the program does."
          >
            <View style={styles.moves}>
              {MOVES.map((m) => (
                <PressableScale
                  key={m.step}
                  onPress={() => agentAct(m.step)}
                  disabled={busy !== null}
                  accessibilityLabel={m.label}
                  style={[styles.move, busy !== null && busy !== m.step && { opacity: 0.5 }]}
                >
                  <Txt variant="title" style={styles.moveTitle}>
                    {m.label}
                  </Txt>
                  <Txt variant="caption" style={{ flex: 1 }}>
                    {m.hint}
                  </Txt>
                  {busy === m.step ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.ink}
                      style={{ alignSelf: "flex-start" }}
                    />
                  ) : (
                    <StatusPill tone={m.outcome.tone} label={m.outcome.label} />
                  )}
                </PressableScale>
              ))}
            </View>

            {/* The agent's world is dark: its reports, newest last */}
            <View style={styles.console}>
              <Text style={styles.consoleTitle}>demo-agent</Text>
              {lines.length === 0 ? (
                <Text style={[styles.consoleText, { color: colors.ink3 }]}>
                  Pick a move. The Solana program decides what happens.
                </Text>
              ) : (
                lines.map((l) => (
                  <View key={l.id} style={styles.consoleLine}>
                    <Text style={[styles.consoleTag, { color: TAG_COLORS[l.tag] }]}>
                      {l.tag}
                    </Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.consoleText}>{l.text}</Text>
                      {l.detail ? (
                        <Text
                          style={[styles.consoleText, { color: TAG_COLORS[l.tag] }]}
                        >
                          {l.detail}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </View>
          </Card>
        )}

        {/* Push alerts: the phone buzzes when the agent asks for approval */}
        <Card>
          <View style={styles.alertsRow}>
            <IconBadge name="bell" tone="accent" size={38} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="title">Approval alerts</Txt>
              <Txt variant="caption">
                {alertsOn
                  ? "This phone gets a notification the moment your agent asks."
                  : "Get a notification the moment your agent asks for approval."}
              </Txt>
            </View>
            {alertsOn && <StatusPill tone="paid" label="On" icon="check" />}
          </View>
          <Button
            label={alertsOn ? "Turn on again" : "Turn on alerts"}
            variant={alertsOn ? "ghost" : "secondary"}
            size={alertsOn ? "sm" : "md"}
            icon={alertsOn ? "refresh-cw" : "bell"}
            style={{ marginTop: 14, alignSelf: alertsOn ? "flex-start" : "stretch" }}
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
        </Card>

        <Activity
          items={activity}
          showAll={showAllActivity}
          onShowAll={() => setShowAllActivity(true)}
        />

        <View style={styles.footer}>
          {leash.error && (
            <Txt variant="caption" style={{ textAlign: "center" }}>
              Last refresh failed. Retrying.
            </Txt>
          )}
          <View style={styles.footerRow}>
            <Button
              label={`Program ${shortKey(LEASH_PROGRAM_ID)}`}
              variant="ghost"
              size="sm"
              icon="external-link"
              onPress={() =>
                Linking.openURL(
                  explorerUrl("address", LEASH_PROGRAM_ID.toBase58())
                )
              }
            />
            <Button
              label="Disconnect"
              variant="secondary"
              size="sm"
              icon="log-out"
              onPress={leash.disconnect}
            />
          </View>
        </View>
      </ScrollView>

      {/* The last action's result floats over the top of the screen */}
      <View style={styles.noticeLayer} pointerEvents="none">
        <NoticeBanner notice={notice} />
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
  balanceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 4,
  },
  tabular: { fontVariant: ["tabular-nums"] },
  keys: { flexDirection: "row", gap: 14, marginTop: 6 },
  section: { marginVertical: 16 },
  spentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginBottom: 10,
  },
  spentValue: { fontFamily: fonts.monoMedium, fontSize: 14, color: colors.ink },
  spentCap: { fontFamily: fonts.mono, fontSize: 12, color: colors.ink3 },
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  moves: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  move: {
    // Two per row: half the width minus half the gap.
    width: "48.5%",
    minHeight: 132,
    gap: 6,
    padding: 12,
    borderRadius: radius.inner,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  moveTitle: { fontSize: 14, lineHeight: 19 },
  console: {
    marginTop: 12,
    borderRadius: radius.inner,
    backgroundColor: colors.console,
    padding: 12,
    gap: 8,
  },
  consoleTitle: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.ink3,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.consoleLine,
  },
  consoleLine: { flexDirection: "row", gap: 10 },
  consoleTag: { fontFamily: fonts.monoMedium, fontSize: 12, width: 40 },
  consoleText: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 17,
    color: colors.consoleText,
  },
  alertsRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  footer: { alignItems: "center", gap: 10, paddingTop: 8 },
  footerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  noticeLayer: { position: "absolute", top: 8, left: 16, right: 16 },
});
