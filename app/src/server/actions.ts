// Solana Actions ("Blinks") for approving or rejecting a payment that waits for the owner.
//
// A Blink is a link that wallets (Phantom, Solflare) and sites like dial.to turn into a small
// card with buttons. GET describes the card; POST returns an unsigned transaction that the
// owner signs in their own wallet. This server never signs anything: the program checks that
// the signer is the vault's owner, exactly as when approving from the dashboard.
// Spec: https://solana.com/docs/advanced/actions

import "server-only";
import { AnchorProvider, ProgramAccount } from "@anchor-lang/core";
import { PublicKey, Transaction } from "@solana/web3.js";
import {
  formatUsdc,
  isPendingExpired,
  LeashClient,
  PendingPaymentAccount,
  shortKey,
} from "@leash/sdk";
import { DEMO } from "@/lib/demo";
import { connection } from "./demo-agent";

/** Devnet's genesis hash: tells wallets which cluster these transactions are for. */
const DEVNET = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";

/** Headers every Actions response needs, so wallets and dial.to can call us from anywhere. */
export const ACTIONS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": "2.4",
  "X-Blockchain-Ids": DEVNET,
};

export function actionsJson(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: ACTIONS_HEADERS });
}

/** Errors are `{ message }` with a 4xx status; wallets show the message to the user. */
export function actionsError(message: string, status = 400): Response {
  return actionsJson({ message }, status);
}

/**
 * A Leash client that only reads and builds transactions for `owner`. It has no key: the
 * transactions it builds are signed later, in the owner's wallet.
 */
function readOnlyClient(owner: PublicKey): LeashClient {
  const cannotSign = () =>
    Promise.reject(new Error("The server never signs for the owner"));
  return new LeashClient(
    new AnchorProvider(
      connection(),
      {
        publicKey: owner,
        signTransaction: cannotSign,
        signAllTransactions: cannotSign,
      },
      { commitment: "confirmed" }
    )
  );
}

const merchantName = (merchant: PublicKey) =>
  merchant.equals(DEMO.merchant) ? "Compute Market (demo)" : shortKey(merchant);

/** The pending payment behind a link, or null if it was already approved or rejected. */
export async function fetchPending(
  payment: PublicKey
): Promise<ProgramAccount<PendingPaymentAccount> | null> {
  // Any key works for reading; the vault program owns the account either way.
  const client = readOnlyClient(payment);
  const account = await client.program.account.pendingPayment.fetchNullable(
    payment
  );
  return account ? { publicKey: payment, account } : null;
}

/** GET: the card a wallet shows for this payment. */
export async function describeApproval(origin: string, payment: PublicKey) {
  const icon = `${origin}/icons/icon-512.png`;
  const pending = await fetchPending(payment);
  if (!pending) {
    return {
      type: "action",
      icon,
      title: "Payment already handled",
      description:
        "This payment was already approved or rejected by the vault's owner.",
      label: "Done",
      disabled: true,
    };
  }
  if (isPendingExpired(pending.account)) {
    return {
      type: "action",
      icon,
      title: "This payment expired",
      description:
        "It waited more than a day for the owner's approval, so it can no longer be approved. Nothing was paid.",
      label: "Expired",
      disabled: true,
    };
  }
  const { amount, merchant, memo, paymentId } = pending.account;
  const href = (decision: string) =>
    `${origin}/api/actions/approval?payment=${payment.toBase58()}&decision=${decision}`;
  return {
    type: "action",
    icon,
    title: `Approve ${formatUsdc(amount)} USDC to ${merchantName(merchant)}?`,
    description:
      `Your AI agent asked to pay ${formatUsdc(amount)} USDC` +
      (memo ? ` for “${memo}”` : "") +
      ` (payment #${paymentId.toString()}). It is above your approval threshold, so ` +
      "the Leash program holds it until you decide. Only the vault's owner can sign.",
    label: "Approve",
    links: {
      actions: [
        { type: "transaction", label: "Approve", href: href("approve") },
        { type: "transaction", label: "Reject", href: href("reject") },
      ],
    },
  };
}

/** POST: an unsigned approve or reject transaction for the owner's wallet to sign. */
export async function buildDecision(
  payment: PublicKey,
  decision: "approve" | "reject",
  account: PublicKey
): Promise<{ transaction: string; message: string } | { error: string }> {
  const pending = await fetchPending(payment);
  if (!pending)
    return { error: "This payment was already approved or rejected." };
  if (decision === "approve" && isPendingExpired(pending.account))
    return { error: "This payment expired and can no longer be approved." };

  const client = readOnlyClient(account);
  const vault = pending.account.vault;
  const v = await client.fetchVault(vault);
  // The program would refuse anyway (NotOwner); saying it here gives a clearer message.
  if (!v || !v.owner.equals(account)) {
    return {
      error:
        "Only the vault's owner can approve or reject this payment. Connect the owner's wallet.",
    };
  }

  const tx: Transaction =
    decision === "approve"
      ? await client.approvePaymentTransaction(vault, payment)
      : await client.rejectPaymentTransaction(vault, payment);
  tx.feePayer = account;
  tx.recentBlockhash = (
    await client.connection.getLatestBlockhash("confirmed")
  ).blockhash;

  const amount = `${formatUsdc(pending.account.amount)} USDC`;
  return {
    transaction: Buffer.from(
      tx.serialize({ requireAllSignatures: false, verifySignatures: false })
    ).toString("base64"),
    message:
      decision === "approve"
        ? `Approved: ${amount} paid to ${merchantName(
            pending.account.merchant
          )}.`
        : `Rejected: the ${amount} payment is cancelled and no money moved.`,
  };
}
