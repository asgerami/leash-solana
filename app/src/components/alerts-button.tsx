"use client";

// Turns on approval alerts in this browser: asks for permission, subscribes to web push, has
// the owner's wallet sign the consent message, and registers the device with our server.
// When the agent asks for approval, the server pushes a notification (even if the tab is closed).

import { useState } from "react";
import { BellRing } from "lucide-react";
import { utils } from "@anchor-lang/core";
import { useWallet } from "@solana/wallet-adapter-react";
import { alertsConsentMessage, deviceId, vaultPda } from "@leash/sdk";
import type { ActionProps } from "./types";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

/** Web push wants the VAPID key as bytes; it is published as URL-safe base64. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

const storageKey = (owner: string) => `leash:alerts:${owner}`;

function remembered(owner: string): boolean {
  try {
    return localStorage.getItem(storageKey(owner)) === "on";
  } catch {
    return false;
  }
}

export function AlertsButton({
  notify,
  fail,
}: Pick<ActionProps, "notify" | "fail">) {
  const { publicKey, signMessage } = useWallet();
  const owner = publicKey?.toBase58() ?? "";
  const [state, setState] = useState<"idle" | "busy" | "on">(() =>
    owner && remembered(owner) ? "on" : "idle"
  );

  const supported =
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    !!VAPID_PUBLIC_KEY;
  if (!supported || !publicKey || !signMessage) return null;

  async function turnOn() {
    setState("busy");
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        throw new Error(
          "Notifications are blocked for this site in your browser"
        );
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const subscription = (
        await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(VAPID_PUBLIC_KEY!),
        })
      ).toJSON();

      // Proves to the server that the vault's owner asked for alerts on this device.
      const message = alertsConsentMessage(
        vaultPda(publicKey!),
        deviceId(subscription.endpoint!)
      );
      const signature = await signMessage!(new TextEncoder().encode(message));

      const res = await fetch("/api/alerts/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          owner,
          target: { kind: "web", subscription },
          signature: utils.bytes.bs58.encode(signature),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);

      try {
        localStorage.setItem(storageKey(owner), "on");
      } catch {}
      setState("on");
      notify(
        "Alerts on: this browser will tell you when your agent asks for approval"
      );
    } catch (e) {
      setState("idle");
      fail(`Could not turn on alerts: ${(e as Error).message}`);
    }
  }

  if (state === "on") {
    return (
      <p className="mt-3 inline-flex items-center gap-1.5 text-[12px] text-ink-3">
        <BellRing className="h-3.5 w-3.5" /> Alerts are on in this browser
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={turnOn}
      disabled={state === "busy"}
      className="mt-3 inline-flex items-center gap-1.5 text-[12px] text-ink-3 underline-offset-2 hover:text-ink hover:underline disabled:opacity-50"
    >
      <BellRing className="h-3.5 w-3.5" />
      {state === "busy"
        ? "Turning on alerts…"
        : "Get an alert on this device when your agent asks"}
    </button>
  );
}
