"use client";

import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { LeashClient, parseUsdc } from "@leash/sdk";
import { DEFAULT_MINT } from "@/lib/config";
import { QuickStart } from "./quick-start";
import { Button, Card, Field, Input } from "./ui";
import type { ActionProps } from "./types";

/** The owner creates their vault: picks the agent key, the token, and the first rules. */
export function CreateVault({
  client,
  run,
  busy,
  fail,
  notify,
}: { client: LeashClient } & ActionProps) {
  const [agent, setAgent] = useState("");
  const [mint, setMint] = useState(DEFAULT_MINT.toBase58());
  const [perTx, setPerTx] = useState("10");
  const [daily, setDaily] = useState("25");
  const [threshold, setThreshold] = useState("5");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    let agentKey: PublicKey, mintKey: PublicKey;
    try {
      agentKey = new PublicKey(agent.trim());
      mintKey = new PublicKey(mint.trim());
    } catch {
      return fail("Agent and token mint must be valid Solana addresses");
    }
    try {
      const policy = {
        perTxCap: parseUsdc(perTx),
        dailyCap: parseUsdc(daily),
        approvalThreshold: parseUsdc(threshold),
      };
      await run("Create vault", () =>
        client.initializeVault({ agent: agentKey, mint: mintKey, ...policy })
      );
    } catch (err) {
      fail(String((err as Error).message));
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-12">
      <QuickStart
        client={client}
        run={run}
        busy={busy}
        fail={fail}
        notify={notify}
      />
      <Card
        title="Or set up your own vault"
        subtitle="One vault per wallet. You stay the owner; the agent key can only spend within these rules."
      >
        <p className="mb-4 text-xs text-zinc-500">
          Owner (connected wallet):{" "}
          <span className="font-mono text-zinc-300" data-testid="owner-address">
            {client.wallet.toBase58()}
          </span>
        </p>
        <form onSubmit={submit} className="space-y-4">
          <Field
            label="Agent public key"
            hint="The key your AI agent signs with. Run `yarn agent:keygen` to make one."
          >
            <Input
              value={agent}
              onChange={(e) => setAgent(e.target.value)}
              placeholder="Agent address"
              required
            />
          </Field>
          <Field
            label="Token mint"
            hint="Defaults to devnet USDC (or your mock USDC from .env.local)."
          >
            <Input
              value={mint}
              onChange={(e) => setMint(e.target.value)}
              required
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Per payment (max)">
              <Input
                value={perTx}
                onChange={(e) => setPerTx(e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Per day (max)">
              <Input
                value={daily}
                onChange={(e) => setDaily(e.target.value)}
                inputMode="decimal"
              />
            </Field>
            <Field label="Ask me above">
              <Input
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                inputMode="decimal"
              />
            </Field>
          </div>
          <Button type="submit" className="w-full" disabled={!!busy}>
            {busy ? `${busy}…` : "Create vault"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
