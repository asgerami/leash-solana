"use client";

// Every transaction costs a tiny SOL fee. New devnet wallets have none, so offer an airdrop.

import { useCallback, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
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

  usePolling(load, 10_000);

  async function airdrop() {
    if (!publicKey) return;
    setStatus("Requesting…");
    try {
      const signature = await connection.requestAirdrop(
        publicKey,
        LAMPORTS_PER_SOL
      );
      await connection.confirmTransaction(
        { signature, ...(await connection.getLatestBlockhash()) },
        "confirmed"
      );
      setStatus(null);
      await load();
    } catch {
      setStatus(
        "The faucet refused (rate limit). Use faucet.solana.com instead."
      );
    }
  }

  if (!publicKey || sol === null || sol >= 0.05) return null;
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
        Request 1 SOL airdrop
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
