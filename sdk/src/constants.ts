import { Buffer } from "buffer";
import { PublicKey } from "@solana/web3.js";
import idl from "./idl/leash.json";

/** The Leash program id (same on localnet and devnet). */
export const LEASH_PROGRAM_ID = new PublicKey(idl.address);

/** Circle's devnet USDC mint. Get some at https://faucet.circle.com (choose Solana Devnet). */
export const DEVNET_USDC_MINT = new PublicKey(
  "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"
);

/** USDC (and the mock USDC used in demos) has 6 decimals. */
export const USDC_DECIMALS = 6;

// PDA seed prefixes. Must match programs/leash/src/constants.rs.
export const VAULT_SEED = Buffer.from("vault");
export const MERCHANT_SEED = Buffer.from("merchant");
export const PENDING_SEED = Buffer.from("pending");

/** Longest memo the program accepts, in bytes. */
export const MAX_MEMO_LEN = 64;

/**
 * How long a payment can wait for the owner's approval, in seconds (a day). After that it
 * can't be approved and anyone may close it. Must match PENDING_TTL_SECONDS in
 * programs/leash/src/constants.rs (normal build).
 */
export const PENDING_TTL_SECONDS = 86_400;
