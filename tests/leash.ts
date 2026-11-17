// Leash end-to-end tests, run against a local validator with `yarn test`.
//
// The tests share one vault and run in order, like the demo in SPEC.md:
// setup -> agent pays -> approval flow -> the chain blocks bad payments -> kill switch.
// The rolling daily window (a new unix day resets the counter) can't be tested here without
// moving the validator clock, so it is unit tested in programs/leash/src/state.rs.

import * as anchor from "@anchor-lang/core";
import { Program, BN, AnchorError } from "@anchor-lang/core";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotent,
  createMint,
  getAccount,
  getAssociatedTokenAddressSync,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { expect } from "chai";
import { Leash } from "../target/types/leash";

// USDC has 6 decimals: usdc(3) = 3_000_000 base units.
const DECIMALS = 6;
const usdc = (amount: number) => new BN(amount * 10 ** DECIMALS);

// Demo policy (same numbers as SPEC.md).
const PER_TX_CAP = usdc(10);
const DAILY_CAP = usdc(25);
const APPROVAL_THRESHOLD = usdc(5);

describe("leash", () => {
  // Use "confirmed" everywhere: "processed" blockhashes are flaky on a fresh local validator.
  const envProvider = anchor.AnchorProvider.env();
  const provider = new anchor.AnchorProvider(
    new anchor.web3.Connection(envProvider.connection.rpcEndpoint, "confirmed"),
    envProvider.wallet,
    { commitment: "confirmed", preflightCommitment: "confirmed" }
  );
  anchor.setProvider(provider);
  const program = anchor.workspace.leash as Program<Leash>;
  const connection = provider.connection;

  // The provider wallet is the vault owner (and pays for test setup).
  const owner = (provider.wallet as anchor.Wallet).payer;
  const agent = Keypair.generate();
  const attacker = Keypair.generate();
  const merchant = Keypair.generate(); // allowlisted
  const unknownMerchant = Keypair.generate(); // never allowlisted

  const [vault] = PublicKey.findProgramAddressSync(
    [Buffer.from("vault"), owner.publicKey.toBuffer()],
    program.programId
  );
  const [merchantEntry] = PublicKey.findProgramAddressSync(
    [Buffer.from("merchant"), vault.toBuffer(), merchant.publicKey.toBuffer()],
    program.programId
  );

  let mint: PublicKey;
  let vaultTokenAccount: PublicKey;
  let ownerTokenAccount: PublicKey;
  let merchantTokenAccount: PublicKey;
  let unknownMerchantTokenAccount: PublicKey;
  let agentTokenAccount: PublicKey;

  // ---------- helpers ----------

  const pendingAddress = (paymentId: BN) =>
    PublicKey.findProgramAddressSync(
      [
        Buffer.from("pending"),
        vault.toBuffer(),
        paymentId.toArrayLike(Buffer, "le", 8),
      ],
      program.programId
    )[0];

  const balance = async (tokenAccount: PublicKey) =>
    new BN((await getAccount(connection, tokenAccount)).amount.toString());

  /**
   * Calls agent_pay the way a real client would: it reads the vault and passes a
   * PendingPayment account only if the amount is above the approval threshold.
   */
  async function agentPay(
    amount: BN,
    opts: {
      signer?: Keypair;
      merchantKey?: PublicKey;
      merchantTokenAccount?: PublicKey;
      memo?: string;
    } = {}
  ) {
    const signer = opts.signer ?? agent;
    const v = await program.account.vault.fetch(vault);
    const pendingPayment = amount.gt(v.approvalThreshold)
      ? pendingAddress(v.nextPaymentId)
      : null;

    return program.methods
      .agentPay(amount, opts.memo ?? "order-1")
      .accountsPartial({
        agent: signer.publicKey,
        vault,
        merchant: opts.merchantKey ?? merchant.publicKey,
        mint,
        merchantTokenAccount: opts.merchantTokenAccount ?? merchantTokenAccount,
        pendingPayment,
        tokenProgram: TOKEN_PROGRAM_ID,
      })
      .signers([signer])
      .rpc({ commitment: "confirmed" });
  }

  /** Asserts that `promise` fails with the given Anchor error name, e.g. "ExceedsDailyCap". */
  async function expectError(promise: Promise<unknown>, errorName: string) {
    let error: unknown;
    try {
      await promise;
    } catch (e) {
      error = e;
    }
    expect(error, `expected ${errorName}, but the transaction succeeded`).to
      .exist;
    if (error instanceof AnchorError) {
      expect(error.error.errorCode.code).to.equal(errorName);
    } else {
      expect(String(error)).to.include(errorName);
    }
  }

  /** Decodes the Anchor events emitted by a confirmed transaction.
   *  The TS client reports event names in camelCase (PaymentExecuted -> "paymentExecuted"). */
  async function eventsOf(signature: string) {
    const tx = await connection.getTransaction(signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    const parser = new anchor.EventParser(program.programId, program.coder);
    return [...parser.parseLogs(tx?.meta?.logMessages ?? [])];
  }

  async function airdrop(to: PublicKey, sol: number) {
    const sig = await connection.requestAirdrop(to, sol * LAMPORTS_PER_SOL);
    await connection.confirmTransaction(
      { signature: sig, ...(await connection.getLatestBlockhash()) },
      "confirmed"
    );
  }

  // ---------- setup: a fake USDC mint and token accounts ----------

  before(async () => {
    // The agent pays rent for PendingPayment accounts; the attacker needs SOL to try things.
    await airdrop(agent.publicKey, 2);
    await airdrop(attacker.publicKey, 2);

    mint = await createMint(connection, owner, owner.publicKey, null, DECIMALS);
    ownerTokenAccount = (
      await getOrCreateAssociatedTokenAccount(
        connection,
        owner,
        mint,
        owner.publicKey
      )
    ).address;
    merchantTokenAccount = (
      await getOrCreateAssociatedTokenAccount(
        connection,
        owner,
        mint,
        merchant.publicKey
      )
    ).address;
    unknownMerchantTokenAccount = (
      await getOrCreateAssociatedTokenAccount(
        connection,
        owner,
        mint,
        unknownMerchant.publicKey
      )
    ).address;
    agentTokenAccount = (
      await getOrCreateAssociatedTokenAccount(
        connection,
        owner,
        mint,
        agent.publicKey
      )
    ).address;
    vaultTokenAccount = getAssociatedTokenAddressSync(mint, vault, true);

    await mintTo(
      connection,
      owner,
      mint,
      ownerTokenAccount,
      owner,
      BigInt(usdc(1000).toString())
    );
  });

  // ---------- 1. setup by the owner ----------

  describe("setup", () => {
    const initAccounts = () => ({
      owner: owner.publicKey,
      agent: agent.publicKey,
      mint,
      tokenProgram: TOKEN_PROGRAM_ID,
    });

    it("rejects an agent that is the owner itself", async () => {
      await expectError(
        program.methods
          .initializeVault(PER_TX_CAP, DAILY_CAP, APPROVAL_THRESHOLD)
          .accountsPartial({ ...initAccounts(), agent: owner.publicKey })
          .rpc(),
        "InvalidAgent"
      );
    });

    it("rejects a per-tx cap above the daily cap", async () => {
      await expectError(
        program.methods
          .initializeVault(usdc(30), DAILY_CAP, APPROVAL_THRESHOLD)
          .accountsPartial(initAccounts())
          .rpc(),
        "InvalidPolicy"
      );
    });

    it("still initializes if an attacker created the vault's token account first", async () => {
      // The vault's token account address is public (ATA of the vault PDA). Creating it
      // early must not lock the owner out of initialize_vault.
      await createAssociatedTokenAccountIdempotent(
        connection,
        attacker,
        mint,
        vault,
        {},
        TOKEN_PROGRAM_ID,
        undefined,
        true // the vault is a PDA, so its key is off the ed25519 curve
      );
      expect(await connection.getAccountInfo(vaultTokenAccount)).to.not.be.null;
    });

    it("initializes the vault with the demo policy", async () => {
      await program.methods
        .initializeVault(PER_TX_CAP, DAILY_CAP, APPROVAL_THRESHOLD)
        .accountsPartial(initAccounts())
        .rpc();

      const v = await program.account.vault.fetch(vault);
      expect(v.owner.toBase58()).to.equal(owner.publicKey.toBase58());
      expect(v.agent.toBase58()).to.equal(agent.publicKey.toBase58());
      expect(v.mint.toBase58()).to.equal(mint.toBase58());
      expect(v.perTxCap.toString()).to.equal(PER_TX_CAP.toString());
      expect(v.dailyCap.toString()).to.equal(DAILY_CAP.toString());
      expect(v.approvalThreshold.toString()).to.equal(
        APPROVAL_THRESHOLD.toString()
      );
      expect(v.paused).to.equal(false);
      expect((await balance(vaultTokenAccount)).toNumber()).to.equal(0);
    });

    it("cannot be initialized a second time", async () => {
      await expectError(
        program.methods
          .initializeVault(PER_TX_CAP, DAILY_CAP, APPROVAL_THRESHOLD)
          .accountsPartial(initAccounts())
          .rpc(),
        "already in use"
      );
    });

    it("deposits 100 USDC", async () => {
      await program.methods
        .deposit(usdc(100))
        .accountsPartial({
          depositor: owner.publicKey,
          vault,
          mint,
          depositorTokenAccount: ownerTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();
      expect((await balance(vaultTokenAccount)).toString()).to.equal(
        usdc(100).toString()
      );
    });

    it("allowlists the merchant", async () => {
      await program.methods
        .addMerchant()
        .accountsPartial({
          owner: owner.publicKey,
          vault,
          merchant: merchant.publicKey,
        })
        .rpc();
      const entry = await program.account.merchantEntry.fetch(merchantEntry);
      expect(entry.merchant.toBase58()).to.equal(merchant.publicKey.toBase58());
    });
  });

  // ---------- 2. happy path ----------

  describe("agent pays", () => {
    it("pays an allowlisted merchant 3 USDC (below the approval threshold)", async () => {
      const before = await balance(merchantTokenAccount);
      const sig = await agentPay(usdc(3), { memo: "gpu-hour-1" });

      expect(
        (await balance(merchantTokenAccount)).sub(before).toString()
      ).to.equal(usdc(3).toString());
      const v = await program.account.vault.fetch(vault);
      expect(v.spentToday.toString()).to.equal(usdc(3).toString());

      const events = await eventsOf(sig);
      const executed = events.find((e) => e.name === "paymentExecuted");
      expect(executed, "PaymentExecuted event").to.exist;
      expect(executed!.data.memo).to.equal("gpu-hour-1");
    });
  });

  // ---------- 3. approval flow ----------

  describe("approval threshold", () => {
    it("turns an 8 USDC payment into a PendingPayment; nothing is paid yet", async () => {
      const before = await balance(merchantTokenAccount);
      const sig = await agentPay(usdc(8), { memo: "gpu-day-pass" });

      const pending = await program.account.pendingPayment.fetch(
        pendingAddress(new BN(0))
      );
      expect(pending.amount.toString()).to.equal(usdc(8).toString());
      expect(pending.merchant.toBase58()).to.equal(
        merchant.publicKey.toBase58()
      );
      expect(pending.memo).to.equal("gpu-day-pass");

      expect((await balance(merchantTokenAccount)).toString()).to.equal(
        before.toString()
      );
      const v = await program.account.vault.fetch(vault);
      expect(v.spentToday.toString()).to.equal(usdc(3).toString());
      expect(v.nextPaymentId.toNumber()).to.equal(1);

      const events = await eventsOf(sig);
      expect(events.map((e) => e.name)).to.include("paymentPending");
    });

    it("does not let the agent approve its own payment", async () => {
      await expectError(
        program.methods
          .approvePayment()
          .accountsPartial({
            owner: agent.publicKey,
            vault,
            agent: agent.publicKey,
            pendingPayment: pendingAddress(new BN(0)),
            mint,
            merchantTokenAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([agent])
          .rpc(),
        "NotOwner"
      );
    });

    it("refuses to pay an approval into an account that is not the merchant's", async () => {
      // Even the owner's approval can only pay the merchant the agent asked to pay.
      await expectError(
        program.methods
          .approvePayment()
          .accountsPartial({
            owner: owner.publicKey,
            vault,
            agent: agent.publicKey,
            pendingPayment: pendingAddress(new BN(0)),
            mint,
            merchantTokenAccount: agentTokenAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc(),
        "MerchantNotAllowed"
      );
    });

    it("pays the merchant when the owner approves, and closes the pending account", async () => {
      const before = await balance(merchantTokenAccount);
      const sig = await program.methods
        .approvePayment()
        .accountsPartial({
          owner: owner.publicKey,
          vault,
          agent: agent.publicKey,
          pendingPayment: pendingAddress(new BN(0)),
          mint,
          merchantTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc({ commitment: "confirmed" });

      expect(
        (await balance(merchantTokenAccount)).sub(before).toString()
      ).to.equal(usdc(8).toString());
      expect(await connection.getAccountInfo(pendingAddress(new BN(0)))).to.be
        .null;
      const v = await program.account.vault.fetch(vault);
      expect(v.spentToday.toString()).to.equal(usdc(11).toString());
      expect((await eventsOf(sig)).map((e) => e.name)).to.include(
        "paymentApproved"
      );
    });

    it("pays nothing when the owner rejects", async () => {
      await agentPay(usdc(6), { memo: "suspicious-upsell" });
      const pending = pendingAddress(new BN(1));
      const before = await balance(merchantTokenAccount);

      const sig = await program.methods
        .rejectPayment()
        .accountsPartial({
          owner: owner.publicKey,
          vault,
          agent: agent.publicKey,
          pendingPayment: pending,
        })
        .rpc({ commitment: "confirmed" });

      expect(await connection.getAccountInfo(pending)).to.be.null;
      expect((await balance(merchantTokenAccount)).toString()).to.equal(
        before.toString()
      );
      const v = await program.account.vault.fetch(vault);
      expect(v.spentToday.toString()).to.equal(usdc(11).toString());
      expect((await eventsOf(sig)).map((e) => e.name)).to.include(
        "paymentRejected"
      );
    });

    it("refuses a payment above the threshold without a pending account", async () => {
      await expectError(
        program.methods
          .agentPay(usdc(6), "no-pending")
          .accountsPartial({
            agent: agent.publicKey,
            vault,
            merchant: merchant.publicKey,
            mint,
            merchantTokenAccount,
            pendingPayment: null,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([agent])
          .rpc(),
        "PendingAccountRequired"
      );
    });
  });

  // ---------- 3b. approvals expire ----------

  // A pending payment the owner never decides on expires (a day on devnet). Test builds use
  // a 20-second lifetime (scripts/test-local.sh sets LEASH_TEST_PENDING_TTL), so these tests
  // can watch it happen; with a normal build the waiting test is skipped.
  describe("expiring approvals", () => {
    const ttl = Number(process.env.LEASH_TEST_PENDING_TTL ?? 0);
    let pending: PublicKey;

    // Anyone can call expire_payment: here the attacker pays the fee and signs.
    const expireAsStranger = async () => {
      const tx = await program.methods
        .expirePayment()
        .accountsPartial({
          vault,
          agent: agent.publicKey,
          pendingPayment: pending,
        })
        .transaction();
      tx.feePayer = attacker.publicKey;
      return sendAndConfirmTransaction(connection, tx, [attacker], {
        commitment: "confirmed",
      });
    };
    const approve = () =>
      program.methods
        .approvePayment()
        .accountsPartial({
          owner: owner.publicKey,
          vault,
          agent: agent.publicKey,
          pendingPayment: pending,
          mint,
          merchantTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

    it("cannot expire a payment that is still waiting for the owner", async () => {
      const v = await program.account.vault.fetch(vault);
      pending = pendingAddress(v.nextPaymentId);
      await agentPay(usdc(6), { memo: "left-waiting" });
      await expectError(expireAsStranger(), "PaymentNotExpired");
    });

    it("refuses to approve an expired payment, and lets anyone close it", async function () {
      if (!ttl) this.skip(); // normal build: the lifetime is a day
      this.timeout((ttl + 30) * 1000);
      await new Promise((r) => setTimeout(r, (ttl + 2) * 1000));

      await expectError(approve(), "PaymentExpired");

      const merchantBefore = await balance(merchantTokenAccount);
      const agentBefore = await connection.getBalance(agent.publicKey);
      const sig = await expireAsStranger();

      // Closed, nothing paid, and the rent went back to the agent who paid for it.
      expect(await connection.getAccountInfo(pending)).to.be.null;
      expect((await balance(merchantTokenAccount)).toString()).to.equal(
        merchantBefore.toString()
      );
      expect(await connection.getBalance(agent.publicKey)).to.be.greaterThan(
        agentBefore
      );
      expect((await eventsOf(sig)).map((e) => e.name)).to.include(
        "paymentExpired"
      );
    });
  });

  // ---------- 4. the chain says no ----------

  describe("rejections", () => {
    it("blocks a payment over the per-transaction cap", async () => {
      await expectError(agentPay(usdc(11)), "ExceedsPerTxCap");
    });

    it("blocks a payment to a merchant that is not allowlisted", async () => {
      await expectError(
        agentPay(usdc(1), {
          merchantKey: unknownMerchant.publicKey,
          merchantTokenAccount: unknownMerchantTokenAccount,
        }),
        "MerchantNotAllowed"
      );
    });

    it("blocks redirecting an allowlisted payment to the agent's own token account", async () => {
      await expectError(
        agentPay(usdc(1), { merchantTokenAccount: agentTokenAccount }),
        "ConstraintTokenOwner"
      );
    });

    it("blocks a zero amount and an oversized memo", async () => {
      await expectError(agentPay(new BN(0)), "InvalidAmount");
      await expectError(
        agentPay(usdc(1), { memo: "x".repeat(65) }),
        "MemoTooLong"
      );
    });

    it("blocks a payment over the daily cap", async () => {
      // 11 USDC spent so far today. 5 + 5 + 4 brings it to exactly 25 (the cap): allowed.
      await agentPay(usdc(5));
      await agentPay(usdc(5));
      await agentPay(usdc(4));
      const v = await program.account.vault.fetch(vault);
      expect(v.spentToday.toString()).to.equal(DAILY_CAP.toString());

      // One more base unit is too much.
      await expectError(agentPay(new BN(1)), "ExceedsDailyCap");
    });

    it("blocks agent_pay signed by anyone other than the agent", async () => {
      await expectError(agentPay(usdc(1), { signer: attacker }), "NotAgent");
      // Not even the owner can use the agent's instruction.
      await expectError(agentPay(usdc(1), { signer: owner }), "NotAgent");
    });

    it("does not let the agent change its own limits, add merchants, or withdraw", async () => {
      await expectError(
        program.methods
          .setPolicy(usdc(1000), usdc(1000), usdc(1000))
          .accountsPartial({ owner: agent.publicKey, vault })
          .signers([agent])
          .rpc(),
        "NotOwner"
      );
      await expectError(
        program.methods
          .addMerchant()
          .accountsPartial({
            owner: agent.publicKey,
            vault,
            merchant: attacker.publicKey,
          })
          .signers([agent])
          .rpc(),
        "NotOwner"
      );
      await expectError(
        program.methods
          .withdraw(usdc(1))
          .accountsPartial({
            owner: agent.publicKey,
            vault,
            mint,
            ownerTokenAccount: agentTokenAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .signers([agent])
          .rpc(),
        "NotOwner"
      );
    });
  });

  // ---------- 5. owner controls and kill switch ----------

  describe("owner controls", () => {
    it("raises the daily cap with set_policy, so the agent can pay again", async () => {
      await expectError(
        program.methods
          .setPolicy(usdc(10), usdc(0), usdc(5))
          .accountsPartial({ owner: owner.publicKey, vault })
          .rpc(),
        "InvalidPolicy"
      );

      await program.methods
        .setPolicy(PER_TX_CAP, usdc(50), APPROVAL_THRESHOLD)
        .accountsPartial({ owner: owner.publicKey, vault })
        .rpc();
      await agentPay(usdc(1));
      const v = await program.account.vault.fetch(vault);
      expect(v.spentToday.toString()).to.equal(usdc(26).toString());
    });

    it("blocks every agent payment while paused (kill switch)", async () => {
      await program.methods
        .pause()
        .accountsPartial({ owner: owner.publicKey, vault })
        .rpc();
      expect((await program.account.vault.fetch(vault)).paused).to.equal(true);

      await expectError(agentPay(usdc(1)), "VaultPaused");
      // The agent cannot turn the kill switch off.
      await expectError(
        program.methods
          .unpause()
          .accountsPartial({ owner: agent.publicKey, vault })
          .signers([agent])
          .rpc(),
        "NotOwner"
      );

      await program.methods
        .unpause()
        .accountsPartial({ owner: owner.publicKey, vault })
        .rpc();
      await agentPay(usdc(1));
    });

    it("rotates a leaked agent key: the old key loses access, the new one works", async () => {
      const newAgent = Keypair.generate();
      const setAgent = (to: PublicKey, signer: Keypair) =>
        program.methods
          .setAgent()
          .accountsPartial({ owner: signer.publicKey, vault, newAgent: to })
          .signers([signer])
          .rpc();

      // The agent cannot hand itself (or anyone) the role, and the owner can't be the agent.
      await expectError(setAgent(attacker.publicKey, agent), "NotOwner");
      await expectError(setAgent(owner.publicKey, owner), "InvalidAgent");

      await setAgent(newAgent.publicKey, owner);
      await expectError(agentPay(usdc(1)), "NotAgent"); // old key: rejected
      await agentPay(usdc(1), { signer: newAgent }); // new key: works

      // Restore the original agent for the remaining tests.
      await setAgent(agent.publicKey, owner);
    });

    it("blocks a merchant again after remove_merchant", async () => {
      await program.methods
        .removeMerchant()
        .accountsPartial({
          owner: owner.publicKey,
          vault,
          merchant: merchant.publicKey,
        })
        .rpc();
      expect(await connection.getAccountInfo(merchantEntry)).to.be.null;
      await expectError(agentPay(usdc(1)), "MerchantNotAllowed");
    });

    it("lets the owner withdraw everything, even while paused", async () => {
      await program.methods
        .pause()
        .accountsPartial({ owner: owner.publicKey, vault })
        .rpc();

      const remaining = await balance(vaultTokenAccount);
      const before = await balance(ownerTokenAccount);
      await program.methods
        .withdraw(remaining)
        .accountsPartial({
          owner: owner.publicKey,
          vault,
          mint,
          ownerTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      expect((await balance(vaultTokenAccount)).toNumber()).to.equal(0);
      expect(
        (await balance(ownerTokenAccount)).sub(before).toString()
      ).to.equal(remaining.toString());
      // 100 deposited - 3 - 8 - 5 - 5 - 4 - 1 - 1 - 1 paid to the merchant = 72 left.
      expect(remaining.toString()).to.equal(usdc(72).toString());
    });
  });
});
