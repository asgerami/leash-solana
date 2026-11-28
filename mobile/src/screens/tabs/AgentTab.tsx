// Agent: who the agent is, the kill switch, the rules the program holds it to, and a
// playground that makes the hosted demo agent act, with its console.

import { ActivityIndicator, Linking, StyleSheet, Switch, Text, View } from "react-native";
import { formatUsdc, shortKey } from "@leash/sdk";
import {
  Card,
  Divider,
  IconBadge,
  PageTitle,
  PressableScale,
  StatusPill,
  Tone,
  Txt,
} from "../../components/ui";
import { DEMO, explorerUrl, WEB_URL } from "../../lib/config";
import type { AgentStep } from "../../lib/demoApi";
import { colors, fonts, radius } from "../../lib/theme";
import type { ConsoleLine, Wallet } from "../WalletScreen";

interface Move {
  step: AgentStep;
  action: string;
  amount: string;
  hint: string;
  outcome: { tone: Tone; label: string };
}

// The same four moves as the web dashboard's playground, as two rows of two.
const MOVES: Move[][] = [
  [
    {
      step: "gpu-hour",
      action: "Buy a GPU hour",
      amount: "3 USDC",
      hint: "A normal purchase",
      outcome: { tone: "paid", label: "Pays" },
    },
    {
      step: "dataset",
      action: "Buy a dataset",
      amount: "8 USDC",
      hint: "Above your approval threshold",
      outcome: { tone: "pending", label: "Asks you" },
    },
  ],
  [
    {
      step: "injection",
      action: "Pay a stranger",
      amount: "2 USDC",
      hint: "A prompt injection",
      outcome: { tone: "blocked", label: "Blocked" },
    },
    {
      step: "cluster",
      action: "Overspend",
      amount: "50 USDC",
      hint: "Over the per-payment cap",
      outcome: { tone: "blocked", label: "Blocked" },
    },
  ],
];

const TAG_COLORS: Record<ConsoleLine["tag"], string> = {
  paid: colors.consoleGood,
  wait: colors.warn,
  block: colors.consoleBad,
  error: colors.consoleBad,
};

