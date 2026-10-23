"use client";

import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { LeashClient, VaultAccount } from "@leash/sdk";
import { explorerUrl, shortKey } from "@/lib/config";
import { Button, Card, Input } from "./ui";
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
    ) {
      setAddress("");
    }
  }

  return (
    <Card
      title="Agent key"
      subtitle="If the agent's key leaks: pause, rotate the key, resume. The old key is locked out on-chain."
    >
      <a
        href={explorerUrl("address", vault.agent.toBase58())}
        target="_blank"
        rel="noreferrer"
        className="mb-3 block rounded-lg bg-black/20 px-3 py-2 font-mono text-sm text-zinc-200 hover:underline"
        title={vault.agent.toBase58()}
      >
        {shortKey(vault.agent)}
      </a>
      <div className="flex gap-2">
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
          Rotate
        </Button>
      </div>
    </Card>
  );
}
