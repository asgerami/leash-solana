"use client";

import { PublicKey } from "@solana/web3.js";
import { formatUsdc, LeashClient } from "@leash/sdk";
import { explorerUrl, shortKey } from "@/lib/config";
import { spentToday, VaultState } from "@/lib/useVault";
import { Badge, Button, Card, Stat } from "./ui";
import type { ActionProps } from "./types";

/** Balance, today's spend against the cap, the rules, and the kill switch. */
export function Overview({
  client,
  vaultAddress,
  state,
  run,
  busy,
}: {
  client: LeashClient;
  vaultAddress: PublicKey;
  state: VaultState;
} & ActionProps) {
  const { vault, balance, agentSol } = state;
  const spent = spentToday(vault);
  const pct = Math.min(
    100,
    (Number(spent.toString()) / Number(vault.dailyCap.toString())) * 100
  );

  return (
    <Card
      title="Vault"
      subtitle={`Agent ${shortKey(vault.agent)} · Vault ${shortKey(
        vaultAddress
      )}`}
      action={
        vault.paused ? (
          <Badge tone="red">Paused</Badge>
        ) : (
          <Badge tone="green">Active</Badge>
        )
      }
    >
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Stat
          label="Balance"
          value={`${formatUsdc(balance)}`}
          sub="USDC in the vault"
        />
        <Stat
          label="Spent today"
          value={formatUsdc(spent)}
          sub={`of ${formatUsdc(vault.dailyCap)} daily cap`}
        />
        <Stat
          label="Per payment"
          value={formatUsdc(vault.perTxCap)}
          sub="max, hard limit"
        />
        <Stat
          label="Needs approval"
          value={`> ${formatUsdc(vault.approvalThreshold)}`}
          sub="you approve these"
        />
      </div>

      <div
        className="mt-5 h-2 overflow-hidden rounded-full bg-white/10"
        aria-label="Daily cap used"
      >
        <div
          className={`h-full rounded-full ${
            pct >= 100
              ? "bg-red-500"
              : pct > 75
              ? "bg-amber-400"
              : "bg-emerald-500"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {agentSol < 0.01 && (
        <p className="mt-4 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          The agent has {agentSol.toFixed(4)} SOL. It needs a little SOL for
          transaction fees: send some devnet SOL to {vault.agent.toBase58()}.
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
        {vault.paused ? (
          <Button
            onClick={() =>
              run("Resume agent", () => client.unpause(vaultAddress))
            }
            disabled={!!busy}
          >
            Resume agent
          </Button>
        ) : (
          <Button
            variant="danger"
            onClick={() => run("Kill switch", () => client.pause(vaultAddress))}
            disabled={!!busy}
          >
            Kill switch: pause agent
          </Button>
        )}
        <span className="text-xs text-zinc-500">
          {vault.paused
            ? "Every agent payment is blocked on-chain until you resume."
            : "Pausing blocks every agent payment immediately. You can still withdraw."}
        </span>
        <a
          className="ml-auto text-xs text-zinc-400 underline-offset-2 hover:underline"
          href={explorerUrl("address", vaultAddress.toBase58())}
          target="_blank"
          rel="noreferrer"
        >
          View on Explorer
        </a>
      </div>
    </Card>
  );
}
