"use client";

// The one-minute path for judges and first-time visitors: get test funds, then create a
// vault that already uses the hosted demo agent, holds 50 USDC and allows the demo merchant,
// all in one transaction (one wallet signature).

import { useState } from "react";
import { LeashClient } from "@leash/sdk";
import { DEMO, DEMO_DEPOSIT, DEMO_POLICY } from "@/lib/demo";
import { requestTestFunds } from "@/lib/demoApi";
import { Button, Card } from "./ui";
import type { ActionProps } from "./types";

export function QuickStart({
  client,
  run,
  busy,
  fail,
  notify,
}: { client: LeashClient } & ActionProps) {
  const [funding, setFunding] = useState(false);

  async function getFunds() {
    setFunding(true);
    try {
      const sent = await requestTestFunds(client.wallet);
      notify(
        sent.sol || sent.usdc !== "0"
          ? `Sent ${sent.sol} SOL and ${sent.usdc} test USDC to your wallet`
          : "Your wallet already has enough test funds"
      );
    } catch (e) {
      fail(String((e as Error).message));
    } finally {
      setFunding(false);
    }
  }

  return (
    <Card
      title="Try it in one minute"
      subtitle="Devnet only: test SOL and mock USDC, no real money."
      className="ring-1 ring-emerald-500/30"
    >
      <ol className="space-y-4 text-sm text-zinc-300">
        <li className="flex items-center justify-between gap-3">
          <span>
            <span className="font-semibold text-white">1.</span> Get test SOL
            and 100 test USDC
          </span>
          <Button
            variant="secondary"
            onClick={getFunds}
            disabled={funding || !!busy}
          >
            {funding ? "Sending…" : "Get test funds"}
          </Button>
        </li>
        <li className="flex items-center justify-between gap-3">
          <span>
            <span className="font-semibold text-white">2.</span> Create a vault
            for the demo agent: 50 USDC, max 10 per payment, 25 per day,
            approval above 5
          </span>
          <Button
            onClick={() =>
              run("Create demo vault", () =>
                client.setupVault({
                  agent: DEMO.agent,
                  mint: DEMO.mint,
                  ...DEMO_POLICY,
                  deposit: DEMO_DEPOSIT,
                  merchants: [DEMO.merchant],
                })
              )
            }
            disabled={!!busy || funding}
          >
            Create demo vault
          </Button>
        </li>
      </ol>
      <p className="mt-4 text-xs text-zinc-500">
        Then you can unleash the demo agent on your vault and watch the chain
        stop it.
      </p>
    </Card>
  );
}
