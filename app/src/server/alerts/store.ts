// Where approval-alert sign-ups are kept: the `alert_targets` table in Supabase (free tier;
// create it with supabase/alerts.sql). The server talks to Supabase's REST API with the
// service role key, which only it has. Without Supabase configured (local development) they
// are kept in memory, which only lasts while the server process runs.

import "server-only";
import { deviceId } from "@leash/sdk";

/** One device to notify: an Android app (FCM token) or a browser (web push subscription). */
export type AlertTarget =
  | { kind: "fcm"; token: string }
  | { kind: "web"; subscription: WebPushSubscription };

export interface WebPushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

/** At most this many devices per vault, so the list can't be stuffed. */
export const MAX_TARGETS_PER_VAULT = 10;

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const useSupabase = !!(url && serviceKey);

/** The device a target is for (the table's key, together with the vault). */
const deviceOf = (t: AlertTarget) =>
  deviceId(t.kind === "fcm" ? t.token : t.subscription.endpoint);

/** One request to the alert_targets table through Supabase's REST API. */
async function table(
  method: "GET" | "POST" | "DELETE",
  query: string,
  body?: unknown,
  prefer?: string
): Promise<unknown> {
  const res = await fetch(`${url}/rest/v1/alert_targets?${query}`, {
    method,
    headers: {
      apikey: serviceKey!,
      // Legacy service_role keys are JWTs and also go in Authorization; the newer secret keys
      // (sb_secret_...) only go in apikey.
      ...(serviceKey!.startsWith("eyJ")
        ? { Authorization: `Bearer ${serviceKey}` }
        : {}),
      "content-type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return method === "GET" ? res.json() : null;
}

const memory = new Map<string, Map<string, AlertTarget>>();
const eq = (value: string) => `eq.${encodeURIComponent(value)}`;

export async function listTargets(vault: string): Promise<AlertTarget[]> {
  if (!useSupabase) return [...(memory.get(vault)?.values() ?? [])];
  const rows = (await table("GET", `vault=${eq(vault)}&select=target`)) as {
    target: AlertTarget;
  }[];
  return rows.map((r) => r.target);
}

export async function addTarget(vault: string, target: AlertTarget) {
  const device = deviceOf(target);
  const existing = await listTargets(vault);
  const known = existing.some((t) => deviceOf(t) === device);
  if (!known && existing.length >= MAX_TARGETS_PER_VAULT) {
    throw new Error(`At most ${MAX_TARGETS_PER_VAULT} devices per vault`);
  }
  if (!useSupabase) {
    memory.set(vault, (memory.get(vault) ?? new Map()).set(device, target));
    return;
  }
  // Insert, or replace the same device's row (e.g. a renewed web push subscription).
  await table(
    "POST",
    "on_conflict=vault,device",
    { vault, device, target },
    "resolution=merge-duplicates"
  );
}

/** Drops a device the push service says is gone (app uninstalled, browser unsubscribed). */
export async function removeTarget(vault: string, target: AlertTarget) {
  const device = deviceOf(target);
  if (!useSupabase) {
    memory.get(vault)?.delete(device);
    return;
  }
  await table("DELETE", `vault=${eq(vault)}&device=${eq(device)}`);
}
