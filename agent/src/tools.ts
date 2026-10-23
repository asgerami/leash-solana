// The agent's tools. The LLM agent and the scripted demo call the same functions.
//
// Note the `pay` tool: it can send any amount to any address, like a real agent wallet.
// Nothing here checks limits. The Leash program does, on-chain, on every payment.

import { PublicKey } from "@solana/web3.js";
import {
  describeError,
  fetchActivity,
  formatUsdc,
  LeashClient,
  parseUsdc,
  pendingPaymentPda,
} from "@leash/sdk";
import { MERCHANT_URL } from "./config";

export type ToolResult = Record<string, unknown>;

export class AgentTools {
  constructor(
    private readonly leash: LeashClient,
    private readonly vault: PublicKey
  ) {}

  /** Spending limits and what is left today, read from the vault account. */
  async getBudget(): Promise<ToolResult> {
    const v = await this.leash.fetchVault(this.vault);
    if (!v) return { error: "Vault not found" };
    const today = Math.floor(Date.now() / 1000 / 86_400);
    const spent =
      v.currentDay.toNumber() === today ? v.spentToday : v.spentToday.muln(0);
    return {
      paused: v.paused,
      vault_balance_usdc: formatUsdc(
        await this.leash.vaultBalance(this.vault, v.mint)
      ),
      per_payment_cap_usdc: formatUsdc(v.perTxCap),
      daily_cap_usdc: formatUsdc(v.dailyCap),
      spent_today_usdc: formatUsdc(spent),
      remaining_today_usdc: formatUsdc(v.dailyCap.sub(spent)),
      needs_owner_approval_above_usdc: formatUsdc(v.approvalThreshold),
    };
  }

  async browseCatalog(): Promise<ToolResult> {
    const res = await fetch(`${MERCHANT_URL}/catalog`);
    return (await res.json()) as ToolResult;
  }

  /** Asks the merchant for an invoice. The merchant answers 402 Payment Required. */
  async createOrder(itemId: string): Promise<ToolResult> {
    const res = await fetch(`${MERCHANT_URL}/orders`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ item_id: itemId }),
    });
    return { http_status: res.status, ...((await res.json()) as ToolResult) };
  }

  /**
   * Pays from the Leash vault. The transaction is sent even if it will fail, so a blocked
   * attempt is recorded on-chain and shows up in the owner's dashboard.
   */
  async pay(
    recipient: string,
    amountUsdc: string,
    memo: string
  ): Promise<ToolResult> {
    let to: PublicKey;
    try {
      to = new PublicKey(recipient);
    } catch {
      return { status: "error", reason: `Not a Solana address: ${recipient}` };
    }
    try {
      const result = await this.leash.agentPay(
        {
          vault: this.vault,
          merchant: to,
          amount: parseUsdc(amountUsdc),
          memo,
        },
        { recordOnChain: true }
      );
      if (result.status === "paid") {
        return {
          status: "paid",
          amount_usdc: amountUsdc,
          recipient,
          memo,
          signature: result.signature,
        };
      }
      return {
        status: "pending_owner_approval",
        payment_id: result.paymentId,
        amount_usdc: amountUsdc,
        recipient,
        memo,
        note: "Above the approval threshold. The owner must approve it in the Leash dashboard.",
      };
    } catch (e) {
      return {
        status: "blocked_by_leash",
        reason: describeError(e),
        note: "The Leash program on Solana rejected this payment. No funds moved.",
      };
    }
  }

  /**
   * Waits until the owner approves or rejects pending payment `paymentId` in the dashboard.
   * Approving or rejecting closes the PendingPayment account, so we poll for that, then look
   * for a PaymentApproved event to tell the two apart.
   */
  async waitForOwner(
    paymentId: number,
    timeoutMs = 10 * 60_000
  ): Promise<ToolResult> {
    const pending = pendingPaymentPda(this.vault, paymentId);
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const stillPending =
        await this.leash.program.account.pendingPayment.fetchNullable(pending);
      if (!stillPending) {
        const activity = await fetchActivity(
          this.leash.connection,
          this.vault,
          10
        );
        const approved = activity.some((tx) =>
          tx.events.some(
            (e) =>
              e.name === "paymentApproved" &&
              Number(e.data.paymentId) === paymentId
          )
        );
        return {
          status: approved ? "approved" : "rejected",
          payment_id: paymentId,
        };
      }
      await new Promise((r) => setTimeout(r, 3_000));
    }
    return { status: "still_pending", payment_id: paymentId };
  }

  /** Asks the merchant to deliver; it checks on-chain that the vault paid the order. */
  async confirmOrder(orderId: string): Promise<ToolResult> {
    const res = await fetch(`${MERCHANT_URL}/orders/${orderId}/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ vault: this.vault.toBase58() }),
    });
    return { http_status: res.status, ...((await res.json()) as ToolResult) };
  }
}
