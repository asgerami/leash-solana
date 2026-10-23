"use client";

// The one-minute path for judges and first-time visitors: get test funds, then create a
// vault that already uses the hosted demo agent, holds 50 USDC and allows the demo merchant,
// all in one transaction (one wallet signature).

import { useState } from "react";
import { Check, Coins, LockKeyhole } from "lucide-react";
import { LeashClient } from "@leash/sdk";
import { DEMO, DEMO_DEPOSIT, DEMO_POLICY } from "@/lib/demo";
import { requestTestFunds } from "@/lib/demoApi";
import { Button, cx } from "./ui";
import type { ActionProps } from "./types";

export function QuickStart({
  client,
  run,
  busy,
  fail,
  notify,
}: { client: LeashClient } & ActionProps) {
  const [funding, setFunding] = useState(false);
  const [funded, setFunded] = useState(false);

  async function getFunds() {
    setFunding(true);
    try {
      const sent = await requestTestFunds(client.wallet);
      notify(
        sent.sol || sent.usdc !== "0"
          ? `Sent ${sent.sol} SOL and ${sent.usdc} test USDC to your wallet`
          : "Your wallet already has enough test funds"
      );
      setFunded(true);
    } catch (e) {
      fail(String((e as Error).message));
    } finally {
      setFunding(false);
    }
  }

  const create = () =>
    run("Create demo vault", () =>
      client.setupVault({
        agent: DEMO.agent,
        mint: DEMO.mint,
        ...DEMO_POLICY,
        deposit: DEMO_DEPOSIT,
        merchants: [DEMO.merchant],
      })
    );

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
      <Step
        n={1}
        done={funded}
        icon={<Coins className="h-4 w-4" />}
        title="Get test funds"
        text="0.03 devnet SOL for fees and 100 test USDC. No real money."
        action={
          <Button
            variant={funded ? "secondary" : "primary"}
            onClick={getFunds}
            disabled={funding || !!busy}
          >
            {funding ? "Sending…" : funded ? "Sent" : "Get test funds"}
          </Button>
        }
      />
      <Step
        n={2}
        icon={<LockKeyhole className="h-4 w-4" />}
        title="Create your vault"
        text="50 USDC, max 10 per payment, 25 per day, approval above 5. One signature."
        action={
          <Button
            variant={funded ? "primary" : "secondary"}
            onClick={create}
            disabled={!!busy || funding}
          >
            Create demo vault
          </Button>
        }
      />
      <div className="border-t border-line bg-paper px-5 py-3 text-[12px] text-ink-3">
        Next: unleash the hosted demo agent on your vault and watch the chain
        stop it.
      </div>
    </div>
  );
}

function Step({
  n,
  done,
  icon,
  title,
  text,
  action,
}: {
  n: number;
  done?: boolean;
  icon: React.ReactNode;
  title: string;
  text: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-line px-5 py-5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3.5">
        <span
          className={cx(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold",
            done ? "bg-good text-white" : "bg-sunken text-ink-2"
          )}
        >
          {done ? <Check className="h-4 w-4" /> : icon}
        </span>
        <div>
          <div className="font-mono text-[11px] text-ink-3">Step {n}</div>
          <div className="text-[15px] font-semibold tracking-tight">
            {title}
          </div>
          <div className="mt-0.5 text-[13px] text-ink-3">{text}</div>
        </div>
      </div>
      {action}
    </div>
  );
}
