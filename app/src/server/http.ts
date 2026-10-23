// Small helpers shared by the demo API routes.

import "server-only";
import { PublicKey } from "@solana/web3.js";
import { DemoNotConfigured } from "./demo-agent";

/** Parses a base58 address from user input, or returns null. */
export function parseKey(value: unknown): PublicKey | null {
  if (typeof value !== "string") return null;
  try {
    return new PublicKey(value);
  } catch {
    return null;
  }
}

// Best-effort rate limit per key (wallet or IP). Serverless instances don't share memory,
// so this only slows down abuse; the faucet's balance checks are the real limit.
const hits = new Map<string, number[]>();

export function rateLimited(
  key: string,
  max: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > max;
}

/** Turns an exception into a JSON error response. */
export function errorResponse(e: unknown): Response {
  if (e instanceof DemoNotConfigured) {
    return Response.json(
      { error: `Demo not configured: ${e.message}` },
      { status: 503 }
    );
  }
  return Response.json(
    { error: String((e as Error)?.message ?? e) },
    { status: 400 }
  );
}
