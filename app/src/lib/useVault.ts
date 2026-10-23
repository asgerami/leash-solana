"use client";

// Loads everything the dashboard shows about the connected owner's vault, and refreshes it
// every few seconds. All data comes straight from the chain through @leash/sdk.

import { useCallback, useMemo, useState } from "react";
import { AnchorProvider, BN, ProgramAccount } from "@anchor-lang/core";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import {
  ActivityItem,
  fetchActivity,
  LeashClient,
  MerchantEntryAccount,
  PendingPaymentAccount,
  VaultAccount,
} from "@leash/sdk";
import { usePolling } from "./usePolling";

// Free public RPCs rate-limit hard (HTTP 429), so refresh gently. Actions refresh immediately.
const REFRESH_MS = 15_000;
// How many recent vault transactions the activity feed shows.
const ACTIVITY_LIMIT = 25;

export interface VaultState {
  vault: VaultAccount;
  balance: BN;
  ownerBalance: BN;
  agentSol: number;
  merchants: ProgramAccount<MerchantEntryAccount>[];
  pending: ProgramAccount<PendingPaymentAccount>[];
  activity: ActivityItem[];
}

export function useVault() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();

  // A client that signs with the connected browser wallet (the owner).
  const client = useMemo(
    () =>
      wallet
        ? new LeashClient(
            new AnchorProvider(connection, wallet, { commitment: "confirmed" })
          )
        : null,
    [connection, wallet]
  );
  const vaultAddress: PublicKey | null = useMemo(
    () => (client && wallet ? client.vaultOf(wallet.publicKey) : null),
    [client, wallet]
  );

  // Loaded data remembers which vault it belongs to, so switching wallets never shows the
  // previous wallet's vault.
  const [loaded, setLoaded] = useState<{
    vault: string;
    state: VaultState | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!client || !vaultAddress || !wallet) return;
    const key = vaultAddress.toBase58();
    try {
      const vault = await client.fetchVault(vaultAddress);
      if (!vault) {
        setLoaded({ vault: key, state: null });
        return;
      }
      const [
        balance,
        ownerBalance,
        agentLamports,
        merchants,
        pending,
        activity,
      ] = await Promise.all([
        client.vaultBalance(vaultAddress, vault.mint),
        client.tokenBalance(wallet.publicKey, vault.mint),
        connection.getBalance(vault.agent),
        client.fetchMerchants(vaultAddress),
        client.fetchPending(vaultAddress),
        fetchActivity(connection, vaultAddress, ACTIVITY_LIMIT),
      ]);
      setLoaded({
        vault: key,
        state: {
          vault,
          balance,
          ownerBalance,
          agentSol: agentLamports / 1e9,
          merchants,
          pending,
          activity,
        },
      });
      setError(null);
    } catch (e) {
      // Keep showing the last good data; public RPCs fail now and then.
      setError(String((e as Error)?.message ?? e));
    }
  }, [client, connection, vaultAddress, wallet]);

  usePolling(refresh, REFRESH_MS);

  // undefined = still loading, null = this wallet has no vault yet.
  const state: VaultState | null | undefined =
    loaded && vaultAddress && loaded.vault === vaultAddress.toBase58()
      ? loaded.state
      : undefined;

  return { client, wallet, vaultAddress, state, error, refresh };
}

/** spent_today only resets on the next payment, so show 0 if the stored day is not today. */
export function spentToday(vault: VaultAccount): BN {
  const today = Math.floor(Date.now() / 1000 / 86_400);
  return vault.currentDay.toNumber() === today ? vault.spentToday : new BN(0);
}
