// Sets up a demo vault from the command line (instead of clicking through the dashboard):
// creates the vault for the agent key with the demo policy, deposits, and allowlists the merchant.
//
//   OWNER_KEYPAIR=~/.config/solana/id.json MINT=<usdc mint> yarn agent:setup [deposit=100]
//
// The owner keypair must hold SOL and the mint's tokens (see `yarn mock-usdc`).

import { AnchorProvider, Wallet } from "@anchor-lang/core";
import { LeashClient, parseUsdc, formatUsdc } from "@leash/sdk";
import { PublicKey } from "@solana/web3.js";
import {
  AGENT_KEY_PATH,
  MERCHANT_KEY_PATH,
  connection,
  loadKeypair,
} from "./config";

async function main() {
  const ownerPath = process.env.OWNER_KEYPAIR?.replace(
    /^~/,
    process.env.HOME ?? ""
  );
  if (!ownerPath || !process.env.MINT) {
    throw new Error(
      "Set OWNER_KEYPAIR (path to the owner's keypair file) and MINT (token mint)."
    );
  }
  const owner = loadKeypair(ownerPath);
  const mint = new PublicKey(process.env.MINT);
  const agent = loadKeypair(AGENT_KEY_PATH).publicKey;
  const merchant = loadKeypair(MERCHANT_KEY_PATH).publicKey;
  const deposit = parseUsdc(process.argv[2] ?? "100");

  const leash = new LeashClient(
    new AnchorProvider(connection(), new Wallet(owner), {
      commitment: "confirmed",
    })
  );
  const vault = leash.vaultOf(owner.publicKey);

  if (!(await leash.fetchVault(vault))) {
    // Demo policy from SPEC.md: 10 per payment, 25 per day, approval above 5.
    await leash.initializeVault({
      agent,
      mint,
      perTxCap: parseUsdc("10"),
      dailyCap: parseUsdc("25"),
      approvalThreshold: parseUsdc("5"),
    });
    console.log(`Created vault ${vault.toBase58()}`);
  }
  await leash.deposit(vault, deposit);
  console.log(`Deposited ${formatUsdc(deposit)}`);

  const allowed = await leash.fetchMerchants(vault);
  if (!allowed.some((m) => m.account.merchant.equals(merchant))) {
    await leash.addMerchant(vault, merchant);
    console.log(`Allowlisted merchant ${merchant.toBase58()}`);
  }
  console.log(`\nexport LEASH_OWNER=${owner.publicKey.toBase58()}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
