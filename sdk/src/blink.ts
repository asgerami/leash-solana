// Blink links for payments that wait for the owner. The hosted dashboard serves the Solana
// Action behind them (app/src/server/actions.ts); the dashboard and the Android app share them.

import { PublicKey } from "@solana/web3.js";

/**
 * A link that opens the payment as an Approve / Reject card on dial.to, where the owner signs
 * with any Solana wallet. Wallets that support Blinks show the same card from the action URL.
 */
export function approvalBlink(origin: string, payment: PublicKey): string {
  const action = `${origin}/api/actions/approval?payment=${payment.toBase58()}`;
  return `https://dial.to/?action=${encodeURIComponent(
    `solana-action:${action}`
  )}&cluster=devnet`;
}
