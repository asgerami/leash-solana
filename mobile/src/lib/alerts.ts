// Approval alerts on the phone: the server pushes a notification (through Firebase Cloud
// Messaging) when the agent asks for approval. Turning them on asks for permission, gets this
// phone's push token, and has the owner's wallet sign the consent message, so the server knows
// the vault's owner asked for alerts on this device.

import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { PublicKey } from "@solana/web3.js";
import { utils } from "@anchor-lang/core";
import { alertsConsentMessage, deviceId, vaultPda } from "@leash/sdk";
import { WEB_URL } from "./config";

// Show alerts even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Wallets return a signed message as the message with the 64-byte signature appended (some
 * return the signature alone). This returns just the signature.
 */
function signatureOf(message: Uint8Array, signed: Uint8Array): Uint8Array {
  if (signed.length === 64) return signed;
  if (signed.length === message.length + 64)
    return signed.slice(message.length);
  throw new Error("The wallet returned an unexpected signature");
}

export async function turnOnAlerts(
  owner: PublicKey,
  signMessage: (message: Uint8Array) => Promise<Uint8Array>
): Promise<void> {
  // Android shows our alerts on their own, high-priority channel (the server targets it).
  await Notifications.setNotificationChannelAsync("approvals", {
    name: "Approval requests",
    importance: Notifications.AndroidImportance.HIGH,
  });
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") {
    throw new Error("Notifications are off for Leash in your phone's settings");
  }

  let token: string;
  try {
    token = (await Notifications.getDevicePushTokenAsync()).data as string;
  } catch {
    // The build has no Firebase config (google-services.json), so there is no push token.
    throw new Error("This build of the app can't receive push alerts yet");
  }

  const message = new TextEncoder().encode(
    alertsConsentMessage(vaultPda(owner), deviceId(token))
  );
  const signature = signatureOf(message, await signMessage(message));

  const res = await fetch(`${WEB_URL}/api/alerts/subscribe`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      owner: owner.toBase58(),
      target: { kind: "fcm", token },
      signature: utils.bytes.bs58.encode(signature),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  await AsyncStorage.setItem(alertsKey(owner), "on");
}

// The phone remembers that it signed up, so the app can show "Alerts on" next time.
const alertsKey = (owner: PublicKey) => `leash.alerts.${owner.toBase58()}`;

/** Whether this phone has signed up for this owner's alerts. */
export async function alertsAreOn(owner: PublicKey): Promise<boolean> {
  return (await AsyncStorage.getItem(alertsKey(owner))) === "on";
}
