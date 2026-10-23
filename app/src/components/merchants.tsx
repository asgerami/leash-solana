"use client";

import { useState } from "react";
import { ProgramAccount } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { Plus, Store, X } from "lucide-react";
import { LeashClient, MerchantEntryAccount } from "@leash/sdk";
import { DEMO } from "@/lib/demo";
import { Address, Button, Card, Input } from "./ui";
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
      <ul className="space-y-1.5">
        {merchants.length === 0 && (
          <li className="rounded-xl border border-dashed border-line-strong px-4 py-4 text-center text-[13px] text-ink-3">
            No merchants yet: the agent can&apos;t pay anyone.
          </li>
        )}
        {merchants.map(({ account }) => (
          <li
            key={account.merchant.toBase58()}
            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-good-soft">
                <Store className="h-3.5 w-3.5 text-good-ink" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium">
                  {account.merchant.equals(DEMO.merchant)
                    ? "Compute Market (demo)"
                    : "Merchant"}
                </span>
                <Address
                  value={account.merchant.toBase58()}
                  className="text-ink-3"
                />
              </span>
            </span>
            <button
              onClick={() =>
                run("Remove merchant", () =>
                  client.removeMerchant(vaultAddress, account.merchant)
                )
              }
              disabled={!!busy}
              className="rounded-lg p-1.5 text-ink-3 hover:bg-bad-soft hover:text-bad-ink disabled:opacity-40"
              aria-label="Remove merchant"
              title="Remove from allowlist"
            >
              <X className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <Input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Merchant wallet address"
        />
        <Button
          variant="secondary"
          onClick={add}
          disabled={!!busy || !address}
          aria-label="Allow merchant"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </Card>
  );
}
