// Everything the app shows about the connected owner's vault, straight from the chain through
// @leash/sdk. Refreshes every few seconds, and immediately when the vault account changes
// (for example when the agent asks for an approval).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { Buffer } from "buffer";
import { BN, ProgramAccount } from "@anchor-lang/core";
import { PublicKey, Transaction } from "@solana/web3.js";
import { useMobileWallet } from "@wallet-ui/react-native-web3js";
import {
  ActivityItem,
  fetchActivity,
  LeashClient,
  PendingPaymentAccount,
  VaultAccount,
} from "@leash/sdk";
import { MobileWalletAnchorProvider } from "./provider";

const REFRESH_MS = 15_000;
const ACTIVITY_LIMIT = 15;

export interface VaultState {
  vault: VaultAccount;
  balance: BN;
  pending: ProgramAccount<PendingPaymentAccount>[];
  activity: ActivityItem[];
}

// ---------- Falling back to a fresh wallet connection ----------
//
// Before each signature, the wallet library reuses the saved connection ("reauthorize").
// Phantom only allows that for apps it can verify against the website's Digital Asset Links
// (/.well-known/assetlinks.json). When it can't, it refuses, revokes the connection and closes
// the session, so the library's own retry never reaches it. Then we open the wallet once more,
// connect fresh (no saved token, which wallets accept), and make the same request in that
// session. On Phantom this means approving twice: connect, then sign.

/** The wallet calls we make inside one session (Mobile Wallet Adapter, web3.js flavour). */
interface WalletSession {
  authorize(params: {
    chain: string;
    identity: unknown;
  }): Promise<{ accounts: { address: string }[] }>;
  signMessages(params: {
    addresses: string[];
    payloads: Uint8Array[];
  }): Promise<Uint8Array[]>;
  signAndSendTransactions(params: {
    minContextSlot?: number;
    transactions: Transaction[];
  }): Promise<string[]>;
}

