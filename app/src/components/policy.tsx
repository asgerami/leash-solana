"use client";

import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { formatUsdc, LeashClient, parseUsdc, VaultAccount } from "@leash/sdk";
import { Button, Card, Input } from "./ui";
import type { ActionProps } from "./types";

/** The three limits, edited in place. Only the owner's wallet can sign this; the agent cannot. */
export function Policy({
  client,
  vaultAddress,
  vault,
  run,
  busy,
  fail,
}: {
  client: LeashClient;
  vaultAddress: PublicKey;
  vault: VaultAccount;
} & ActionProps) {
  const [perTx, setPerTx] = useState(formatUsdc(vault.perTxCap));
  const [daily, setDaily] = useState(formatUsdc(vault.dailyCap));
  const [threshold, setThreshold] = useState(
    formatUsdc(vault.approvalThreshold)
  );
  const dirty =
    perTx !== formatUsdc(vault.perTxCap) ||
    daily !== formatUsdc(vault.dailyCap) ||
    threshold !== formatUsdc(vault.approvalThreshold);

  async function save() {
    try {
      const policy = {
        perTxCap: parseUsdc(perTx),
        dailyCap: parseUsdc(daily),
        approvalThreshold: parseUsdc(threshold),
      };
      await run("Update rules", () => client.setPolicy(vaultAddress, policy));
    } catch (e) {
      fail(String((e as Error).message));
    }
  }

  const rows: [string, string, string, (v: string) => void][] = [
    [
      "Max per payment",
      "Any single payment above this is rejected.",
      perTx,
      setPerTx,
    ],
    ["Max per day", "Total paid to merchants per UTC day.", daily, setDaily],
    [
      "Ask me above",
      "Bigger payments wait for your approval.",
      threshold,
      setThreshold,
    ],
  ];

  return (
    <Card
      title="Rules"
      subtitle="Checked by the program on every agent payment."
    >
      <div className="divide-y divide-line">
        {rows.map(([label, hint, value, set]) => (
          <label
            key={label}
            className="flex items-center justify-between gap-4 py-2.5 first:pt-0"
          >
            <span className="min-w-0">
              <span className="block text-[13px] font-medium">{label}</span>
              <span className="block text-[12px] text-ink-3">{hint}</span>
            </span>
            <span className="relative w-28 shrink-0">
              <Input
                value={value}
                onChange={(e) => set(e.target.value)}
                inputMode="decimal"
                className="pr-12 text-right font-mono tabular-nums"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-ink-3">
                USDC
              </span>
            </span>
          </label>
        ))}
      </div>
      <Button
        className="mt-3 w-full"
        variant={dirty ? "primary" : "secondary"}
        onClick={save}
        disabled={!!busy || !dirty}
      >
        {dirty ? "Save rules" : "Rules saved on-chain"}
      </Button>
    </Card>
  );
}
