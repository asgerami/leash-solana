"use client";

import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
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
      subtitle="Withdrawing works even while the agent is paused."
    >
      <div className="mb-3 flex items-center justify-between text-[12px] text-ink-3">
        <span>
          Your wallet{" "}
          <span className="font-medium text-ink">
            {formatUsdc(state.ownerBalance)}
          </span>{" "}
          USDC
        </span>
        <button
          className="hover:text-ink"
          onClick={() => setAmount(formatUsdc(state.balance))}
        >
          Vault max {formatUsdc(state.balance)}
        </button>
      </div>
      <div className="relative">
        <Input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          inputMode="decimal"
          className="h-11 pr-14 font-mono text-[15px] tabular-nums"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-ink-3">
          USDC
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Button onClick={() => act("Deposit")} disabled={!!busy || !amount}>
          <ArrowDownToLine className="h-3.5 w-3.5" /> Deposit
        </Button>
        <Button
          variant="secondary"
          onClick={() => act("Withdraw")}
          disabled={!!busy || !amount}
        >
          <ArrowUpFromLine className="h-3.5 w-3.5" /> Withdraw
        </Button>
      </div>
    </Card>
  );
}
