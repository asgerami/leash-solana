// App configuration. Everything here is public.

import { clusterApiUrl, PublicKey } from "@solana/web3.js";
import { parseUsdc } from "@leash/sdk";

/** Solana RPC. Set EXPO_PUBLIC_RPC_URL when building (e.g. a free Helius devnet URL). */
export const RPC_URL =
  process.env.EXPO_PUBLIC_RPC_URL || clusterApiUrl("devnet");

/** The cluster the wallet signs for. Leash runs on devnet only. */
export const CHAIN = "solana:devnet";

/** The hosted dashboard. It is also the app's identity for wallets and hosts the demo agent. */
export const WEB_URL = "https://leash-solana.vercel.app";

/** How the app introduces itself in the wallet's "connect" prompt. */
export const APP_IDENTITY = {
  name: "Leash",
  uri: WEB_URL,
  icon: "icons/icon-192.png", // relative to `uri`
};

/**
 * The hosted demo, same values as the web dashboard (app/src/lib/demo.ts): a shared demo
 * agent, the demo merchant, and the mock USDC the faucet hands out.
 */
export const DEMO = {
  agent: new PublicKey("3feqWMeCcPcHLJEs7y5g8Qb7bVVnbMkzxHMxvfjmNbJh"),
  merchant: new PublicKey("HjmppmW94dZV8iN2hqBaFsZhbubernxN22mPNhMr6Gqx"),
  mint: new PublicKey("CZYYqczC1rNzAf7TWzttnKp8h7D9kZV1Ak1rXX1sbjLn"),
};

/** The demo policy from SPEC.md: 10 per payment, 25 per day, approval above 5. */
export const DEMO_POLICY = {
  perTxCap: parseUsdc("10"),
  dailyCap: parseUsdc("25"),
  approvalThreshold: parseUsdc("5"),
};
export const DEMO_DEPOSIT = parseUsdc("50");

export function explorerUrl(kind: "tx" | "address", value: string): string {
  return `https://explorer.solana.com/${kind}/${value}?cluster=devnet`;
}
