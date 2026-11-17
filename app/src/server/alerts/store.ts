// Where approval-alert subscriptions are kept: one set per vault in Upstash Redis (free tier,
// added from the Vercel Marketplace). Without Upstash configured (local development) they are
// kept in memory, which only lasts while the server process runs.

import "server-only";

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

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token =
  process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

/** Runs one Redis command through Upstash's REST API, e.g. ["SMEMBERS", key]. */
async function redis(command: (string | number)[]): Promise<unknown> {
  const res = await fetch(url!, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(command),
  });
  const json = (await res.json()) as { result?: unknown; error?: string };
  if (!res.ok || json.error)
    throw new Error(`Upstash: ${json.error ?? res.status}`);
  return json.result;
}

const memory = new Map<string, Set<string>>();
const key = (vault: string) => `leash:alerts:${vault}`;

export async function listTargets(vault: string): Promise<AlertTarget[]> {
  const members = url
    ? ((await redis(["SMEMBERS", key(vault)])) as string[])
    : [...(memory.get(vault) ?? [])];
  return members.map((m) => JSON.parse(m) as AlertTarget);
}

export async function addTarget(vault: string, target: AlertTarget) {
  const existing = await listTargets(vault);
  if (existing.length >= MAX_TARGETS_PER_VAULT) {
    throw new Error(`At most ${MAX_TARGETS_PER_VAULT} devices per vault`);
  }
  const member = JSON.stringify(target);
  if (url) await redis(["SADD", key(vault), member]);
  else memory.set(vault, (memory.get(vault) ?? new Set()).add(member));
}

/** Drops a device the push service says is gone (app uninstalled, browser unsubscribed). */
export async function removeTarget(vault: string, target: AlertTarget) {
  const member = JSON.stringify(target);
  if (url) await redis(["SREM", key(vault), member]);
  else memory.get(vault)?.delete(member);
}