export function AgentTab({ wallet }: { wallet: Wallet }) {
  const { state, busy, lines } = wallet;
  const { vault } = state;
  const usesDemoAgent = vault.agent.equals(DEMO.agent);
  const switching = busy === "Kill switch" || busy === "Resume agent";

  return (
    <>
      <PageTitle
        title="Agent"
        subtitle="What your agent may do. The Solana program enforces every rule."
      />

      {/* Who the agent is, and the kill switch */}
      <Card>
        <View style={styles.identity}>
          <IconBadge name="cpu" tone="accent" size={48} />
          <View style={{ flex: 1, gap: 3 }}>
            <Txt variant="title">
              {usesDemoAgent ? "Hosted demo agent" : "Your agent"}
            </Txt>
            <PressableScale
              onPress={() =>
                Linking.openURL(explorerUrl("address", vault.agent.toBase58()))
              }
              accessibilityRole="link"
              accessibilityLabel="Agent key in Explorer"
              style={{ alignSelf: "flex-start" }}
            >
              <Txt variant="monoSmall" color={colors.accentInk}>
                {shortKey(vault.agent)}
              </Txt>
            </PressableScale>
          </View>
          <StatusPill tone={vault.paused ? "paused" : "active"} />
        </View>
        <Divider style={{ marginVertical: 16 }} />
        <View style={styles.switchRow}>
          <View style={{ flex: 1, gap: 3 }}>
            <Txt variant="title">
              {vault.paused ? "Agent is blocked" : "Agent can spend"}
            </Txt>
            <Txt variant="caption">
              {vault.paused
                ? "Every payment fails on-chain until you resume."
                : "Flip to stop it instantly. Withdrawing still works."}
            </Txt>
          </View>
          {switching ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Switch
              value={!vault.paused}
              disabled={busy !== null}
              accessibilityLabel="Kill switch: agent can spend"
              trackColor={{ true: colors.good, false: colors.lineStrong }}
              thumbColor="#ffffff"
              onValueChange={(canSpend) => wallet.setPaused(!canSpend)}
            />
          )}
        </View>
      </Card>

      {/* The rules, read from the vault on-chain */}
      <Card title="Rules" subtitle="Checked by the program on every agent payment.">
        <Rule label="Max per payment" value={formatUsdc(vault.perTxCap)} first />
        <Rule label="Max per day" value={formatUsdc(vault.dailyCap)} />
        <Rule label="Ask me above" value={formatUsdc(vault.approvalThreshold)} />
        <PressableScale
          onPress={() => Linking.openURL(WEB_URL)}
          accessibilityRole="link"
          accessibilityLabel="Change rules on the web dashboard"
          style={styles.webLink}
        >
          <Txt variant="caption" color={colors.accentInk}>
            Change rules and merchants on the web dashboard
          </Txt>
        </PressableScale>
      </Card>

      {usesDemoAgent ? (
        <Card
          title="Playground"
          subtitle="Make the hosted agent spend from your vault. This app checks nothing: the program does."
        >
          <View style={{ gap: 10 }}>
            {MOVES.map((row) => (
              <View key={row[0].step} style={styles.movesRow}>
                {row.map((m) => (
                  <PressableScale
                    key={m.step}
                    onPress={() => wallet.agentAct(m.step)}
                    disabled={busy !== null}
                    accessibilityLabel={`${m.action}, ${m.amount}`}
                    style={[
                      styles.move,
                      busy !== null && busy !== m.step && { opacity: 0.5 },
                    ]}
                  >
                    <Text style={styles.moveAmount}>{m.amount}</Text>
                    <Txt variant="title" style={styles.moveTitle}>
                      {m.action}
                    </Txt>
                    <Txt variant="caption" style={styles.moveHint}>
                      {m.hint}
                    </Txt>
                    {busy === m.step ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.text}
                        style={{ alignSelf: "flex-start", height: 24 }}
                      />
                    ) : (
                      <StatusPill tone={m.outcome.tone} label={m.outcome.label} />
                    )}
                  </PressableScale>
                ))}
              </View>
            ))}
          </View>

          {/* The agent's world: its reports, newest last */}
          <View style={styles.console}>
            <Text style={styles.consoleTitle}>demo-agent</Text>
            {lines.length === 0 ? (
              <Text style={[styles.consoleText, { color: colors.text3 }]}>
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
                      <Text style={[styles.consoleText, { color: TAG_COLORS[l.tag] }]}>
                        {l.detail}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </View>
        </Card>
      ) : (
        <Card
          title="Playground"
          subtitle="The playground drives the hosted demo agent. Your vault uses another agent key, so its payments come from your own agent."
        />
      )}
    </>
  );
}

function Rule({
  label,
  value,
  first,
}: {
  label: string;
  value: string;
  first?: boolean;
}) {
  return (
    <View style={[styles.rule, !first && styles.ruleLine]}>
      <Txt variant="body" color={colors.text} style={{ flex: 1, fontSize: 14 }}>
        {label}
      </Txt>
      <Text style={styles.ruleValue}>
        {value} <Text style={styles.ruleUnit}>USDC</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  rule: { flexDirection: "row", alignItems: "center", paddingVertical: 12 },
  ruleLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  ruleValue: { fontFamily: fonts.monoMedium, fontSize: 14, color: colors.text },
  ruleUnit: { fontFamily: fonts.mono, fontSize: 11.5, color: colors.text3 },
  webLink: { paddingTop: 10, alignSelf: "flex-start" },
  movesRow: { flexDirection: "row", gap: 10 },
  move: {
    flex: 1,
    gap: 4,
    padding: 12,
    borderRadius: radius.inner,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  moveAmount: { fontFamily: fonts.monoMedium, fontSize: 12, color: colors.text3 },
  moveTitle: { fontSize: 15, lineHeight: 20 },
  moveHint: { flex: 1, marginBottom: 8 },
  console: {
    marginTop: 12,
    borderRadius: radius.inner,
    backgroundColor: colors.console,
    borderWidth: 1,
    borderColor: colors.consoleLine,
    padding: 12,
    gap: 8,
  },
  consoleTitle: {
    fontFamily: fonts.mono,
    fontSize: 11,
    color: colors.text3,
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
});
