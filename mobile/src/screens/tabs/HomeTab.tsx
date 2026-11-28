// Home: the balance and today's budget, quick actions, the agent at a glance, payments
// waiting for approval, and the last few transactions.

import { Linking, StyleSheet, Text, View } from "react-native";
import { BN } from "@anchor-lang/core";
import { formatUsdc, shortKey, spentToday } from "@leash/sdk";
import { ActivityList, feedRows } from "../../components/Activity";
import { Approvals } from "../../components/Approvals";
import {
  AccountPill,
  Divider,
  Header,
  IconBadge,
  PressableScale,
  RoundAction,
  SectionHeader,
  StatusPill,
  Txt,
} from "../../components/ui";
import { DEMO, explorerUrl } from "../../lib/config";
import { colors, fonts, radius } from "../../lib/theme";
import type { Wallet } from "../WalletScreen";

// How many transactions Home shows; "See all" opens the Activity tab.
const RECENT = 5;

export function HomeTab({ wallet }: { wallet: Wallet }) {
  const { leash, state, busy, run, goTo } = wallet;
  const { client, vaultAddress, owner } = leash;
  if (!client || !vaultAddress || !owner) return null;

  const { vault, balance, pending, activity } = state;
  const spent = spentToday(vault);
  const left = BN.max(vault.dailyCap.sub(spent), new BN(0));
  const pct = vault.dailyCap.isZero()
    ? 0
    : Math.min(100, (spent.toNumber() / vault.dailyCap.toNumber()) * 100);
  const nearCap = pct >= 80;
  const usesDemoAgent = vault.agent.equals(DEMO.agent);
  const recent = feedRows(activity).slice(0, RECENT);

  return (
    <>
      <Header right={<AccountPill address={shortKey(owner)} />} />

      {/* The balance, like any wallet: big, centered, with today's budget under it */}
      <View style={styles.hero}>
        <Txt variant="label">Vault balance</Txt>
        <View style={styles.balanceRow}>
          <Txt variant="hero" style={styles.tabular}>
            {formatUsdc(balance)}
          </Txt>
          <Txt variant="title" color={colors.text3}>
            USDC
          </Txt>
        </View>
        <View style={styles.budget}>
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
          <Text style={styles.budgetText}>
            <Text style={styles.budgetStrong}>{formatUsdc(spent)}</Text> of{" "}
            {formatUsdc(vault.dailyCap)} USDC spent today
          </Text>
        </View>
      </View>

      {/* Quick actions */}
      <View style={styles.actions}>
        <RoundAction
          icon={vault.paused ? "play" : "pause"}
          label={vault.paused ? "Resume" : "Pause agent"}
          tone={vault.paused ? "accent" : "bad"}
          busy={busy === "Kill switch" || busy === "Resume agent"}
          disabled={busy !== null}
          onPress={() => wallet.setPaused(!vault.paused)}
        />
        <RoundAction
          icon="zap"
          label="Run agent"
          onPress={() => goTo("agent")}
          disabled={!usesDemoAgent}
        />
        <RoundAction
          icon={wallet.alertsOn ? "bell" : "bell-off"}
          label={wallet.alertsOn ? "Alerts on" : "Alerts"}
          busy={busy === "Alerts"}
          disabled={busy !== null}
          onPress={wallet.turnOnAlerts}
        />
        <RoundAction
          icon="external-link"
          label="Explorer"
          onPress={() =>
            Linking.openURL(explorerUrl("address", vaultAddress.toBase58()))
          }
        />
      </View>

      {/* The agent at a glance; tap for the Agent tab */}
      <PressableScale
        onPress={() => goTo("agent")}
        accessibilityLabel="Your agent"
        style={styles.agent}
      >
        <View style={styles.agentTop}>
          <IconBadge name="cpu" tone="accent" size={42} />
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="title">
              {usesDemoAgent ? "Hosted demo agent" : "Your agent"}
            </Txt>
            <Txt variant="monoSmall">{shortKey(vault.agent)}</Txt>
          </View>
          <StatusPill tone={vault.paused ? "paused" : "active"} />
        </View>
        <Divider />
        <View style={styles.stats}>
          <Stat label="Left today" value={formatUsdc(left)} />
          <Stat label="Max per payment" value={formatUsdc(vault.perTxCap)} />
          <Stat label="Asks above" value={formatUsdc(vault.approvalThreshold)} />
        </View>
      </PressableScale>

      {pending.length > 0 && (
        <>
          <SectionHeader
            title="Needs your approval"
            right={<StatusPill tone="pending" label={`${pending.length} waiting`} />}
          />
          <Approvals
            client={client}
            vaultAddress={vaultAddress}
            pending={pending}
            busy={busy}
            run={run}
          />
        </>
      )}

      <SectionHeader
        title="Recent activity"
        action="See all"
        onAction={() => goTo("activity")}
      />
      {recent.length > 0 ? (
        <ActivityList rows={recent} />
      ) : (
        <View style={styles.empty}>
          <Txt variant="label">
            Nothing yet. Try the agent: its payments show up here.
          </Txt>
        </View>
      )}

      {leash.error && (
        <Txt variant="caption" style={{ textAlign: "center" }}>
          Last refresh failed. Retrying.
        </Txt>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 3 }}>
      <Txt variant="caption" numberOfLines={1}>
        {label}
      </Txt>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", paddingTop: 18, paddingBottom: 6, gap: 4 },
  balanceRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  tabular: { fontVariant: ["tabular-nums"] },
  budget: { alignSelf: "stretch", alignItems: "center", gap: 10, marginTop: 12 },
  track: {
    alignSelf: "stretch",
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    marginHorizontal: 24,
  },
  fill: { height: "100%", borderRadius: 3 },
  budgetText: { fontFamily: fonts.regular, fontSize: 13, color: colors.text3 },
  budgetStrong: { fontFamily: fonts.monoMedium, color: colors.text },
  actions: { flexDirection: "row", paddingVertical: 14 },
  agent: {
    backgroundColor: colors.surface,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 14,
  },
  agentTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  stats: { flexDirection: "row", gap: 10 },
  statValue: { fontFamily: fonts.monoMedium, fontSize: 15, color: colors.text },
  empty: {
    borderRadius: radius.panel,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.lineStrong,
    padding: 20,
    alignItems: "center",
  },
});
