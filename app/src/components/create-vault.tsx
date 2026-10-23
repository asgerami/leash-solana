"use client";

import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { LeashClient, parseUsdc } from "@leash/sdk";
import { DEFAULT_MINT } from "@/lib/config";
import { QuickStart } from "./quick-start";
import { Button, Field, Input } from "./ui";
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
    <div className="mx-auto max-w-2xl px-4 py-14 sm:py-20">
      <div className="animate-rise text-center">
        <h1 className="font-display text-[44px] leading-[1.02] sm:text-[56px]">
          Set up your vault. <em className="text-ink-3">One minute.</em>
        </h1>
        <p className="mx-auto mt-3 max-w-md text-[14px] text-ink-2">
          Then let our hosted agent loose on it, and watch the Solana program
          enforce your rules.
        </p>
      </div>
      <div className="mt-10 animate-rise [animation-delay:100ms]">
        <QuickStart
          client={client}
          run={run}
          busy={busy}
          fail={fail}
          notify={notify}
        />
      </div>
      <p className="mt-4 text-center text-[12px] text-ink-3">
        Connected as{" "}
        <span className="font-mono text-ink-2" data-testid="owner-address">
          {client.wallet.toBase58()}
        </span>
      </p>

      <details className="group mt-8 rounded-2xl border border-line bg-surface shadow-card">
        <summary className="cursor-pointer list-none px-5 py-4 text-[13px] font-medium text-ink-2 hover:text-ink">
          Advanced: use your own agent key and token
          <span className="float-right text-ink-3 transition group-open:rotate-45">
            +
          </span>
        </summary>
        <form
          onSubmit={submit}
          className="space-y-4 border-t border-line px-5 py-5"
        >
          <Field
            label="Agent public key"
            hint="The key your AI agent signs with. `yarn agent:keygen` makes one."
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
            hint="Devnet USDC, or the demo's mock USDC."
          >
            <Input
              value={mint}
              onChange={(e) => setMint(e.target.value)}
              required
              className="font-mono"
            />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Max per payment">
              <Input
                value={perTx}
                onChange={(e) => setPerTx(e.target.value)}
                inputMode="decimal"
                className="font-mono"
              />
            </Field>
            <Field label="Max per day">
              <Input
                value={daily}
                onChange={(e) => setDaily(e.target.value)}
                inputMode="decimal"
                className="font-mono"
              />
            </Field>
            <Field label="Ask me above">
              <Input
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                inputMode="decimal"
                className="font-mono"
              />
            </Field>
          </div>
          <Button type="submit" className="w-full" disabled={!!busy}>
            {busy ? `${busy}…` : "Create vault"}
          </Button>
        </form>
      </details>
    </div>
  );
}
