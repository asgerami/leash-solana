"use client";

// Solana wallet plumbing. Wallets that support the Wallet Standard (Phantom, Solflare,
// Backpack, ...) are detected automatically. On localnet only, a throwaway "burner" wallet is
// added too, so the dashboard can be tried and tested without a browser extension.
// On Android, Mobile Wallet Adapter lets the owner connect the wallet app on the phone
// (Seed Vault on a Seeker, Phantom, Solflare): Chrome hands the signing over to that app.

import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { UnsafeBurnerWalletAdapter } from "@solana/wallet-adapter-unsafe-burner";
import "@solana/wallet-adapter-react-ui/styles.css";
import {
  createDefaultAuthorizationCache,
  createDefaultChainSelector,
  createDefaultWalletNotFoundHandler,
  registerMwa,
} from "@solana-mobile/wallet-standard-mobile";
import { useMemo } from "react";
import { IS_LOCALNET, RPC_URL } from "@/lib/config";

// Register Mobile Wallet Adapter once, in the browser only (it needs `window`).
if (typeof window !== "undefined") {
  registerMwa({
    appIdentity: {
      name: "Leash",
      uri: window.location.origin,
      icon: "icons/icon-192.png", // relative to `uri`
    },
    authorizationCache: createDefaultAuthorizationCache(),
    chains: [IS_LOCALNET ? "solana:localnet" : "solana:devnet"],
    chainSelector: createDefaultChainSelector(),
    onWalletNotFound: createDefaultWalletNotFoundHandler(),
  });
}

export function Providers({ children }: { children: React.ReactNode }) {
  const wallets = useMemo(
    () => (IS_LOCALNET ? [new UnsafeBurnerWalletAdapter()] : []),
    []
  );
  return (
    <ConnectionProvider endpoint={RPC_URL} config={{ commitment: "confirmed" }}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
