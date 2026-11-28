// Settings: approval alerts, where the vault lives on-chain, the network, and disconnecting.

import { Linking, StyleSheet, View } from "react-native";
import { LEASH_PROGRAM_ID, shortKey } from "@leash/sdk";
import {
  ListRow,
  PageTitle,
  StatusPill,
  Txt,
} from "../../components/ui";
import { explorerUrl, RPC_URL, WEB_URL } from "../../lib/config";
import { colors, radius } from "../../lib/theme";
import type { Wallet } from "../WalletScreen";

export function SettingsTab({ wallet }: { wallet: Wallet }) {
  const { leash, state } = wallet;
  const { vaultAddress, owner } = leash;
  if (!vaultAddress || !owner) return null;
  const open = (kind: "address", key: string) =>
    Linking.openURL(explorerUrl(kind, key));
  const rpc = /helius/i.test(RPC_URL) ? "Helius" : "Solana public RPC";

  return (
    <>
      <PageTitle title="Settings" />

      <Txt variant="label" style={styles.group}>
        Notifications
      </Txt>
      <View style={styles.panel}>
        <ListRow
          first
          icon="bell"
          label="Approval alerts"
          value={
            wallet.alertsOn ? (
              <StatusPill tone="paid" label="On" icon="check" />
            ) : (
              <StatusPill tone="info" label="Off" icon="bell-off" />
            )
          }
          onPress={wallet.turnOnAlerts}
        />
      </View>
      <Txt variant="caption" style={styles.note}>
        Your phone buzzes the moment your agent asks for approval. Tap to turn
        alerts on, or to refresh them on this phone.
      </Txt>

      <Txt variant="label" style={styles.group}>
        On-chain
      </Txt>
      <View style={styles.panel}>
        <ListRow
          first
          icon="box"
          label="Vault"
          value={shortKey(vaultAddress)}
          onPress={() => open("address", vaultAddress.toBase58())}
        />
        <ListRow
          icon="cpu"
          label="Agent key"
          value={shortKey(state.vault.agent)}
          onPress={() => open("address", state.vault.agent.toBase58())}
        />
        <ListRow
          icon="shield"
          label="Leash program"
          value={shortKey(LEASH_PROGRAM_ID)}
          onPress={() => open("address", LEASH_PROGRAM_ID.toBase58())}
        />
        <ListRow
          icon="key"
          label="Owner wallet"
          value={shortKey(owner)}
          onPress={() => open("address", owner.toBase58())}
        />
      </View>

      <Txt variant="label" style={styles.group}>
        Network
      </Txt>
      <View style={styles.panel}>
        <ListRow first icon="globe" label="Cluster" value="Devnet" />
        <ListRow icon="wifi" label="RPC" value={rpc} />
        <ListRow
          icon="external-link"
          label="Web dashboard"
          onPress={() => Linking.openURL(WEB_URL)}
        />
      </View>

      <View style={[styles.panel, { marginTop: 12 }]}>
        <ListRow
          first
          danger
          icon="log-out"
          label="Disconnect"
          onPress={leash.disconnect}
        />
      </View>

      <Txt variant="caption" style={{ textAlign: "center", marginTop: 8 }}>
        Leash is open source (MIT). Devnet only: no real money.
      </Txt>
    </>
  );
}

const styles = StyleSheet.create({
  group: { paddingHorizontal: 4, marginTop: 8 },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
  },
  note: { paddingHorizontal: 4 },
});
