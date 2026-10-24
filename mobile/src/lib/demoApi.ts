// Calls the hosted demo on the web dashboard's server: the faucet (test SOL and USDC) and
// the demo agent (which spends from your vault, so you can see the chain enforce the rules).

import { PublicKey } from "@solana/web3.js";
import { WEB_URL } from "./config";

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${WEB_URL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json as T;
}

/** Sends test SOL (for fees) and test USDC to the owner's wallet. */
export function requestTestFunds(wallet: PublicKey) {
  return post<{ sol: number; usdc: string }>("/api/faucet", {
    wallet: wallet.toBase58(),
  });
}

export type AgentStep = "gpu-hour" | "dataset" | "injection" | "cluster";

export interface AgentResult {
  status: "paid" | "pending" | "blocked" | "error";
  message: string;
  reason?: string;
}

/** Asks the hosted demo agent to make one purchase from this owner's vault. */
export function askAgent(owner: PublicKey, step: AgentStep) {
  return post<AgentResult>("/api/agent", { owner: owner.toBase58(), step });
}
