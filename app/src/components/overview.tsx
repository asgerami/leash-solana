"use client";

// The vault at a glance: balance (the one hero number), today's spend against the daily cap,
// the rules, and the kill switch.

import { PublicKey } from "@solana/web3.js";
import { formatUsdc, LeashClient } from "@leash/sdk";
import { spentToday, VaultState } from "@/lib/useVault";
import { Address, cx, Eyebrow, StatusPill } from "./ui";
import type { ActionProps } from "./types";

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
  const { vault, balance, agentSol, merchants } = state;
  const spent = spentToday(vault);
  const cap = Number(vault.dailyCap.toString());
  const pct = cap ? Math.min(100, (Number(spent.toString()) / cap) * 100) : 0;
  const left = vault.dailyCap.sub(spent);

  // Meter severity: accent, then amber near the cap, red at the cap. The track is a lighter
  // step of the same color so the state reads across the whole bar.
  const meter =
    pct >= 100
      ? { fill: "bg-bad", track: "bg-bad-soft" }
      : pct > 75
      ? { fill: "bg-warn", track: "bg-warn-soft" }
      : { fill: "bg-accent", track: "bg-accent-soft" };

  const toggle = () =>
    vault.paused
      ? run("Resume agent", () => client.unpause(vaultAddress))
      : run("Kill switch", () => client.pause(vaultAddress));

  return (
    <section className="rounded-2xl border border-line bg-surface shadow-card">
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_1.2fr_auto] lg:items-center lg:gap-10">
        {/* Balance */}
        <div>
          <Eyebrow>Vault balance</Eyebrow>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-[52px] font-semibold leading-none tracking-[-0.03em]">
              {formatUsdc(balance)}
            </span>
            <span className="text-[15px] font-medium text-ink-3">USDC</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-3">
            <span className="text-[12px]">
              Vault{" "}
              <Address value={vaultAddress.toBase58()} className="text-ink-2" />
            </span>
            <span className="text-[12px]">
              Agent{" "}
              <Address value={vault.agent.toBase58()} className="text-ink-2" />
            </span>
          </div>
        </div>

        {/* Today's spend: the leash */}
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <Eyebrow>Spent today</Eyebrow>
            <span className="text-[12px] text-ink-3">resets 00:00 UTC</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[22px] font-semibold tracking-tight">
              {formatUsdc(spent)}
            </span>
            <span className="text-[13px] text-ink-3">
              / {formatUsdc(vault.dailyCap)} USDC
            </span>
          </div>
          <div
            className={cx(
              "mt-2.5 h-2.5 overflow-hidden rounded-full",
              meter.track
            )}
            role="meter"
            aria-label="Daily cap used"
            aria-valuenow={Math.round(pct)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            {/* A full-width bar slid left: moving it with transform stays on the GPU,
                where animating width would re-run layout on every frame. */}
            <div
              className={cx(
                "h-full w-full rounded-full transition-transform duration-300 ease-out",
                meter.fill
              )}
              style={{
                transform: `translateX(${Math.max(pct, pct > 0 ? 2 : 0) - 100}%)`,
              }}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <RuleChip
              label="Left today"
              value={formatUsdc(left.isNeg() ? left.muln(0) : left)}
            />
            <RuleChip
              label="Max per payment"
              value={formatUsdc(vault.perTxCap)}
            />
            <RuleChip
              label="Approval above"
              value={formatUsdc(vault.approvalThreshold)}
            />
            <RuleChip label="Merchants" value={String(merchants.length)} />
          </div>
        </div>

        {/* Kill switch */}
        <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-paper p-4 lg:w-60 lg:flex-col lg:items-start">
          <div>
            <StatusPill status={vault.paused ? "paused" : "active"} />
            <div className="mt-2 text-[13px] font-medium">
              {vault.paused ? "Agent is blocked" : "Agent can spend"}
            </div>
            <div className="text-[12px] text-ink-3">
              {vault.paused
                ? "Every payment fails on-chain."
                : "Within the rules below."}
            </div>
          </div>
          <button
            role="switch"
            aria-checked={!vault.paused}
            aria-label="Kill switch: agent can spend"
            onClick={toggle}
            disabled={!!busy}
            className={cx(
              "relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ease-out disabled:opacity-50",
              vault.paused ? "bg-bad" : "bg-good"
            )}
          >
            <span
              className={cx(
                "absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ease-out",
                vault.paused ? "translate-x-0" : "translate-x-5"
              )}
            />
          </button>
        </div>
      </div>

      {agentSol < 0.01 && (
        <div className="border-t border-line bg-warn-soft px-5 py-2.5 text-[12px] text-warn-ink sm:px-6">
          The agent has {agentSol.toFixed(4)} SOL for transaction fees. Send it
          a little devnet SOL:{" "}
          <span className="font-mono">{vault.agent.toBase58()}</span>
        </div>
      )}
    </section>
  );
}

function RuleChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-[12px]">
      <span className="text-ink-3">{label}</span>
      <span className="font-medium">{value}</span>
    </span>
  );
}
