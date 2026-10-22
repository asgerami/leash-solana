// Configuration for the agent and the mock merchant, from environment variables.
// Keys live in agent/.keys/ (git-ignored), created by `yarn agent:keygen`.

import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { AnchorProvider, Wallet } from "@anchor-lang/core";
import { clusterApiUrl, Connection, Keypair, PublicKey } from "@solana/web3.js";
import { LeashClient } from "@leash/sdk";

export const KEYS_DIR = join(__dirname, "..", ".keys");
export const AGENT_KEY_PATH = join(KEYS_DIR, "agent.json");
export const MERCHANT_KEY_PATH = join(KEYS_DIR, "merchant.json");
export const ATTACKER_KEY_PATH = join(KEYS_DIR, "attacker.json");

export const RPC_URL = process.env.RPC_URL || clusterApiUrl("devnet");
export const MERCHANT_PORT = Number(process.env.MERCHANT_PORT || 4021);
export const MERCHANT_URL =
  process.env.MERCHANT_URL || `http://localhost:${MERCHANT_PORT}`;

export function connection(): Connection {
  return new Connection(RPC_URL, "confirmed");
}

export function loadKeypair(path: string): Keypair {
  if (!existsSync(path)) {
    throw new Error(`Missing ${path}. Run \`yarn agent:keygen\` first.`);
  }
  return Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(readFileSync(path, "utf8")))
  );
}

/** The vault the agent spends from: derived from the owner's wallet (LEASH_OWNER). */
export function vaultFromEnv(client: LeashClient): PublicKey {
  const owner = process.env.LEASH_OWNER;
  if (!owner) {
    throw new Error(
      "Set LEASH_OWNER to the wallet address that owns the vault (the dashboard wallet)."
    );
  }
  return client.vaultOf(new PublicKey(owner));
}

/** A Leash client that signs as the agent key. It can only call agent_pay. */
export function agentClient(): LeashClient {
  const wallet = new Wallet(loadKeypair(AGENT_KEY_PATH));
  return new LeashClient(
    new AnchorProvider(connection(), wallet, { commitment: "confirmed" })
  );
}