/** True when the wallet refused the saved connection (MWA error -1, "authorization failed"). */
function connectionRefused(e: unknown): boolean {
  const err = e as { code?: unknown; message?: unknown } | null;
  return err?.code === -1 || /authoriz/i.test(String(err?.message ?? ""));
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * Waits until the wallet app has closed and Leash is in front again. Opening the wallet while
 * it is still closing the last session makes it drop the new one (it can't tell which app is
 * asking).
 */
async function backInFront(): Promise<void> {
  await sleep(500);
  const deadline = Date.now() + 5_000;
  while (AppState.currentState !== "active" && Date.now() < deadline) {
    await sleep(100);
  }
  await sleep(700);
}

/** Tries the normal way; if the wallet refuses the saved connection, uses a fresh one. */
async function withFallback<T>(
  normal: () => Promise<T>,
  fresh: () => Promise<T>,
  freshOnly: { current: boolean }
): Promise<T> {
  // Once the wallet has refused, skip straight to a fresh connection.
  if (freshOnly.current) return fresh();
  try {
    return await normal();
  } catch (e) {
    if (!connectionRefused(e)) throw e;
    freshOnly.current = true;
    await backInFront();
    return fresh();
  }
}

export function useLeash() {
  const wallet = useMobileWallet();
  const { connection, account } = wallet;
  const owner: PublicKey | null = account?.publicKey ?? null;
  const ownerKey = owner?.toBase58() ?? null;

  // The wallet, kept in a ref so the client is not rebuilt on every render.
  const walletRef = useRef(wallet);
  useEffect(() => {
    walletRef.current = wallet;
  }, [wallet]);

  // Set once the wallet has refused the saved connection (see withFallback). A new
  // connection (another owner) tries the normal way again.
  const freshOnly = useRef(false);
  useEffect(() => {
    freshOnly.current = false;
  }, [ownerKey]);

  /** Opens the wallet, connects fresh, checks it is the same owner, then runs `work`. */
  const freshSession = useCallback(
    async <T>(
      work: (session: WalletSession, address: string) => Promise<T>
    ): Promise<T> => {
      const w = walletRef.current;
      let result: { value: T } | undefined;
      await w.connectAnd(async (api) => {
        const session = api as unknown as WalletSession;
        const auth = await session.authorize({
          chain: w.chain,
          identity: w.identity,
        });
        const address = auth.accounts[0]?.address; // base64, as the wallet expects it back
        const signer = address
          ? new PublicKey(Buffer.from(address, "base64"))
          : null;
        if (!signer || (ownerKey && signer.toBase58() !== ownerKey)) {
          throw new Error(
            "Pick the same account in your wallet as the one connected to Leash"
          );
        }
        result = { value: await work(session, address!) };
      });
      if (!result) throw new Error("The wallet closed before finishing");
      return result.value;
    },
    [ownerKey]
  );

  // A Leash client that signs with the phone's wallet app (the owner). The wallet signs and
  // sends; given one transaction it returns one signature.
  const client = useMemo(
    () =>
      ownerKey
        ? new LeashClient(
            new MobileWalletAnchorProvider(
              connection,
              new PublicKey(ownerKey),
              (tx, minContextSlot) =>
                withFallback(
                  () =>
                    walletRef.current.signAndSendTransactions(
                      tx,
                      minContextSlot
                    ),
                  async () =>
                    freshSession(
                      async (session) =>
                        (
                          await session.signAndSendTransactions({
                            minContextSlot,
                            transactions: [tx],
                          })
                        )[0]
                    ),
                  freshOnly
                )
            )
          )
        : null,
    [connection, ownerKey, freshSession]
  );
  const vaultAddress = useMemo(
    () => (client && ownerKey ? client.vaultOf(new PublicKey(ownerKey)) : null),
    [client, ownerKey]
  );

  // Loaded data remembers which vault it belongs to, so switching wallets never shows the
  // previous wallet's vault. undefined = loading, null = this wallet has no vault yet.
  const [loaded, setLoaded] = useState<{
    vault: string;
    state: VaultState | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!client || !vaultAddress) return;
    const key = vaultAddress.toBase58();
    let step = "vault";
    try {
      const vault = await client.fetchVault(vaultAddress);
      step = "balance, pending or activity";
      if (!vault) {
        setLoaded({ vault: key, state: null });
        return;
      }
      // The vault is there: show it even if one of the other reads fails (free RPCs fail
      // now and then). A failed part keeps its last good value and the error is shown.
      const [balance, pending, activity] = await Promise.allSettled([
        client.vaultBalance(vaultAddress, vault.mint),
        client.fetchPending(vaultAddress),
        fetchActivity(connection, vaultAddress, ACTIVITY_LIMIT),
      ]);
      const failed = [balance, pending, activity].find(
        (r): r is PromiseRejectedResult => r.status === "rejected"
      );
      setLoaded((prev) => {
        const last = prev?.vault === key ? prev.state : null;
        return {
          vault: key,
          state: {
            vault,
            balance:
              balance.status === "fulfilled"
                ? balance.value
                : last?.balance ?? new BN(0),
            pending:
              pending.status === "fulfilled" ? pending.value : last?.pending ?? [],
            activity:
              activity.status === "fulfilled"
                ? activity.value
                : last?.activity ?? [],
          },
        };
      });
      if (failed) {
        step = ["balance", "pending", "activity"][
          [balance, pending, activity].indexOf(failed)
        ];
        throw failed.reason;
      }
      setError(null);
    } catch (e) {
      // Keep showing the last good data; the message also goes to the device log.
      const message = String((e as Error)?.message ?? e);
      console.warn(`Leash refresh failed (${step}):`, message, (e as Error)?.stack);
      setError(message);
    }
  }, [client, connection, vaultAddress]);

  // Refresh now, every REFRESH_MS, and whenever the vault account changes on-chain.
  useEffect(() => {
    if (!vaultAddress) return;
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    const subscription = connection.onAccountChange(
      vaultAddress,
      () => refresh(),
      { commitment: "confirmed" }
    );
    return () => {
      clearInterval(timer);
      connection.removeAccountChangeListener(subscription);
    };
  }, [connection, refresh, vaultAddress]);

  const state =
    loaded && vaultAddress && loaded.vault === vaultAddress.toBase58()
      ? loaded.state
      : undefined;

  return {
    owner,
    client,
    vaultAddress,
    state,
    error,
    refresh,
    connect: wallet.connect,
    disconnect: async () => {
      freshOnly.current = false;
      await wallet.disconnect();
    },
    /** Signs a message with the owner's wallet; returns what the wallet sends back. */
    signMessage: (message: Uint8Array) =>
      withFallback(
        () => walletRef.current.signMessages(message),
        () =>
          freshSession(
            async (session, address) =>
              (
                await session.signMessages({
                  addresses: [address],
                  payloads: [message],
                })
              )[0]
          ),
        freshOnly
      ),
  };
}

export type Leash = ReturnType<typeof useLeash>;
