// A thin wrapper over the Anchor program. It fills in every account the program needs, so
// the dashboard and the agent only pass what matters (who, how much, which merchant).
//
// The client acts as the provider's wallet: in the dashboard that is the owner's browser
// wallet, in the agent process it is the agent keypair.

import {
  AnchorProvider,
  BN,
  IdlAccounts,
  Program,
  ProgramAccount,
} from "@anchor-lang/core";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import {
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";

import idl from "./idl/leash.json";
import type { Leash } from "./idl/leash";
import { merchantEntryPda, pendingPaymentPda, vaultPda } from "./pda";
import { LeashTransactionError } from "./errors";
import { PENDING_TTL_SECONDS } from "./constants";

export type VaultAccount = IdlAccounts<Leash>["vault"];
export type MerchantEntryAccount = IdlAccounts<Leash>["merchantEntry"];
export type PendingPaymentAccount = IdlAccounts<Leash>["pendingPayment"];

export interface Policy {
  perTxCap: BN;
  dailyCap: BN;
  approvalThreshold: BN;
}

/** Result of `agentPay`: either the merchant was paid, or the payment waits for the owner. */
export type AgentPayResult =
  | { status: "paid"; signature: string }
  | {
      status: "pending";
      signature: string;
      paymentId: number;
      pendingPayment: PublicKey;
    };

export class LeashClient {
  readonly program: Program<Leash>;
  private tokenPrograms = new Map<string, PublicKey>();

  constructor(readonly provider: AnchorProvider) {
    this.program = new Program(idl as Leash, provider);
  }

  get connection(): Connection {
    return this.provider.connection;
  }

  /** The wallet this client signs with. */
  get wallet(): PublicKey {
    return this.provider.wallet.publicKey;
  }

  // ---------- reads ----------

  vaultOf(owner: PublicKey): PublicKey {
    return vaultPda(owner, this.program.programId);
  }

  fetchVault(vault: PublicKey): Promise<VaultAccount | null> {
    return this.program.account.vault.fetchNullable(vault);
  }

  /** All allowlisted merchants of a vault. The `vault` field sits right after the 8-byte discriminator. */
  fetchMerchants(
    vault: PublicKey
  ): Promise<ProgramAccount<MerchantEntryAccount>[]> {
    return this.program.account.merchantEntry.all([
      { memcmp: { offset: 8, bytes: vault.toBase58() } },
    ]);
  }

  /** Payments waiting for the owner, oldest first. */
  async fetchPending(
    vault: PublicKey
  ): Promise<ProgramAccount<PendingPaymentAccount>[]> {
    const pending = await this.program.account.pendingPayment.all([
      { memcmp: { offset: 8, bytes: vault.toBase58() } },
    ]);
    return pending.sort((a, b) => a.account.paymentId.cmp(b.account.paymentId));
  }

  /** Token balance of any wallet (or PDA) for `mint`, in base units. 0 if it has no account. */
  async tokenBalance(owner: PublicKey, mint: PublicKey): Promise<BN> {
    const tokenProgram = await this.tokenProgramOf(mint);
    const ata = getAssociatedTokenAddressSync(mint, owner, true, tokenProgram);
    try {
      const { value } = await this.connection.getTokenAccountBalance(ata);
      return new BN(value.amount);
    } catch {
      return new BN(0);
    }
  }

  /** Token balance held by the vault, in base units. */
  vaultBalance(vault: PublicKey, mint: PublicKey): Promise<BN> {
    return this.tokenBalance(vault, mint);
  }

  /** Classic SPL Token or Token-2022: whichever program owns the mint account. */
  async tokenProgramOf(mint: PublicKey): Promise<PublicKey> {
    const cached = this.tokenPrograms.get(mint.toBase58());
    if (cached) return cached;
    const info = await this.connection.getAccountInfo(mint);
    if (!info)
      throw new Error(`Mint ${mint.toBase58()} not found on this cluster`);
    this.tokenPrograms.set(mint.toBase58(), info.owner);
    return info.owner;
  }

  /** The wallet's token account for `mint`, plus an instruction that creates it if missing. */
  private async ataFor(owner: PublicKey, mint: PublicKey) {
    const tokenProgram = await this.tokenProgramOf(mint);
    const address = getAssociatedTokenAddressSync(
      mint,
      owner,
      true,
      tokenProgram
    );
    const create: TransactionInstruction =
      createAssociatedTokenAccountIdempotentInstruction(
        this.wallet,
        address,
        owner,
        mint,
        tokenProgram
      );
    return { address, create, tokenProgram };
  }

  // ---------- owner actions ----------

  async initializeVault(
    args: { agent: PublicKey; mint: PublicKey } & Policy
  ): Promise<string> {
    return this.program.methods
      .initializeVault(args.perTxCap, args.dailyCap, args.approvalThreshold)
      .accountsPartial({
        owner: this.wallet,
        agent: args.agent,
        mint: args.mint,
        tokenProgram: await this.tokenProgramOf(args.mint),
      })
      .rpc();
  }

  /**
   * Creates a vault, deposits into it and allowlists merchants in ONE transaction, so the
   * owner signs once. Instructions in a transaction run in order, so the deposit can use the
   * token account that initialize_vault created just before it.
   */
  async setupVault(
    args: { agent: PublicKey; mint: PublicKey } & Policy & {
        deposit: BN;
        merchants: PublicKey[];
      }
  ): Promise<string> {
    const tokenProgram = await this.tokenProgramOf(args.mint);
    const vault = this.vaultOf(this.wallet);
    const from = await this.ataFor(this.wallet, args.mint);

    const init = await this.program.methods
      .initializeVault(args.perTxCap, args.dailyCap, args.approvalThreshold)
      .accountsPartial({
        owner: this.wallet,
        agent: args.agent,
        mint: args.mint,
        tokenProgram,
      })
      .instruction();
    const deposit = await this.program.methods
      .deposit(args.deposit)
      .accountsPartial({
        depositor: this.wallet,
        vault,
        mint: args.mint,
        depositorTokenAccount: from.address,
        tokenProgram,
      })
      .instruction();
    const allow = await Promise.all(
      args.merchants.map((merchant) =>
        this.program.methods
          .addMerchant()
          .accountsPartial({ owner: this.wallet, vault, merchant })
          .instruction()
      )
    );

    const tx = new Transaction().add(init, deposit, ...allow);
    return this.provider.sendAndConfirm(tx);
  }

  async deposit(vault: PublicKey, amount: BN): Promise<string> {
    const { mint } = await this.mustFetchVault(vault);
    const from = await this.ataFor(this.wallet, mint);
    return this.program.methods
      .deposit(amount)
      .accountsPartial({
        depositor: this.wallet,
        vault,
        mint,
        depositorTokenAccount: from.address,
        tokenProgram: from.tokenProgram,
      })
      .rpc();
  }

  setPolicy(vault: PublicKey, policy: Policy): Promise<string> {
    return this.program.methods
      .setPolicy(policy.perTxCap, policy.dailyCap, policy.approvalThreshold)
      .accountsPartial({ owner: this.wallet, vault })
      .rpc();
  }

  addMerchant(vault: PublicKey, merchant: PublicKey): Promise<string> {
    return this.program.methods
      .addMerchant()
      .accountsPartial({ owner: this.wallet, vault, merchant })
      .rpc();
  }

  removeMerchant(vault: PublicKey, merchant: PublicKey): Promise<string> {
    return this.program.methods
      .removeMerchant()
      .accountsPartial({
        owner: this.wallet,
        vault,
        merchant,
        merchantEntry: merchantEntryPda(
          vault,
          merchant,
          this.program.programId
        ),
      })
      .rpc();
  }

  async approvePayment(
    vault: PublicKey,
    pendingPayment: PublicKey
  ): Promise<string> {
    return (await this.approvePaymentCall(vault, pendingPayment)).rpc();
  }

  async rejectPayment(
    vault: PublicKey,
    pendingPayment: PublicKey
  ): Promise<string> {
    return (await this.rejectPaymentCall(vault, pendingPayment)).rpc();
  }

  /**
   * Closes a pending payment that waited longer than PENDING_TTL_SECONDS. Anyone can send
   * it (this client's wallet pays the fee); nothing is paid and the rent goes to the agent.
   */
  async expirePayment(
    vault: PublicKey,
    pendingPayment: PublicKey
  ): Promise<string> {
    const v = await this.mustFetchVault(vault);
    return this.program.methods
      .expirePayment()
      .accountsPartial({ vault, agent: v.agent, pendingPayment })
      .rpc();
  }

  /**
   * The same approval as an unsigned transaction, for the owner's wallet to sign somewhere
   * else (a Blink: the hosted server builds it, the owner signs it in their wallet).
   */
  async approvePaymentTransaction(
    vault: PublicKey,
    pendingPayment: PublicKey
  ): Promise<Transaction> {
    return (await this.approvePaymentCall(vault, pendingPayment)).transaction();
  }

  /** The rejection as an unsigned transaction (see `approvePaymentTransaction`). */
  async rejectPaymentTransaction(
    vault: PublicKey,
    pendingPayment: PublicKey
  ): Promise<Transaction> {
    return (await this.rejectPaymentCall(vault, pendingPayment)).transaction();
  }

  /** approve_payment with every account filled in, ready to `.rpc()` or `.transaction()`. */
  private async approvePaymentCall(
    vault: PublicKey,
    pendingPayment: PublicKey
  ) {
    const v = await this.mustFetchVault(vault);
    const pending = await this.program.account.pendingPayment.fetch(
      pendingPayment
    );
    const to = await this.ataFor(pending.merchant, v.mint);
    return this.program.methods
      .approvePayment()
      .accountsPartial({
        owner: this.wallet,
        vault,
        agent: v.agent,
        pendingPayment,
        mint: v.mint,
        merchantTokenAccount: to.address,
        tokenProgram: to.tokenProgram,
      })
      .preInstructions([to.create]);
  }

  /** reject_payment with every account filled in. */
  private async rejectPaymentCall(vault: PublicKey, pendingPayment: PublicKey) {
    const v = await this.mustFetchVault(vault);
    return this.program.methods.rejectPayment().accountsPartial({
      owner: this.wallet,
      vault,
      agent: v.agent,
      pendingPayment,
    });
  }

  async withdraw(vault: PublicKey, amount: BN): Promise<string> {
    const { mint } = await this.mustFetchVault(vault);
    const to = await this.ataFor(this.wallet, mint);
    return this.program.methods
      .withdraw(amount)
      .accountsPartial({
        owner: this.wallet,
        vault,
        mint,
        ownerTokenAccount: to.address,
        tokenProgram: to.tokenProgram,
      })
      .preInstructions([to.create])
      .rpc();
  }

  /** Replace the agent key (e.g. after it leaked). The old key immediately loses access. */
  setAgent(vault: PublicKey, newAgent: PublicKey): Promise<string> {
    return this.program.methods
      .setAgent()
      .accountsPartial({ owner: this.wallet, vault, newAgent })
      .rpc();
  }

  pause(vault: PublicKey): Promise<string> {
    return this.program.methods
      .pause()
      .accountsPartial({ owner: this.wallet, vault })
      .rpc();
  }

  unpause(vault: PublicKey): Promise<string> {
    return this.program.methods
      .unpause()
      .accountsPartial({ owner: this.wallet, vault })
      .rpc();
  }

  // ---------- agent action ----------

  /**
   * Pays `merchant` from the vault. If the amount is above the approval threshold, the program
   * stores a PendingPayment instead, so this passes that account only when it is needed.
   * The program checks every rule again; this client cannot bypass anything.
   *
   * `recordOnChain`: skip the local simulation and send the transaction even if it will fail.
   * A blocked payment then lands on-chain as a failed transaction (costing only the fee), so
   * the owner's dashboard shows the attempt and the reason. Without it, the RPC rejects a bad
   * payment during simulation and nobody but the agent ever sees it.
   */
  async agentPay(
    args: {
      vault: PublicKey;
      merchant: PublicKey;
      amount: BN;
      memo: string;
    },
    opts: { recordOnChain?: boolean } = {}
  ): Promise<AgentPayResult> {
    const v = await this.mustFetchVault(args.vault);
    const to = await this.ataFor(args.merchant, v.mint);
    const needsApproval = args.amount.gt(v.approvalThreshold);
    const pendingPayment = needsApproval
      ? pendingPaymentPda(args.vault, v.nextPaymentId, this.program.programId)
      : null;

    const builder = this.program.methods
      .agentPay(args.amount, args.memo)
      .accountsPartial({
        agent: this.wallet,
        vault: args.vault,
        merchant: args.merchant,
        mint: v.mint,
        merchantTokenAccount: to.address,
        pendingPayment,
        tokenProgram: to.tokenProgram,
      })
      .preInstructions([to.create]);

    const signature = opts.recordOnChain
      ? await this.sendWithoutSimulation(await builder.transaction())
      : await builder.rpc();

    return pendingPayment
      ? {
          status: "pending",
          signature,
          paymentId: v.nextPaymentId.toNumber(),
          pendingPayment,
        }
      : { status: "paid", signature };
  }

  /**
   * Signs and sends a transaction without simulating it first, then waits for confirmation.
   * If it fails on-chain, throws a LeashTransactionError with the decoded reason.
   */
  private async sendWithoutSimulation(tx: Transaction): Promise<string> {
    const { blockhash, lastValidBlockHeight } =
      await this.connection.getLatestBlockhash("confirmed");
    tx.feePayer = this.wallet;
    tx.recentBlockhash = blockhash;
    const signed = await this.provider.wallet.signTransaction(tx);
    const signature = await this.connection.sendRawTransaction(
      signed.serialize(),
      { skipPreflight: true }
    );
    const { value } = await this.connection.confirmTransaction(
      { signature, blockhash, lastValidBlockHeight },
      "confirmed"
    );
    if (value.err) throw new LeashTransactionError(signature, value.err);
    return signature;
  }

  private async mustFetchVault(vault: PublicKey): Promise<VaultAccount> {
    const v = await this.fetchVault(vault);
    if (!v) throw new Error(`No Leash vault at ${vault.toBase58()}`);
    return v;
  }
}

/**
 * Today's spend as the dashboard should show it. `spent_today` only resets on the vault's next
 * payment (see `roll_day` in the program), so if the stored day is not today it is really 0.
 */
export function spentToday(vault: VaultAccount, now = Date.now()): BN {
  const today = Math.floor(now / 1000 / 86_400);
  return vault.currentDay.toNumber() === today ? vault.spentToday : new BN(0);
}

/** When a pending payment expires, in unix seconds (see PENDING_TTL_SECONDS). */
export function pendingExpiresAt(pending: PendingPaymentAccount): number {
  return pending.createdAt.toNumber() + PENDING_TTL_SECONDS;
}

/** Seconds until a pending payment expires (0 or less once it has expired). */
export function secondsUntilExpiry(
  pending: PendingPaymentAccount,
  now = Date.now()
): number {
  return pendingExpiresAt(pending) - Math.floor(now / 1000);
}

/** True once a pending payment can no longer be approved (the program's own rule). */
export function isPendingExpired(
  pending: PendingPaymentAccount,
  now = Date.now()
): boolean {
  return secondsUntilExpiry(pending, now) <= 0;
}

/** "23 h", "45 min": how long a pending payment has left, for display. */
export function describeTimeLeft(seconds: number): string {
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)} h`;
  return `${Math.max(1, Math.ceil(seconds / 60))} min`;
}
