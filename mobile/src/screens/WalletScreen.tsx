// The owner's wallet once the vault exists: four tabs (Home, Agent, Activity, Settings) over
// one shared state. Actions, their result banner, the agent console and the alerts state live
// here so they survive switching tabs. Android's back button returns to Home.

import { useEffect, useRef, useState } from "react";
import {
  BackHandler,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { alertsAreOn, turnOnAlerts } from "../lib/alerts";
import { AgentResult, AgentStep, askAgent } from "../lib/demoApi";
import { colors } from "../lib/theme";
import { useAction } from "../lib/useAction";
import type { Leash, VaultState } from "../lib/useLeash";
import { NoticeBanner, TabBar, TabKey } from "../components/ui";
import { ActivityTab } from "./tabs/ActivityTab";
import { AgentTab } from "./tabs/AgentTab";
import { HomeTab } from "./tabs/HomeTab";
import { SettingsTab } from "./tabs/SettingsTab";

/** One line of the agent console: what the agent tried and what the chain said. */
export interface ConsoleLine {
  id: number;
  tag: "paid" | "wait" | "block" | "error";
  text: string;
  detail?: string;
}

/** Everything a tab needs: the data, and the actions shared across tabs. */
export interface Wallet {
  leash: Leash;
  state: VaultState;
  busy: string | null;
  run: ReturnType<typeof useAction>["run"];
  goTo: (tab: TabKey) => void;
  alertsOn: boolean;
  turnOnAlerts: () => void;
  setPaused: (paused: boolean) => void;
  agentAct: (step: AgentStep) => void;
  lines: ConsoleLine[];
}

export function WalletScreen({
  leash,
  state,
}: {
  leash: Leash;
  state: VaultState;
}) {
  const { client, vaultAddress, owner } = leash;
  const { busy, notice, run } = useAction(leash.refresh);
  const [tab, setTab] = useState<TabKey>("home");
  const [refreshing, setRefreshing] = useState(false);
  const [lines, setLines] = useState<ConsoleLine[]>([]);
  const scroll = useRef<ScrollView>(null);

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

  // Back goes to Home first; from Home it leaves the app as usual.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (tab === "home") return false;
      setTab("home");
      return true;
    });
    return () => sub.remove();
  }, [tab]);

  // A new tab starts at its top.
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [tab]);

  if (!client || !vaultAddress || !owner) return null;

  const wallet: Wallet = {
    leash,
    state,
    busy,
    run,
    goTo: setTab,
    alertsOn,
    lines,
    turnOnAlerts: () =>
      run(
        "Alerts",
        async () => {
          await turnOnAlerts(owner, leash.signMessage);
          setAlertsOn(true);
        },
        "Alerts on: this phone will tell you when your agent asks"
      ),
    setPaused: (paused) =>
      paused
        ? run(
            "Kill switch",
            () => client.pause(vaultAddress),
            "Agent paused: every payment will fail"
          )
        : run("Resume agent", () => client.unpause(vaultAddress), "Agent resumed"),
    // The chain blocking the agent is not an app error, it is the point of the demo: the
    // agent's own report goes to the console either way, and only the haptic plays.
    agentAct: (step) =>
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
              { id: Date.now(), tag, text: result.message, detail: result.reason },
            ].slice(-4)
          );
          return {
            tone: tag === "paid" || tag === "wait" ? "good" : "bad",
            text: "",
          };
        }
      ),
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.screen}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            colors={[colors.accent]}
            progressBackgroundColor={colors.raised}
            onRefresh={async () => {
              setRefreshing(true);
              await leash.refresh();
              setRefreshing(false);
            }}
          />
        }
      >
        {tab === "home" && <HomeTab wallet={wallet} />}
        {tab === "agent" && <AgentTab wallet={wallet} />}
        {tab === "activity" && <ActivityTab wallet={wallet} />}
        {tab === "settings" && <SettingsTab wallet={wallet} />}
      </ScrollView>

      <TabBar
        tab={tab}
        onTab={setTab}
        badges={{ home: state.pending.length }}
      />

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
  },
  noticeLayer: { position: "absolute", top: 8, left: 16, right: 16 },
});
