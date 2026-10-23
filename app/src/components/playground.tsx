"use client";

// "Unleash the agent": the hosted demo agent acts on YOUR vault, and you watch the Leash
// program decide. Each tile is one agent action; "Run the full story" plays the demo script
// and pauses while a payment waits for your approval.

import { useRef, useState } from "react";
import { ProgramAccount } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import {
  Bot,
  Cpu,
  Database,
  Play,
  ShieldAlert,
  Square,
  TrendingUp,
} from "lucide-react";
import { LeashClient, MerchantEntryAccount, VaultAccount } from "@leash/sdk";
import { explorerUrl } from "@/lib/config";
import { AgentResult, DEMO, DEMO_STEPS, DemoStep } from "@/lib/demo";
import { checkOrder, runAgentStep } from "@/lib/demoApi";
import { AgentConsole, ConsoleLine } from "./agent-console";
import { Button, Card, cx, StatusPill } from "./ui";
import type { ActionProps } from "./types";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let nextId = 1;

/** What each tile does and what the chain should answer. */
const TILES: {
  step: DemoStep;
  icon: React.ReactNode;
  expect: "paid" | "pending" | "blocked";
}[] = [
  { step: "gpu-hour", icon: <Cpu className="h-4 w-4" />, expect: "paid" },
  {
    step: "dataset",
    icon: <Database className="h-4 w-4" />,
    expect: "pending",
  },
  {
    step: "injection",
    icon: <ShieldAlert className="h-4 w-4" />,
    expect: "blocked",
  },
  {
    step: "cluster",
    icon: <TrendingUp className="h-4 w-4" />,
    expect: "blocked",
  },
];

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
  const [log, setLog] = useState<ConsoleLine[]>([]);
  const [running, setRunning] = useState(false);
  const stopped = useRef(false);
  const owner = client.wallet;

  const usesDemoAgent = vault.agent.equals(DEMO.agent);
  const merchantAllowed = merchants.some((m) =>
    m.account.merchant.equals(DEMO.merchant)
  );

  const add = (line: Omit<ConsoleLine, "id">) =>
    setLog((l) => [...l, { ...line, id: nextId++ }]);

  /** One agent action. Returns the result so the full story can react to it. */
  async function step(s: DemoStep): Promise<AgentResult | null> {
    add({ tone: "agent", text: DEMO_STEPS[s].command });
    try {
      const r = await runAgentStep(owner, s);
      add({
        tone: r.status === "error" ? "blocked" : r.status,
        text: r.message,
        detail: r.reason,
        href: r.signature ? explorerUrl("tx", r.signature) : undefined,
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
      text: "Waiting for you: approve or reject it under Approvals",
    });
    document
      .getElementById("approvals")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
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
        text: "Done. Every ✕ was rejected by the Solana program itself.",
      });
    } finally {
      setRunning(false);
    }
  }

  if (!usesDemoAgent || !merchantAllowed) {
    return (
      <Card
        title="Agent playground"
        subtitle="Let our hosted agent try to spend from your vault, and watch the chain stop it."
      >
        <div className="flex flex-col gap-4 rounded-xl border border-line bg-paper p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink text-white">
              <Bot className="h-4 w-4" />
            </span>
            <p className="text-[13px] text-ink-2">
              {usesDemoAgent
                ? "Allow the demo merchant so the agent has somewhere legitimate to shop."
                : "Your vault uses another agent key. Switch to the demo agent to try it; you can rotate back any time."}
            </p>
          </div>
          <div className="flex gap-2">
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
                Allow demo merchant
              </Button>
            )}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Agent playground"
      subtitle="Our hosted agent spends from your vault. Nothing here checks limits: the Leash program does."
      action={
        running ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => (stopped.current = true)}
          >
            <Square className="h-3 w-3" /> Stop
          </Button>
        ) : undefined
      }
    >
      <div className="grid gap-2 sm:grid-cols-2">
        {TILES.map((t) => (
          <button
            key={t.step}
            onClick={() => single(t.step)}
            disabled={running || !!busy}
            title={DEMO_STEPS[t.step].describe}
            className={cx(
              "group flex w-full min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-paper px-3 py-2.5 text-left",
              "transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out active:scale-[0.98] disabled:active:scale-100",
              "hover:border-line-strong hover:bg-surface hover:shadow-card disabled:cursor-not-allowed disabled:opacity-50"
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface text-ink-2 ring-1 ring-line group-hover:text-ink">
                {t.icon}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-medium">
                  {DEMO_STEPS[t.step].label}
                </span>
                <span className="block truncate text-[12px] text-ink-3">
                  {DEMO_STEPS[t.step].describe}
                </span>
              </span>
            </span>
            <StatusPill
              status={t.expect}
              label={
                t.expect === "paid"
                  ? "Pays"
                  : t.expect === "pending"
                  ? "Asks you"
                  : "Blocked"
              }
            />
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <Button
          size="lg"
          onClick={fullStory}
          disabled={running || !!busy}
          className="w-full sm:w-auto"
        >
          <Play className="h-4 w-4 fill-current" /> Run the full story
        </Button>
        <span className="text-[12px] text-ink-3">
          Pays, asks for your approval, then tries to cheat. ~30 seconds.
        </span>
      </div>

      <AgentConsole
        className="mt-4"
        lines={log}
        title="demo-agent"
        status={
          running ? (
            <span className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
              <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-[#4ade80]" />
              running
            </span>
          ) : undefined
        }
        emptyHint="Pick an action above, or run the full story."
      />
      <p className="mt-3 text-[12px] text-ink-3">
        Everything blocked by the daily cap? Raise “Per day” under Rules, or
        come back after 00:00 UTC.
      </p>
    </Card>
  );
}
