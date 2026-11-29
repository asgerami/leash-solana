// Finds "the agent asks for approval" (PaymentPending events) in a Helius webhook delivery.
// Helius sends the transactions that touched the Leash program, in the same shape as the RPC's
// getTransaction (webhook type "raw"); the events are decoded from the program logs.

import "server-only";
import { BN, BorshCoder, EventParser } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { Leash, LEASH_IDL, LEASH_PROGRAM_ID } from "@leash/sdk";

export interface ApprovalRequest {
  signature: string;
  vault: PublicKey;
  paymentId: BN;
  merchant: PublicKey;
  amount: BN;
  memo: string;
}

interface RawTransaction {
  meta?: { err?: unknown; logMessages?: string[] | null } | null;
  transaction?: { signatures?: string[] };
}

const parser = new EventParser(
  LEASH_PROGRAM_ID,
  new BorshCoder(LEASH_IDL as Leash)
);

export function approvalRequests(payload: unknown): ApprovalRequest[] {
  const transactions = Array.isArray(payload)
    ? (payload as RawTransaction[])
    : [];
  const found: ApprovalRequest[] = [];
  for (const tx of transactions) {
    const logs = tx?.meta?.logMessages;
    if (!logs || tx.meta?.err) continue; // failed transactions emit nothing
    try {
      for (const event of parser.parseLogs(logs)) {
        // Anchor names events like the Rust struct (PaymentPending); compare case-insensitively.
        if (event.name.toLowerCase() !== "paymentpending") continue;
        // The decoder keeps the IDL's field names, so the id arrives as `payment_id`. Map each
        // field by hand (accepting both spellings) instead of spreading the raw object.
        const d = event.data as Record<string, unknown>;
        found.push({
          signature: tx.transaction?.signatures?.[0] ?? "",
          vault: d.vault as PublicKey,
          paymentId: (d.paymentId ?? d.payment_id) as BN,
          merchant: d.merchant as PublicKey,
          amount: d.amount as BN,
          memo: typeof d.memo === "string" ? d.memo : "",
        });
      }
    } catch {
      // Logs that aren't a normal program run (or not ours): nothing to alert about.
    }
  }
  return found;
}
