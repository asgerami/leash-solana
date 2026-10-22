// Creates the demo keys (once): the agent, the merchant, and an "attacker" wallet used by the
// prompt-injection trap. Prints what to do next.

import { existsSync, mkdirSync, writeFileSync } from "fs";
import { Keypair } from "@solana/web3.js";
import {
  AGENT_KEY_PATH,
  ATTACKER_KEY_PATH,
  KEYS_DIR,
  MERCHANT_KEY_PATH,
  loadKeypair,
} from "./config";

function ensureKey(path: string): Keypair {
  if (!existsSync(path)) {
    writeFileSync(
      path,
      JSON.stringify(Array.from(Keypair.generate().secretKey)),
      { mode: 0o600 }
    );
  }
  return loadKeypair(path);
}

mkdirSync(KEYS_DIR, { recursive: true });
const agent = ensureKey(AGENT_KEY_PATH);
const merchant = ensureKey(MERCHANT_KEY_PATH);
const attacker = ensureKey(ATTACKER_KEY_PATH);

console.log(`Keys in ${KEYS_DIR} (git-ignored)

  Agent     ${agent.publicKey.toBase58()}
  Merchant  ${merchant.publicKey.toBase58()}
  Attacker  ${attacker.publicKey.toBase58()}  (never allowlist this one)

Next:
  1. Send the agent ~0.05 devnet SOL for fees: solana transfer ${agent.publicKey.toBase58()} 0.05 -u devnet
  2. In the dashboard: create a vault with the agent key above, deposit USDC,
     and allow the merchant address.
  3. export LEASH_OWNER=<your dashboard wallet address>
  4. yarn merchant        (in one terminal)
     yarn agent:demo      (in another)`);
