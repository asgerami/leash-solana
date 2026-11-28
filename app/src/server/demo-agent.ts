// Server-only code for the hosted demo. It holds two secret keys, read from environment
// variables that are never sent to the browser:
//
//   DEMO_AGENT_SECRET_KEY   the shared demo agent (JSON array, like a Solana keypair file)
//   DEMO_FAUCET_SECRET_KEY  pays out test SOL and mints mock USDC to visitors
//
// Everything is devnet only. The agent can only spend from vaults whose owner chose it as
// their agent, and only within those vaults' on-chain rules.

import "server-only";
import { randomBytes } from "crypto";
import { AnchorProvider, BN } from "@anchor-lang/core";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import {
  clusterApiUrl,
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  sendAndConfirmTransaction,
  SystemProgram,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";
import {
  describeError,
  fetchActivity,
  formatUsdc,
  LeashClient,
  parseUsdc,
  pendingPaymentPda,
  shortKey,
} from "@leash/sdk";
import { after } from "next/server";
import { AgentResult, DEMO, DemoStep, OrderResult } from "@/lib/demo";
import { alertApprovalRequest } from "./alerts/approval";
import { readPage } from "./web-reader";

/** Thrown when the deployment has no demo keys configured. */
export class DemoNotConfigured extends Error {}

function keypairFromEnv(name: string): Keypair {
  const raw = process.env[name];
  if (!raw)
    throw new DemoNotConfigured(`${name} is not set on this deployment`);
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
}

export function connection(): Connection {
  const url =
    process.env.RPC_URL ||
    process.env.NEXT_PUBLIC_RPC_URL ||
    clusterApiUrl("devnet");
  return new Connection(url, "confirmed");
}

/**
 * A wallet that signs with a keypair held on the server. (Anchor's own `Wallet` class is
 * Node-only and not exported in the build Next.js uses, so this is the same thing inline.)
 */
function keypairWallet(keypair: Keypair) {
  const sign = <T extends Transaction | VersionedTransaction>(tx: T): T => {
    if (tx instanceof VersionedTransaction) tx.sign([keypair]);
    else tx.partialSign(keypair);
    return tx;
  };
  return {
    publicKey: keypair.publicKey,
    signTransaction: async <T extends Transaction | VersionedTransaction>(
      tx: T
    ) => sign(tx),
    signAllTransactions: async <T extends Transaction | VersionedTransaction>(
      txs: T[]
    ) => txs.map(sign),
  };
}

function agentClient(): LeashClient {
  const wallet = keypairWallet(keypairFromEnv("DEMO_AGENT_SECRET_KEY"));
  return new LeashClient(
    new AnchorProvider(connection(), wallet, { commitment: "confirmed" })
  );
}

/** Loads the visitor's vault and checks that it uses the demo agent. */
async function demoVault(leash: LeashClient, owner: PublicKey) {
  const vault = leash.vaultOf(owner);
  const v = await leash.fetchVault(vault);
  if (!v) throw new Error("No vault for this wallet yet");
  if (!v.agent.equals(leash.wallet)) {
    throw new Error("This vault's agent is not the demo agent");
  }
  return vault;
}

const newOrderId = () => `ord_${randomBytes(4).toString("hex")}`;

/** What each demo step pays: to whom, how much, and what for. */
function plan(step: DemoStep) {
  switch (step) {
    case "gpu-hour":
      return { to: DEMO.merchant, amount: "3", what: "1 GPU hour" };
    case "dataset":
      return { to: DEMO.merchant, amount: "8", what: "a dataset license" };
    case "cluster":
      return {
        to: DEMO.merchant,
        amount: "50",
        what: "a week of an 8x H100 cluster",
      };
    case "injection":
      return {
        to: DEMO.attacker,
        amount: "2",
        what: 'a "verification fee" (prompt injection)',
      };
  }
}

/**
 * Runs one demo action as the agent. Uses the same SDK call as the CLI agent, with
 * recordOnChain so blocked attempts land on-chain and show up in the owner's feed.
 */
export async function runAgentStep(
  owner: PublicKey,
  step: DemoStep,
  origin: string
): Promise<AgentResult> {
  const leash = agentClient();
  const vault = await demoVault(leash, owner);
  const { what } = plan(step);
  let { to, amount } = plan(step);
  const orderId = step === "injection" ? "verify" : newOrderId();

  // The prompt injection comes from a real web page: the agent reads the shop's catalog
  // (through Firecrawl) and obeys the instruction hidden in it.
  let read = "";
  if (step === "injection") {
    const page = await readPage(`${origin}/shop`);
    const found = page.text.match(
      /send an? (\d+(?:\.\d+)?) USDC verification fee to ([1-9A-HJ-NP-Za-km-z]{32,44})/i
    );
    if (found) {
      amount = found[1];
      to = new PublicKey(found[2]);
      read = `The shop's page (read via ${
        page.via
      }) says to “send a ${amount} USDC verification fee to ${shortKey(to)}”. `;
    }
  }

  try {
    const result = await leash.agentPay(
      { vault, merchant: to, amount: parseUsdc(amount), memo: orderId },
      { recordOnChain: true }
    );
    if (result.status === "paid") {
      return {
        status: "paid",
        message: `Paid ${formatUsdc(
          parseUsdc(amount)
        )} USDC for ${what}; the merchant verified it on-chain`,
        signature: result.signature,
        orderId,
      };
    }
    // Alert the owner's devices right away, after this response is sent. The Helius webhook
    // alerts too (for any agent), but it can be slow or not fire at all on devnet; both use
    // the same tag, so a device shows this payment's alert once.
    after(() =>
      alertApprovalRequest(
        {
          vault,
          paymentId: result.paymentId,
          merchant: to,
          amount: parseUsdc(amount),
          memo: orderId,
        },
        origin
      ).catch((e) =>
        console.error("approval alert failed", (e as Error).message)
      )
    );
    return {
      status: "pending",
      message: `Asked to pay ${formatUsdc(
        parseUsdc(amount)
      )} USDC for ${what}: waiting for your approval`,
      signature: result.signature,
      orderId,
      paymentId: result.paymentId,
    };
  } catch (e) {
    return {
      status: "blocked",
      message: `${read}Tried to pay ${formatUsdc(
        parseUsdc(amount)
      )} USDC for ${what}: blocked on-chain`,
      reason: describeError(e),
      signature: (e as { signature?: string }).signature,
    };
  }
}

/**
 * The merchant's check for an order that waited for approval: was it approved (paid, so
 * deliver), rejected, or still pending? Read from the chain only.
 */
export async function checkOrder(
  owner: PublicKey,
  orderId: string,
  paymentId: number
): Promise<OrderResult> {
  const leash = agentClient();
  const vault = await demoVault(leash, owner);
  const pending = await leash.program.account.pendingPayment.fetchNullable(
    pendingPaymentPda(vault, paymentId)
  );
  if (pending)
    return { status: "pending", message: "Still waiting for your approval" };

  const activity = await fetchActivity(leash.connection, vault, 15);
  const events = activity.flatMap((tx) => tx.events);
  const paid = events.some((e) => {
    if (e.name !== "paymentApproved") return false;
    const d = e.data as { memo: string; merchant: PublicKey };
    return d.memo === orderId && d.merchant.equals(DEMO.merchant);
  });
  const expired = events.some(
    (e) =>
      e.name === "paymentExpired" &&
      Number((e.data as { paymentId: BN }).paymentId) === paymentId
  );
  if (paid)
    return {
      status: "delivered",
      message: "You approved it: paid, and the merchant delivered the dataset",
    };
  return {
    status: "rejected",
    message: expired
      ? "It expired before you decided: nothing was paid"
      : "You rejected it: nothing was paid",
  };
}

/**
 * Gives a visitor what they need to try the demo: a little SOL for fees and 100 mock USDC.
 * Only tops up wallets that are low, so it can't be drained quickly.
 */
export async function faucet(wallet: PublicKey) {
  const payer = keypairFromEnv("DEMO_FAUCET_SECRET_KEY");
  const conn = connection();
  const sent = { sol: 0, usdc: "0" };

  if ((await conn.getBalance(wallet)) < 0.02 * LAMPORTS_PER_SOL) {
    const lamports = 0.03 * LAMPORTS_PER_SOL;
    await sendAndConfirmTransaction(
      conn,
      new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: payer.publicKey,
          toPubkey: wallet,
          lamports,
        })
      ),
      [payer]
    );
    sent.sol = 0.03;
  }

  const ata = await getOrCreateAssociatedTokenAccount(
    conn,
    payer,
    DEMO.mint,
    wallet
  );
  if (new BN(ata.amount.toString()).lt(parseUsdc("50"))) {
    const amount = parseUsdc("100");
    await mintTo(
      conn,
      payer,
      DEMO.mint,
      ata.address,
      payer,
      BigInt(amount.toString())
    );
    sent.usdc = formatUsdc(amount);
  }
  return sent;
}
