// Sends one approval alert to every device that asked for it.
//
// - Android app: Firebase Cloud Messaging (HTTP v1 API), authorized with a Firebase service
//   account (env FIREBASE_SERVICE_ACCOUNT: the JSON key file's contents).
// - Browsers: standard web push, signed with VAPID keys (env NEXT_PUBLIC_VAPID_PUBLIC_KEY and
//   VAPID_PRIVATE_KEY).
// A device the push service reports as gone is removed from the list.

import "server-only";
import { createSign } from "crypto";
import webpush from "web-push";
import { AlertTarget, listTargets, removeTarget } from "./store";

export interface Alert {
  title: string;
  body: string;
  /** Opened when the notification is tapped (browsers). */
  url: string;
  /** Alerts with the same tag replace each other on a device instead of stacking up. */
  tag?: string;
}

export interface SendResult {
  sent: number;
  failed: number;
  /** Devices skipped because their channel isn't configured on this deployment. */
  skipped: number;
}

export async function sendAlert(
  vault: string,
  alert: Alert
): Promise<SendResult> {
  const result: SendResult = { sent: 0, failed: 0, skipped: 0 };
  for (const target of await listTargets(vault)) {
    try {
      const outcome =
        target.kind === "fcm"
          ? await sendFcm(target.token, alert)
          : await sendWebPush(target, alert);
      if (outcome === "gone") await removeTarget(vault, target);
      result[
        outcome === "sent"
          ? "sent"
          : outcome === "skipped"
          ? "skipped"
          : "failed"
      ]++;
    } catch (e) {
      console.error("alert failed", (e as Error).message);
      result.failed++;
    }
  }
  return result;
}

type Outcome = "sent" | "gone" | "skipped";

// ---------- Firebase Cloud Messaging (Android app) ----------

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  return raw ? (JSON.parse(raw) as ServiceAccount) : null;
}

const base64url = (data: string | Buffer) =>
  Buffer.from(data).toString("base64url");

let cachedToken: { value: string; expires: number } | null = null;

/** An OAuth access token for FCM: a JWT signed with the service account's key, exchanged at Google. */
async function fcmAccessToken(account: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.expires > Date.now() + 60_000) {
    return cachedToken.value;
  }
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    })
  );
  const signature = createSign("RSA-SHA256")
    .update(`${header}.${claims}`)
    .sign(account.private_key);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${base64url(signature)}`,
    }),
  });
  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!json.access_token)
    throw new Error(`Google OAuth failed (${res.status})`);
  cachedToken = {
    value: json.access_token,
    expires: Date.now() + (json.expires_in ?? 3600) * 1000,
  };
  return json.access_token;
}

async function sendFcm(deviceToken: string, alert: Alert): Promise<Outcome> {
  const account = serviceAccount();
  if (!account) return "skipped";
  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await fcmAccessToken(account)}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token: deviceToken,
          notification: { title: alert.title, body: alert.body },
          android: {
            priority: "high",
            notification: { channel_id: "approvals", tag: alert.tag },
          },
        },
      }),
    }
  );
  if (res.ok) return "sent";
  // 404 UNREGISTERED: the app was uninstalled or the token rotated.
  if (res.status === 404) return "gone";
  throw new Error(`FCM ${res.status}: ${await res.text()}`);
}

// ---------- Web push (browsers) ----------

let vapidReady = false;

async function sendWebPush(
  target: Extract<AlertTarget, { kind: "web" }>,
  alert: Alert
): Promise<Outcome> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return "skipped";
  if (!vapidReady) {
    webpush.setVapidDetails(
      "https://leash-solana.vercel.app",
      publicKey,
      privateKey
    );
    vapidReady = true;
  }
  try {
    await webpush.sendNotification(target.subscription, JSON.stringify(alert));
    return "sent";
  } catch (e) {
    // 404 / 410: the browser unsubscribed.
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) return "gone";
    throw e;
  }
}
