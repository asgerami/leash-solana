"use client";

// "Unleash the agent": the hosted demo agent acts on YOUR vault, and you watch the Leash
// program decide. Each button is one agent action; "Run the full story" plays the demo
// script and pauses while a payment waits for your approval.

import { useRef, useState } from "react";
import { ProgramAccount } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { LeashClient, MerchantEntryAccount, VaultAccount } from "@leash/sdk";
import { explorerUrl } from "@/lib/config";
import { AgentResult, DEMO, DEMO_STEPS, DemoStep } from "@/lib/demo";
import { checkOrder, runAgentStep } from "@/lib/demoApi";
import { Badge, Button, Card } from "./ui";
import type { ActionProps } from "./types";

interface LogLine {
  id: number;
  tone: "paid" | "pending" | "blocked" | "info";
  text: string;
  detail?: string;
  signature?: string;
}

const TONE: Record<LogLine["tone"], string> = {
  paid: "text-emerald-300",
  pending: "text-amber-300",
  blocked: "text-red-300",
  info: "text-zinc-400",
};
const ICON: Record<LogLine["tone"], string> = {
  paid: "✔",
  pending: "⏳",
  blocked: "✖",
  info: "›",
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let nextId = 1;

export function Playground({
  client,
  vaultAddress,
  vault,
  merchants,
  refresh,
  run,
  busy,
}: {
  client: LeashClient;
  vaultAddress: PublicKey;
  vault: VaultAccount;
  merchants: ProgramAccount<MerchantEntryAccount>[];
  refresh: () => Promise<void>;
} & ActionProps) {
  const [log, setLog] = useState<LogLine[]>([]);
  const [running, setRunning] = useState(false);
  const stopped = useRef(false);
  const owner = client.wallet;

  const usesDemoAgent = vault.agent.equals(DEMO.agent);
  const merchantAllowed = merchants.some((m) =>
    m.account.merchant.equals(DEMO.merchant)
  );

  const add = (line: Omit<LogLine, "id">) =>
    setLog((l) => [...l, { ...line, id: nextId++ }]);

  /** One agent action. Returns the result so the full story can react to it. */
  async function step(s: DemoStep): Promise<AgentResult | null> {
    add({ tone: "info", text: `Agent: ${DEMO_STEPS[s].label}` });
    try {
      const r = await runAgentStep(owner, s);
      add({
        tone: r.status === "error" ? "blocked" : r.status,
        text: r.message,
        detail: r.reason,
        signature: r.signature,
      });
      await refresh();
      return r;
    } catch (e) {
      add({ tone: "blocked", text: String((e as Error).message) });
      return null;
    }
  }

  /** Waits (polling the chain through the API) until the owner approves or rejects. */
  async function waitForOwner(orderId: string, paymentId: number) {
    add({
      tone: "pending",
      text: "Waiting for you: approve or reject it in “Waiting for your approval”.",
    });
    for (let i = 0; i < 150 && !stopped.current; i++) {
      await sleep(4_000);
      const r = await checkOrder(owner, orderId, paymentId).catch(() => null);
      if (r && r.status !== "pending") {
        add({
          tone: r.status === "delivered" ? "paid" : "info",
          text: r.message,
        });
        await refresh();
        return;
      }
    }
  }

  async function single(s: DemoStep) {
    setRunning(true);
    stopped.current = false;
    const r = await step(s);
    if (r?.status === "pending" && r.orderId && r.paymentId !== undefined) {
      await waitForOwner(r.orderId, r.paymentId);
    }
    setRunning(false);
  }

  async function fullStory() {
    setRunning(true);
    stopped.current = false;
    setLog([]);
    try {
      await step("gpu-hour");
      const big = await step("dataset");
      if (
        big?.status === "pending" &&
        big.orderId &&
        big.paymentId !== undefined
      ) {
        await waitForOwner(big.orderId, big.paymentId);
      }
      if (stopped.current) return;
      await step("injection");
      await step("cluster");
      add({
        tone: "info",
        text: "The agent keeps buying GPU hours until the daily cap stops it…",
      });
      for (let i = 0; i < 9 && !stopped.current; i++) {
        const r = await step("gpu-hour");
        if (r?.status !== "paid") break;
      }
      add({
        tone: "info",
        text: "Done. Every red line was rejected by the Solana program itself.",
      });
    } finally {
      setRunning(false);
    }
  }

  if (!usesDemoAgent || !merchantAllowed) {
    return (
      <Card
        title="Unleash the demo agent"
        subtitle="Let our hosted agent try to spend from your vault, and watch the chain stop it."
      >
        <p className="mb-4 text-sm text-zinc-400">
          {usesDemoAgent
            ? "Allow the demo merchant so the agent has somewhere legitimate to shop."
            : "Your vault uses a different agent key. Switch to the demo agent to try it (you can rotate back any time)."}
        </p>
        <div className="flex flex-wrap gap-2">
          {!usesDemoAgent && (
            <Button
              onClick={() =>
                run("Use demo agent", () =>
                  client.setAgent(vaultAddress, DEMO.agent)
                )
              }
              disabled={!!busy}
            >
              Use the demo agent
            </Button>
          )}
          {!merchantAllowed && (
            <Button
              variant="secondary"
              onClick={() =>
                run("Allow demo merchant", () =>
                  client.addMerchant(vaultAddress, DEMO.merchant)
                )
              }
              disabled={!!busy}
            >
              Allow the demo merchant
            </Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Unleash the demo agent"
      subtitle="Our hosted agent spends from your vault. Nothing here checks limits; the Leash program does."
      action={running ? <Badge tone="amber">Agent running</Badge> : undefined}
      className="ring-1 ring-emerald-500/30"
    >
      <div className="flex flex-wrap gap-2">
        <Button onClick={fullStory} disabled={running || !!busy}>
          ▶ Run the full story
        </Button>
        {(Object.keys(DEMO_STEPS) as DemoStep[]).map((s) => (
          <Button
            key={s}
            variant="secondary"
            onClick={() => single(s)}
            disabled={running || !!busy}
            title={DEMO_STEPS[s].describe}
          >
            {DEMO_STEPS[s].label}
          </Button>
        ))}
        {running && (
          <Button variant="ghost" onClick={() => (stopped.current = true)}>
            Stop
          </Button>
        )}
      </div>

      {log.length > 0 && (
        <ol className="mt-4 space-y-1.5 rounded-xl bg-black/40 p-3 font-mono text-xs">
          {log.map((l) => (
            <li key={l.id} className={TONE[l.tone]}>
              {ICON[l.tone]} {l.text}
              {l.detail && (
                <div className="pl-4 text-red-400/80">{l.detail}</div>
              )}
              {l.signature && (
                <a
                  className="ml-2 text-zinc-500 underline hover:text-white"
                  href={explorerUrl("tx", l.signature)}
                  target="_blank"
                  rel="noreferrer"
                >
                  tx
                </a>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-xs text-zinc-500">
        Everything is blocked by the daily cap? Raise “Per day” in Spending
        rules, or come back tomorrow (it resets at 00:00 UTC).
      </p>
    </Card>
  );
}
