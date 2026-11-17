// POST /api/alerts/subscribe { owner, target, signature }
// Turns on approval alerts for the owner's vault on one device (an Android app's FCM token or a
// browser's web push subscription). `signature` is the owner's wallet signature of
// alertsConsentMessage(vault, deviceId(token)), so only the owner can sign a device up.

import { createPublicKey, verify } from "crypto";
import { utils } from "@anchor-lang/core";
import { alertsConsentMessage, deviceId, vaultPda } from "@leash/sdk";
import { connection } from "@/server/demo-agent";
import { parseKey, rateLimited } from "@/server/http";
import { addTarget, AlertTarget } from "@/server/alerts/store";

/** Checks an ed25519 signature (what Solana wallets produce) with Node's crypto. */
function signedBy(owner: Uint8Array, message: string, signature: Uint8Array) {
  // An ed25519 public key in SPKI form: a fixed 12-byte header, then the 32-byte key.
  const spki = Buffer.concat([
    Buffer.from("302a300506032b6570032100", "hex"),
    Buffer.from(owner),
  ]);
  const key = createPublicKey({ key: spki, format: "der", type: "spki" });
  return verify(null, Buffer.from(message), key, Buffer.from(signature));
}

/** Accepts only the two shapes we send to, with nothing extra stored. */
function parseTarget(value: unknown): AlertTarget | null {
  const t = value as {
    kind?: string;
    token?: unknown;
    subscription?: {
      endpoint?: unknown;
      keys?: { p256dh?: unknown; auth?: unknown };
    };
  };
  if (
    t?.kind === "fcm" &&
    typeof t.token === "string" &&
    t.token.length < 512
  ) {
    return { kind: "fcm", token: t.token };
  }
  const s = t?.subscription;
  if (
    t?.kind === "web" &&
    typeof s?.endpoint === "string" &&
    s.endpoint.startsWith("https://") &&
    typeof s.keys?.p256dh === "string" &&
    typeof s.keys?.auth === "string"
  ) {
    return {
      kind: "web",
      subscription: {
        endpoint: s.endpoint,
        keys: { p256dh: s.keys.p256dh, auth: s.keys.auth },
      },
    };
  }
  return null;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const owner = parseKey(body.owner);
  const target = parseTarget(body.target);
  if (!owner || !target || typeof body.signature !== "string") {
    return Response.json(
      { error: "Pass owner, target and signature" },
      { status: 400 }
    );
  }
  if (rateLimited(`alerts:${owner.toBase58()}`, 10, 60 * 60_000)) {
    return Response.json(
      { error: "Too many requests, try later" },
      { status: 429 }
    );
  }

  const vault = vaultPda(owner);
  const device = deviceId(
    target.kind === "fcm" ? target.token : target.subscription.endpoint
  );
  let signature: Uint8Array;
  try {
    signature = utils.bytes.bs58.decode(body.signature);
  } catch {
    return Response.json({ error: "Bad signature" }, { status: 400 });
  }
  if (
    !signedBy(owner.toBytes(), alertsConsentMessage(vault, device), signature)
  ) {
    return Response.json(
      { error: "The signature must come from the vault's owner" },
      { status: 403 }
    );
  }
  if (!(await connection().getAccountInfo(vault))) {
    return Response.json(
      { error: "This wallet has no vault yet" },
      { status: 404 }
    );
  }

  try {
    await addTarget(vault.toBase58(), target);
    return Response.json({ ok: true, device });
  } catch (e) {
    return Response.json(
      { error: String((e as Error).message) },
      { status: 400 }
    );
  }
}
