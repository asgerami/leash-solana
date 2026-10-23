// Tests for @leash/sdk, the client used by the dashboard and the agent.
// Uses its own owner wallet, so it does not touch the vault from tests/leash.ts.

import * as anchor from "@anchor-lang/core";
import { Keypair, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { expect } from "chai";
import {
  LeashClient,
  describeError,
  fetchActivity,
  formatUsdc,
  parseUsdc,
} from "../sdk/src";

describe("sdk", () => {
  const rpc = anchor.AnchorProvider.env().connection.rpcEndpoint;
  const connection = new anchor.web3.Connection(rpc, "confirmed");
  const opts = {
    commitment: "confirmed" as const,
    preflightCommitment: "confirmed" as const,
  };

  const owner = Keypair.generate();
  const agent = Keypair.generate();
  const merchant = Keypair.generate();
  const stranger = Keypair.generate();

  // One client per role: each signs as its own wallet.
  const ownerClient = new LeashClient(
    new anchor.AnchorProvider(connection, new anchor.Wallet(owner), opts)
  );
  const agentClient = new LeashClient(
    new anchor.AnchorProvider(connection, new anchor.Wallet(agent), opts)
  );
  const vault = ownerClient.vaultOf(owner.publicKey);
  let mint: PublicKey;

  async function airdrop(to: PublicKey) {
    const sig = await connection.requestAirdrop(to, 2 * LAMPORTS_PER_SOL);
    await connection.confirmTransaction(
      { signature: sig, ...(await connection.getLatestBlockhash()) },
      "confirmed"
    );
  }

  before(async () => {
    await airdrop(owner.publicKey);
    await airdrop(agent.publicKey);
    mint = await createMint(connection, owner, owner.publicKey, null, 6);
    const ownerAta = await getOrCreateAssociatedTokenAccount(
      connection,
      owner,
      mint,
      owner.publicKey
    );
    await mintTo(connection, owner, mint, ownerAta.address, owner, 50_000_000n);

    await ownerClient.initializeVault({
      agent: agent.publicKey,
      mint,
      perTxCap: parseUsdc("10"),
      dailyCap: parseUsdc("25"),
      approvalThreshold: parseUsdc("5"),
    });
    await ownerClient.deposit(vault, parseUsdc("50"));
    await ownerClient.addMerchant(vault, merchant.publicKey);
  });

  it("converts amounts without floating point", () => {
    expect(parseUsdc("12.5").toString()).to.equal("12500000");
    expect(parseUsdc("0.000001").toString()).to.equal("1");
    expect(formatUsdc(parseUsdc("12.5"))).to.equal("12.50");
    expect(formatUsdc(1)).to.equal("0.000001");
    expect(() => parseUsdc("-1")).to.throw();
    expect(() => parseUsdc("1.0000001")).to.throw();
  });

  it("reads the vault, its balance and its merchants", async () => {
    const v = await ownerClient.fetchVault(vault);
    expect(v!.agent.toBase58()).to.equal(agent.publicKey.toBase58());
    expect(formatUsdc(await ownerClient.vaultBalance(vault, v!.mint))).to.equal(
      "50.00"
    );
    const merchants = await ownerClient.fetchMerchants(vault);
    expect(merchants.map((m) => m.account.merchant.toBase58())).to.deep.equal([
      merchant.publicKey.toBase58(),
    ]);
  });

  it("agentPay pays directly below the threshold (creating the merchant's token account)", async () => {
    const result = await agentClient.agentPay({
      vault,
      merchant: merchant.publicKey,
      amount: parseUsdc("2"),
      memo: "sdk-small",
    });
    expect(result.status).to.equal("paid");
  });

  it("agentPay creates a pending payment above the threshold, owner approves it", async () => {
    const result = await agentClient.agentPay({
      vault,
      merchant: merchant.publicKey,
      amount: parseUsdc("7"),
      memo: "sdk-big",
    });
    expect(result.status).to.equal("pending");

    const pending = await ownerClient.fetchPending(vault);
    expect(pending).to.have.length(1);
    expect(pending[0].account.memo).to.equal("sdk-big");

    await ownerClient.approvePayment(vault, pending[0].publicKey);
    expect(await ownerClient.fetchPending(vault)).to.have.length(0);
  });

  it("describes a blocked payment with the Leash error name", async () => {
    try {
      await agentClient.agentPay({
        vault,
        merchant: stranger.publicKey,
        amount: parseUsdc("1"),
        memo: "sdk-blocked",
      });
      expect.fail("payment to an unknown merchant should fail");
    } catch (e) {
      expect(describeError(e)).to.match(/^MerchantNotAllowed \(6005\)/);
    }
  });

  it("rebuilds the history from the chain, including a blocked attempt", async () => {
    // recordOnChain skips simulation, so the blocked attempt lands on-chain as a failed tx.
    let thrown: unknown;
    try {
      await agentClient.agentPay(
        {
          vault,
          merchant: stranger.publicKey,
          amount: parseUsdc("1"),
          memo: "sdk-onchain-block",
        },
        { recordOnChain: true }
      );
    } catch (e) {
      thrown = e;
    }
    expect(describeError(thrown)).to.match(/^MerchantNotAllowed \(6005\)/);

    const activity = await fetchActivity(connection, vault);
    const failed = activity.find(
      (a) => !a.ok && a.args.memo === "sdk-onchain-block"
    );
    expect(failed, "blocked attempt in history").to.exist;
    expect(failed!.instruction).to.equal("agentPay");
    expect(failed!.error!.name).to.equal("MerchantNotAllowed");
    expect(failed!.accounts.merchant.toBase58()).to.equal(
      stranger.publicKey.toBase58()
    );

    const names = activity.flatMap((a) => a.events.map((e) => e.name));
    expect(names).to.include.members([
      "vaultInitialized",
      "deposited",
      "merchantAdded",
      "paymentExecuted",
      "paymentPending",
      "paymentApproved",
    ]);
  });

  it("explains an empty wallet in plain words", async () => {
    // A brand-new wallet with no SOL: the RPC refuses the transaction before it runs.
    const broke = new LeashClient(
      new anchor.AnchorProvider(
        connection,
        new anchor.Wallet(Keypair.generate()),
        opts
      )
    );
    let thrown: unknown;
    try {
      await broke.initializeVault({
        agent: agent.publicKey,
        mint,
        perTxCap: parseUsdc("10"),
        dailyCap: parseUsdc("25"),
        approvalThreshold: parseUsdc("5"),
      });
    } catch (e) {
      thrown = e;
    }
    expect(describeError(thrown)).to.match(/enough devnet SOL/);
  });

  it("explains a deposit larger than the wallet's USDC", async () => {
    // The owner deposited all 50 test USDC in `before`, so this one has nothing to send.
    let thrown: unknown;
    try {
      await ownerClient.deposit(vault, parseUsdc("1"));
    } catch (e) {
      thrown = e;
    }
    expect(describeError(thrown)).to.match(/enough test USDC/);
  });
});
