"use client";

// Every transaction costs a tiny SOL fee. New devnet wallets have none, so offer test funds
// from the demo faucet (the public devnet faucet is usually rate-limited).

import { useCallback, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { requestTestFunds } from "@/lib/demoApi";
import { usePolling } from "@/lib/usePolling";
import { Button } from "./ui";

export function SolNotice() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [sol, setSol] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!publicKey) return;
    try {
      setSol((await connection.getBalance(publicKey)) / LAMPORTS_PER_SOL);
    } catch {
      // ignore: the next poll retries
    }
  }, [connection, publicKey]);

  usePolling(load, 30_000);

  // Live updates: the RPC pushes the new balance as soon as SOL arrives (e.g. from the
  // faucet), so the notice disappears without waiting for the next poll.
  useEffect(() => {
    if (!publicKey) return;
    const id = connection.onAccountChange(publicKey, (account) =>
      setSol(account.lamports / LAMPORTS_PER_SOL)
    );
    return () => {
      connection.removeAccountChangeListener(id);
    };
  }, [connection, publicKey]);

  async function airdrop() {
    if (!publicKey) return;
    setStatus("Sending…");
    try {
      await requestTestFunds(publicKey);
      setStatus(null);
      await load();
    } catch (e) {
      setStatus(String((e as Error).message));
    }
  }

  // 0.01 SOL covers creating a vault (~0.006 SOL of rent and fees); the faucet sends 0.03.
  if (!publicKey || sol === null || sol >= 0.01) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
      <span>
        Your wallet has {sol.toFixed(3)} SOL. You need a little for transaction
        fees.
      </span>
      <Button
        variant="secondary"
        className="!py-1 text-xs"
        onClick={airdrop}
        disabled={!!status}
      >
        Get test SOL
      </Button>
      <a
        className="underline"
        href="https://faucet.solana.com"
        target="_blank"
        rel="noreferrer"
      >
        faucet.solana.com
      </a>
      {status && <span>{status}</span>}
    </div>
  );
}
