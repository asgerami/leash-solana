// Public configuration, from NEXT_PUBLIC_* environment variables (see .env.example).

import { clusterApiUrl, PublicKey } from "@solana/web3.js";
import { DEVNET_USDC_MINT } from "@leash/sdk";

export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL || clusterApiUrl("devnet");

export const IS_LOCALNET = /localhost|127\.0\.0\.1/.test(RPC_URL);

export const CLUSTER_LABEL = IS_LOCALNET ? "Localnet" : "Devnet";

/** Default token for new vaults. */
export const DEFAULT_MINT = process.env.NEXT_PUBLIC_USDC_MINT
  ? new PublicKey(process.env.NEXT_PUBLIC_USDC_MINT)
  : DEVNET_USDC_MINT;

/** Solana Explorer link for a transaction or an address. */
export function explorerUrl(kind: "tx" | "address", value: string): string {
  const cluster = IS_LOCALNET
    ? `cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`
    : "cluster=devnet";
  return `https://explorer.solana.com/${kind}/${value}?${cluster}`;
}

/** "AbCd…WxYz" */
export function shortKey(key: PublicKey | string): string {
  const s = key.toString();
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
}
