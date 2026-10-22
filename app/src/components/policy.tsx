"use client";

import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { formatUsdc, LeashClient, parseUsdc, VaultAccount } from "@leash/sdk";
import { Button, Card, Field, Input } from "./ui";
import type { ActionProps } from "./types";

/** Edit the three limits. Only the owner's wallet can sign this; the agent cannot. */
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

  async function save() {
    try {
      const policy = {
        perTxCap: parseUsdc(perTx),
        dailyCap: parseUsdc(daily),
        approvalThreshold: parseUsdc(threshold),
      };
      await run("Update limits", () => client.setPolicy(vaultAddress, policy));
    } catch (e) {
      fail(String((e as Error).message));
    }
  }

  return (
    <Card
      title="Spending rules"
      subtitle="Enforced by the program on every agent payment."
    >
      <div className="grid grid-cols-3 gap-3">
        <Field label="Per payment">
          <Input
            value={perTx}
            onChange={(e) => setPerTx(e.target.value)}
            inputMode="decimal"
          />
        </Field>
        <Field label="Per day">
          <Input
            value={daily}
            onChange={(e) => setDaily(e.target.value)}
            inputMode="decimal"
          />
        </Field>
        <Field label="Approve above">
          <Input
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            inputMode="decimal"
          />
        </Field>
      </div>
      <Button
        className="mt-4"
        variant="secondary"
        onClick={save}
        disabled={!!busy}
      >
        Save rules
      </Button>
    </Card>
  );
}
