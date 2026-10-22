"use client";

import { ProgramAccount } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import { formatUsdc, LeashClient, PendingPaymentAccount } from "@leash/sdk";
import { shortKey } from "@/lib/config";
import { Badge, Button, Card } from "./ui";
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
  return (
    <Card
      title="Waiting for your approval"
      subtitle="The agent asked to pay more than your approval threshold."
      action={
        pending.length > 0 ? (
          <Badge tone="amber">{pending.length}</Badge>
        ) : undefined
      }
      className={pending.length > 0 ? "ring-1 ring-amber-500/40" : ""}
    >
      {pending.length === 0 && (
        <p className="text-sm text-zinc-500">Nothing to approve.</p>
      )}
      <ul className="space-y-3">
        {pending.map(({ publicKey, account }) => (
          <li key={publicKey.toBase58()} className="rounded-xl bg-black/20 p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-lg font-semibold tabular-nums text-white">
                {formatUsdc(account.amount)} USDC
              </span>
              <span className="text-xs text-zinc-500">
                #{account.paymentId.toString()}
              </span>
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              to <span className="font-mono">{shortKey(account.merchant)}</span>
              {account.memo && <> · “{account.memo}”</>} ·{" "}
              {new Date(
                account.createdAt.toNumber() * 1000
              ).toLocaleTimeString()}
            </div>
            <div className="mt-3 flex gap-2">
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
