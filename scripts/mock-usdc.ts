// Creates a mock USDC mint on devnet (6 decimals, like USDC) and mints some to a wallet.
// Lets the demo run without waiting on a USDC faucet. The program works with any mint.
//
//   yarn mock-usdc --payer <keypair.json> --to <wallet> --amount 500 [--mint <existing mint>]
//
// Without --mint, a new mint is created with the payer as mint authority. Reuse the printed
// mint address next time so all demo wallets share the same token.

import { readFileSync } from "fs";
import { Connection, Keypair, PublicKey, clusterApiUrl } from "@solana/web3.js";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";
import { parseUsdc, USDC_DECIMALS } from "../sdk/src";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const payerPath = arg("payer");
  const to = arg("to");
  if (!payerPath || !to) {
    console.error(
      "usage: yarn mock-usdc --payer <keypair.json> --to <wallet> [--amount 500] [--mint <mint>]"
    );
    process.exit(1);
  }
  const payer = Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(readFileSync(payerPath, "utf8")))
  );
  const connection = new Connection(
    process.env.RPC_URL ?? clusterApiUrl("devnet"),
    "confirmed"
  );
  const amount = parseUsdc(arg("amount") ?? "500");

  const existing = arg("mint");
  const mint = existing
    ? new PublicKey(existing)
    : await createMint(connection, payer, payer.publicKey, null, USDC_DECIMALS);
  if (!existing) console.log(`Created mock USDC mint: ${mint.toBase58()}`);

  const ata = await getOrCreateAssociatedTokenAccount(
    connection,
    payer,
    mint,
    new PublicKey(to)
  );
  await mintTo(
    connection,
    payer,
    mint,
    ata.address,
    payer,
    BigInt(amount.toString())
  );
  console.log(`Minted ${arg("amount") ?? "500"} mock USDC to ${to}`);
  console.log(`Mint: ${mint.toBase58()}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
