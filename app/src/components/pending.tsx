"use client";

import { ProgramAccount } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { formatUsdc, LeashClient, PendingPaymentAccount } from "@leash/sdk";
import { Address, Card, Button, cx, StatusPill } from "./ui";
import type { ActionProps } from "./types";

/** Payments above the approval threshold, waiting for the owner. */
export function Pending({
  client,
  vaultAddress,
  pending,
  run,
  busy,
}: {
  client: LeashClient;
  vaultAddress: PublicKey;
  pending: ProgramAccount<PendingPaymentAccount>[];
} & ActionProps) {
  const waiting = pending.length > 0;
  return (
    <Card
      id="approvals"
      title="Approvals"
      subtitle={
        waiting
          ? "Your agent wants to spend more than your threshold."
          : "Payments above your threshold will wait here for you."
      }
      action={
        waiting ? (
          <StatusPill status="pending" label={`${pending.length} waiting`} />
        ) : undefined
      }
      className={cx(waiting && "border-warn/60 ring-4 ring-warn-soft")}
    >
      {!waiting && (
        <div className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-center text-[13px] text-ink-3">
          Nothing to approve.
        </div>
      )}
      <ul className="space-y-3">
        {pending.map(({ publicKey, account }) => (
          <li
            key={publicKey.toBase58()}
            className="animate-rise rounded-xl border border-line bg-paper p-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[24px] font-semibold tracking-tight">
                {formatUsdc(account.amount)}
                <span className="ml-1 text-[13px] font-medium text-ink-3">
                  USDC
                </span>
              </span>
              <span className="font-mono text-[11px] text-ink-3">
                #{account.paymentId.toString()}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[12px] text-ink-3">
              to{" "}
              <Address
                value={account.merchant.toBase58()}
                className="text-ink-2"
              />
              {account.memo && <span>for “{account.memo}”</span>}
              <span>
                at{" "}
                {new Date(
                  account.createdAt.toNumber() * 1000
                ).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button
                onClick={() =>
                  run("Approve payment", () =>
                    client.approvePayment(vaultAddress, publicKey)
                  )
                }
                disabled={!!busy}
              >
                Approve
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  run("Reject payment", () =>
                    client.rejectPayment(vaultAddress, publicKey)
                  )
                }
                disabled={!!busy}
              >
                Reject
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
