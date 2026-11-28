// The alert a vault's owner gets when their agent asks for approval. Sent from two places:
//
// - the Helius webhook (/api/webhooks/helius), for any agent and any vault, and
// - the hosted demo agent, right after it asks (server/demo-agent.ts), so the demo works even
//   when the webhook is slow or doesn't fire.
//
// Both use the same tag for the same payment, so a device that gets it twice shows it once.

import "server-only";
import { BN } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { formatUsdc, shortKey } from "@leash/sdk";
import { DEMO } from "@/lib/demo";
import { sendAlert, SendResult } from "./send";

export interface ApprovalAlert {
  vault: PublicKey;
  paymentId: BN | number;
  merchant: PublicKey;
  amount: BN;
  memo: string;
}

/** Notifies every device the vault's owner signed up. `origin` is the dashboard's base URL. */
export function alertApprovalRequest(
  r: ApprovalAlert,
  origin: string
): Promise<SendResult> {
  const to = r.merchant.equals(DEMO.merchant)
    ? "Compute Market (demo)"
    : shortKey(r.merchant);
  const vault = r.vault.toBase58();
  return sendAlert(vault, {
    title: `Your agent asks to pay ${formatUsdc(r.amount)} USDC`,
    body: `To ${to}${r.memo ? ` for “${r.memo}”` : ""}. Approve or reject it in Leash.`,
    url: `${origin}/#approvals`,
    tag: `approval-${vault}-${r.paymentId.toString()}`,
  });
}
