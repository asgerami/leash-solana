"use client";

import { useState } from "react";
import { ProgramAccount } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { LeashClient, MerchantEntryAccount } from "@leash/sdk";
import { explorerUrl, shortKey } from "@/lib/config";
import { Button, Card, Input } from "./ui";
import type { ActionProps } from "./types";

/** The allowlist: the agent can only pay these wallets. */
export function Merchants({
  client,
  vaultAddress,
  merchants,
  run,
  busy,
  fail,
}: {
  client: LeashClient;
  vaultAddress: PublicKey;
  merchants: ProgramAccount<MerchantEntryAccount>[];
} & ActionProps) {
  const [address, setAddress] = useState("");

  async function add() {
    let merchant: PublicKey;
    try {
      merchant = new PublicKey(address.trim());
    } catch {
      return fail("Not a valid Solana address");
    }
    if (
      await run("Allow merchant", () =>
        client.addMerchant(vaultAddress, merchant)
      )
    )
      setAddress("");
  }

  return (
    <Card
      title="Allowed merchants"
      subtitle="Payments to any other wallet are rejected on-chain."
    >
      <ul className="mb-4 space-y-2">
        {merchants.length === 0 && (
          <li className="text-sm text-zinc-500">No merchants yet.</li>
        )}
        {merchants.map(({ account }) => (
          <li
            key={account.merchant.toBase58()}
            className="flex items-center justify-between rounded-lg bg-black/20 px-3 py-2"
          >
            <a
              href={explorerUrl("address", account.merchant.toBase58())}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-sm text-zinc-200 hover:underline"
              title={account.merchant.toBase58()}
            >
              {shortKey(account.merchant)}
            </a>
            <Button
              variant="ghost"
              className="!px-2 !py-1 text-xs"
              onClick={() =>
                run("Remove merchant", () =>
                  client.removeMerchant(vaultAddress, account.merchant)
                )
              }
              disabled={!!busy}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Merchant wallet address"
        />
        <Button variant="secondary" onClick={add} disabled={!!busy || !address}>
          Allow
        </Button>
      </div>
    </Card>
  );
}
