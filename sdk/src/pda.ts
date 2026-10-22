// Addresses of the program's accounts. A PDA is derived from fixed seeds, so anyone can
// compute it without asking the chain. The seeds match SPEC.md.

import { BN } from "@anchor-lang/core";
import { Buffer } from "buffer";
import { PublicKey } from "@solana/web3.js";
import {
  LEASH_PROGRAM_ID,
  MERCHANT_SEED,
  PENDING_SEED,
  VAULT_SEED,
} from "./constants";

/** `["vault", owner]`: one vault per owner wallet. */
export function vaultPda(
  owner: PublicKey,
  programId = LEASH_PROGRAM_ID
): PublicKey {
  return PublicKey.findProgramAddressSync(
    [VAULT_SEED, owner.toBuffer()],
    programId
  )[0];
}

/** `["merchant", vault, merchant]`: exists if and only if the merchant is allowlisted. */
export function merchantEntryPda(
  vault: PublicKey,
  merchant: PublicKey,
  programId = LEASH_PROGRAM_ID
): PublicKey {
  return PublicKey.findProgramAddressSync(
    [MERCHANT_SEED, vault.toBuffer(), merchant.toBuffer()],
    programId
  )[0];
}

/** `["pending", vault, payment_id as u64 little-endian]`. */
export function pendingPaymentPda(
  vault: PublicKey,
  paymentId: BN | number,
  programId = LEASH_PROGRAM_ID
): PublicKey {
  const id = new BN(paymentId).toArrayLike(Buffer, "le", 8);
  return PublicKey.findProgramAddressSync(
    [PENDING_SEED, vault.toBuffer(), id],
    programId
  )[0];
}
