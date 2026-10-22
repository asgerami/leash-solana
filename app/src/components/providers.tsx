"use client";

// Solana wallet plumbing. Wallets that support the Wallet Standard (Phantom, Solflare,
// Backpack, ...) are detected automatically. On localnet only, a throwaway "burner" wallet is
// added too, so the dashboard can be tried and tested without a browser extension.

import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { UnsafeBurnerWalletAdapter } from "@solana/wallet-adapter-unsafe-burner";
import "@solana/wallet-adapter-react-ui/styles.css";
import { useMemo } from "react";
import { IS_LOCALNET, RPC_URL } from "@/lib/config";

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
