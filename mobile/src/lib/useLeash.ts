// Everything the app shows about the connected owner's vault, straight from the chain through
// @leash/sdk. Refreshes every few seconds, and immediately when the vault account changes
// (for example when the agent asks for an approval).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BN, ProgramAccount } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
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

export function useLeash() {
  const wallet = useMobileWallet();
  const { connection, account } = wallet;
  const owner: PublicKey | null = account?.publicKey ?? null;
  const ownerKey = owner?.toBase58() ?? null;

  // The wallet's signAndSendTransactions, kept in a ref so the client is not rebuilt on
  // every render. (Given one transaction, it returns one signature.)
  const signAndSend = useRef(wallet.signAndSendTransactions);
  useEffect(() => {
    signAndSend.current = wallet.signAndSendTransactions;
  }, [wallet.signAndSendTransactions]);

  // A Leash client that signs with the phone's wallet app (the owner).
  const client = useMemo(
    () =>
      ownerKey
        ? new LeashClient(
            new MobileWalletAnchorProvider(
              connection,
              new PublicKey(ownerKey),
              (tx, minContextSlot) => signAndSend.current(tx, minContextSlot)
            )
          )
        : null,
    [connection, ownerKey]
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
    disconnect: wallet.disconnect,
    /** Signs a message with the owner's wallet; returns what the wallet sends back. */
    signMessage: (message: Uint8Array) => wallet.signMessages(message),
  };
}

export type Leash = ReturnType<typeof useLeash>;
