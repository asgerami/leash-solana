// Turns raw on-chain activity (events, failed transactions) into readable feed rows.
// Shared by the web dashboard and the Android app, so both say exactly the same thing.

import { BN } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { ActivityItem } from "./activity";
import { formatUsdc } from "./units";

/** Short form of an address for display, e.g. "Hjmp…6Gqx". */
export function shortKey(key: PublicKey | string): string {
  const s = key.toString();
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
}

export type RowTone = "paid" | "pending" | "blocked" | "info";

/** Which icon an informational row gets (payments use their status icon). */
export type FeedIcon =
  | "vault"
  | "deposit"
  | "withdraw"
  | "rules"
  | "merchant-add"
  | "merchant-remove"
  | "key"
  | "pause"
  | "resume"
  | "reject"
  | "expire";

export interface FeedRow {
  icon?: FeedIcon;
  key: string;
  tone: RowTone;
  title: string;
  detail?: string;
  signature: string;
  time: number | null;
}

const usdc = (v: unknown) => `${formatUsdc(v as BN)} USDC`;
const who = (v: unknown) => shortKey(v as PublicKey);

export function describeActivity(item: ActivityItem): FeedRow[] {
  const base = { signature: item.signature, time: item.blockTime };

  // A failed transaction: show what was attempted and why the chain said no.
  if (!item.ok) {
    const reason = item.error
      ? `${item.error.name}: ${item.error.message}`
      : "Transaction failed";
    if (item.instruction === "agentPay") {
      const to = item.accounts.merchant
        ? ` to ${who(item.accounts.merchant)}`
        : "";
      const memo = item.args.memo ? ` (“${item.args.memo}”)` : "";
      return [
        {
          ...base,
          key: item.signature,
          tone: "blocked",
          title: `Blocked: agent tried to pay ${usdc(
            item.args.amount
          )}${to}${memo}`,
          detail: reason,
        },
      ];
    }
    return [
      {
        ...base,
        key: item.signature,
        tone: "blocked",
        title: `Rejected: ${item.instruction ?? "unknown instruction"}`,
        detail: reason,
      },
    ];
  }

  return item.events.map((e, i) => {
    const d = e.data;
    const key = `${item.signature}:${i}`;
    switch (e.name) {
      case "paymentExecuted":
        return {
          ...base,
          key,
          tone: "paid" as const,
          title: `Paid ${usdc(d.amount)} to ${who(d.merchant)}`,
          detail: `Memo “${d.memo}”, today’s total ${usdc(d.spentToday)}`,
        };
      case "paymentPending":
        return {
          ...base,
          key,
          tone: "pending" as const,
          title: `Approval requested: ${usdc(d.amount)} to ${who(d.merchant)}`,
          detail: `Payment #${String(d.paymentId)}, memo “${d.memo}”`,
        };
      case "paymentApproved":
        return {
          ...base,
          key,
          tone: "paid" as const,
          title: `Approved and paid ${usdc(d.amount)} to ${who(d.merchant)}`,
          detail: `Payment #${String(d.paymentId)}, memo “${d.memo}”`,
        };
      case "paymentRejected":
        return {
          ...base,
          key,
          icon: "reject" as const,
          tone: "info" as const,
          title: `You rejected ${usdc(d.amount)} to ${who(d.merchant)}`,
          detail: `Payment #${String(d.paymentId)}`,
        };
      case "paymentExpired":
        return {
          ...base,
          key,
          icon: "expire" as const,
          tone: "info" as const,
          title: `Expired: ${usdc(d.amount)} to ${who(
            d.merchant
          )} was never approved`,
          detail: `Payment #${String(d.paymentId)}, nothing was paid`,
        };
      case "deposited":
        return {
          ...base,
          key,
          icon: "deposit" as const,
          tone: "info" as const,
          title: `Deposited ${usdc(d.amount)}`,
        };
      case "withdrawn":
        return {
          ...base,
          key,
          icon: "withdraw" as const,
          tone: "info" as const,
          title: `Withdrew ${usdc(d.amount)}`,
        };
      case "policyUpdated":
        return {
          ...base,
          key,
          icon: "rules" as const,
          tone: "info" as const,
          title: "Rules updated",
          detail: `${usdc(d.perTxCap)} per payment, ${usdc(
            d.dailyCap
          )} per day, approval above ${usdc(d.approvalThreshold)}`,
        };
      case "merchantAdded":
        return {
          ...base,
          key,
          icon: "merchant-add" as const,
          tone: "info" as const,
          title: `Allowed merchant ${who(d.merchant)}`,
        };
      case "merchantRemoved":
        return {
          ...base,
          key,
          icon: "merchant-remove" as const,
          tone: "info" as const,
          title: `Removed merchant ${who(d.merchant)}`,
        };
      case "agentChanged":
        return {
          ...base,
          key,
          icon: "key" as const,
          tone: "info" as const,
          title: `Agent key rotated to ${who(d.newAgent)}`,
          detail: `old key ${who(d.oldAgent)} can no longer pay`,
        };
      case "pauseChanged":
        return {
          ...base,
          key,
          icon: d.paused ? ("pause" as const) : ("resume" as const),
          tone: d.paused ? ("blocked" as const) : ("info" as const),
          title: d.paused ? "Kill switch on: agent paused" : "Agent resumed",
        };
      case "vaultInitialized":
        return {
          ...base,
          key,
          icon: "vault" as const,
          tone: "info" as const,
          title: "Vault created",
        };
      default:
        return { ...base, key, tone: "info" as const, title: e.name };
    }
  });
}
