// Rebuilds a vault's history from the chain alone: no database, no server.
//
// - Successful transactions: decode the Anchor events in their logs (PaymentExecuted, ...).
// - Failed transactions: Solana drops their events, but the transaction is still on-chain with
//   its error code. We decode the instruction (what the agent tried: amount, memo, merchant)
//   and the error (why the chain said no). This is how the dashboard shows blocked payments.

import { Buffer } from "buffer";
import { BorshCoder, EventParser } from "@anchor-lang/core";
import {
  Connection,
  PublicKey,
  VersionedTransactionResponse,
} from "@solana/web3.js";

import idl from "./idl/leash.json";
import type { Leash } from "./idl/leash";
import { errorFromTxErr, LeashErrorInfo } from "./errors";

export interface ActivityEvent {
  /** camelCase event name, e.g. "paymentExecuted". */
  name: string;
  data: Record<string, unknown>;
}

export interface ActivityItem {
  signature: string;
  /** Unix seconds, if the cluster reports it. */
  blockTime: number | null;
  ok: boolean;
  /** Leash instruction called, e.g. "agentPay". */
  instruction: string | null;
  /** Decoded instruction arguments, e.g. { amount, memo }. */
  args: Record<string, unknown>;
  /** Accounts passed to the instruction, by name (e.g. merchant). */
  accounts: Record<string, PublicKey>;
  /** Events emitted (successful transactions only). */
  events: ActivityEvent[];
  /** Why the transaction failed (failed transactions only). */
  error: LeashErrorInfo | null;
}

const coder = new BorshCoder(idl as Leash);

/** Transactions fetched in parallel per request batch. */
const BATCH = 4;

/** Decoded transactions by signature, shared by every fetchActivity call in this process. */
const cache = new Map<string, ActivityItem>();

/** Most recent first. `limit` caps the number of transactions fetched. */
export async function fetchActivity(
  connection: Connection,
  vault: PublicKey,
  limit = 40
): Promise<ActivityItem[]> {
  const programId = new PublicKey(idl.address);
  const parser = new EventParser(programId, coder);

  // Every Leash instruction touches the vault account, so its signature list is the history.
  const signatures = await connection.getSignaturesForAddress(
    vault,
    { limit },
    "confirmed"
  );

  // Confirmed transactions never change, so each one is fetched only once. After the first
  // load, a refresh costs one getSignaturesForAddress call plus the new transactions.
  const missing = signatures.filter((s) => !cache.has(s.signature));
  // Small batches keep free public RPCs (and their 429 rate limits) happy.
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH);
    const txs = await Promise.all(
      batch.map((s) =>
        connection.getTransaction(s.signature, {
          commitment: "confirmed",
          maxSupportedTransactionVersion: 0,
        })
      )
    );
    txs.forEach((tx, j) => {
      if (tx) {
        const sig = batch[j].signature;
        cache.set(sig, toActivityItem(sig, tx, programId, parser));
      }
    });
  }

  const items = signatures
    .map((s) => cache.get(s.signature))
    .filter((item): item is ActivityItem => item !== undefined);
  return items;
}

function toActivityItem(
  signature: string,
  tx: VersionedTransactionResponse,
  programId: PublicKey,
  parser: EventParser
): ActivityItem {
  const ok = !tx.meta?.err;
  const decoded = decodeLeashInstruction(tx, programId);
  const events = ok ? [...parser.parseLogs(tx.meta?.logMessages ?? [])] : [];

  return {
    signature,
    blockTime: tx.blockTime ?? null,
    ok,
    instruction: decoded?.name ?? null,
    args: decoded?.args ?? {},
    accounts: decoded?.accounts ?? {},
    events: events.map((e) => ({
      // Normalize to camelCase ("PaymentExecuted" -> "paymentExecuted").
      name: e.name.charAt(0).toLowerCase() + e.name.slice(1),
      data: camelKeys(e.data as Record<string, unknown>),
    })),
    error: ok ? null : errorFromTxErr(tx.meta?.err),
  };
}

/** Finds the Leash instruction in a transaction and decodes its name, args and accounts. */
function decodeLeashInstruction(
  tx: VersionedTransactionResponse,
  programId: PublicKey
) {
  const message = tx.transaction.message;
  const keys = message.getAccountKeys({
    accountKeysFromLookups: tx.meta?.loadedAddresses,
  });

  for (const ix of message.compiledInstructions) {
    if (!keys.get(ix.programIdIndex)?.equals(programId)) continue;

    const decoded = coder.instruction.decode(Buffer.from(ix.data));
    if (!decoded) continue;

    // Map account positions to the names in the IDL (agent, vault, merchant, ...).
    const idlIx = idl.instructions.find((i) => i.name === decoded.name);
    const accounts: Record<string, PublicKey> = {};
    idlIx?.accounts.forEach((acc, k) => {
      const key = keys.get(ix.accountKeyIndexes[k]);
      if (key) accounts[snakeToCamel(acc.name)] = key;
    });

    return {
      name: snakeToCamel(decoded.name),
      args: camelKeys(decoded.data as Record<string, unknown>),
      accounts,
    };
  }
  return null;
}

function snakeToCamel(s: string): string {
  return s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
}

/** { spent_today: x } -> { spentToday: x } */
function camelKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) out[snakeToCamel(k)] = v;
  return out;
}
