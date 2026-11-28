// The app root: wallet connection, then one of three screens depending on the owner's state.

import { ActivityIndicator, Image, StyleSheet, View } from "react-native";
import { Txt } from "./components/ui";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { MobileWalletProvider } from "@wallet-ui/react-native-web3js";
import { APP_IDENTITY, CHAIN, RPC_URL } from "./lib/config";
import { colors } from "./lib/theme";
import { useLeash } from "./lib/useLeash";
import { ConnectScreen } from "./screens/ConnectScreen";
import { SetupScreen } from "./screens/SetupScreen";
import { VaultScreen } from "./screens/VaultScreen";

export default function App() {
  return (
    <SafeAreaProvider>
      {/* Mobile Wallet Adapter: talks to the wallet app on the phone (Seed Vault, Phantom, ...). */}
      <MobileWalletProvider
        chain={CHAIN}
        endpoint={RPC_URL}
        identity={APP_IDENTITY}
      >
        <SafeAreaView style={styles.root} edges={["top", "bottom"]}>
          <StatusBar style="dark" />
          <Home />
        </SafeAreaView>
      </MobileWalletProvider>
    </SafeAreaProvider>
  );
}

function Home() {
  const leash = useLeash();
  if (!leash.owner) return <ConnectScreen leash={leash} />;
  if (leash.state === undefined) {
    return (
      <View style={styles.center}>
        <Image
          source={require("../assets/icon.png")}
          style={styles.mark}
          accessibilityIgnoresInvertColors
        />
        <ActivityIndicator color={colors.ink3} />
        <Txt variant="caption">Reading your vault from the chain</Txt>
      </View>
    );
  }
  if (leash.state === null) return <SetupScreen leash={leash} />;
  return <VaultScreen leash={leash} state={leash.state} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  mark: { width: 44, height: 44, borderRadius: 12, marginBottom: 6 },
});
