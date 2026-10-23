"use client";

import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { KeyRound, RefreshCw } from "lucide-react";
import { LeashClient, VaultAccount } from "@leash/sdk";
import { DEMO } from "@/lib/demo";
import { Address, Button, Card, Input } from "./ui";
import type { ActionProps } from "./types";

/** Shows the agent key and lets the owner replace it, e.g. after it leaked. */
export function AgentKey({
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
  const [address, setAddress] = useState("");

  async function rotate() {
    let newAgent: PublicKey;
    try {
      newAgent = new PublicKey(address.trim());
    } catch {
      return fail("Not a valid Solana address");
    }
    if (
      await run("Rotate agent key", () =>
        client.setAgent(vaultAddress, newAgent)
      )
    )
      setAddress("");
  }

  return (
    <Card
      title="Agent key"
      subtitle="Key leaked? Pause, rotate, resume. The old key is locked out on-chain."
    >
      <div className="flex items-center gap-2.5 rounded-xl border border-line bg-paper px-3 py-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sunken">
          <KeyRound className="h-3.5 w-3.5 text-ink-2" />
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] font-medium">
            {vault.agent.equals(DEMO.agent)
              ? "Hosted demo agent"
              : "Your agent"}
          </span>
          <Address value={vault.agent.toBase58()} className="text-ink-3" />
        </span>
      </div>
      <div className="mt-3 flex gap-2">
        <Input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="New agent public key"
        />
        <Button
          variant="secondary"
          onClick={rotate}
          disabled={!!busy || !address}
        >
          <RefreshCw className="h-3.5 w-3.5" /> Rotate
        </Button>
      </div>
    </Card>
  );
}
