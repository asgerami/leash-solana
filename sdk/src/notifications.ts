// Approval alerts: the message an owner signs to get push notifications on a device.
// The web dashboard and the Android app build it; the server checks the signature, so only a
// vault's owner can ask for its alerts, and only for the device named in the message.

import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
import { PublicKey } from "@solana/web3.js";

/** A short, stable id for a push token or web push endpoint (it never leaves as plain text). */
export function deviceId(token: string): string {
  return bytesToHex(sha256(new TextEncoder().encode(token))).slice(0, 16);
}

/** The exact text the owner's wallet signs to turn on alerts for one device. */
export function alertsConsentMessage(vault: PublicKey, device: string): string {
  return `Leash: send approval alerts for vault ${vault.toBase58()} to device ${device}.`;
}
