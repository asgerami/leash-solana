// Browser calls to the hosted demo's API routes (src/app/api/*).

import { PublicKey } from "@solana/web3.js";
import type { AgentResult, DemoStep, OrderResult } from "./demo";

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `Request failed (${res.status})`);
  return json as T;
}

/** Tops up the wallet with test SOL and mock USDC (only if it is low). */
export const requestTestFunds = (wallet: PublicKey) =>
  post<{ sol: number; usdc: string }>("/api/faucet", {
    wallet: wallet.toBase58(),
  });

/** The demo agent performs one action against the owner's vault. */
export const runAgentStep = (owner: PublicKey, step: DemoStep) =>
  post<AgentResult>("/api/agent", { owner: owner.toBase58(), step });

/** Was the order that waited for approval approved, rejected, or still pending? */
export const checkOrder = (
  owner: PublicKey,
  orderId: string,
  paymentId: number
) =>
  post<OrderResult>("/api/agent/order", {
    owner: owner.toBase58(),
    orderId,
    paymentId,
  });
