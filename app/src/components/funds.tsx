"use client";

import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { formatUsdc, LeashClient, parseUsdc } from "@leash/sdk";
import { VaultState } from "@/lib/useVault";
import { Button, Card, Input } from "./ui";
import type { ActionProps } from "./types";

/** Deposit from the owner's wallet, or withdraw back to it (works while paused). */
export function Funds({
  client,
  vaultAddress,
  state,
  run,
  busy,
  fail,
}: {
  client: LeashClient;
  vaultAddress: PublicKey;
  state: VaultState;
} & ActionProps) {
  const [amount, setAmount] = useState("");

  async function act(kind: "Deposit" | "Withdraw") {
    let value;
    try {
      value = parseUsdc(amount);
    } catch (e) {
      return fail(String((e as Error).message));
    }
    const ok = await run(kind, () =>
      kind === "Deposit"
        ? client.deposit(vaultAddress, value)
        : client.withdraw(vaultAddress, value)
    );
    if (ok) setAmount("");
  }

  return (
    <Card
      title="Funds"
      subtitle={`Your wallet: ${formatUsdc(state.ownerBalance)} USDC`}
    >
      <div className="flex gap-2">
        <Input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount (USDC)"
          inputMode="decimal"
        />
        <Button onClick={() => act("Deposit")} disabled={!!busy || !amount}>
          Deposit
        </Button>
        <Button
          variant="secondary"
          onClick={() => act("Withdraw")}
          disabled={!!busy || !amount}
        >
          Withdraw
        </Button>
      </div>
      <button
        className="mt-2 text-xs text-zinc-400 hover:text-white"
        onClick={() => setAmount(formatUsdc(state.balance))}
      >
        Use full vault balance ({formatUsdc(state.balance)})
      </button>
    </Card>
  );
}
