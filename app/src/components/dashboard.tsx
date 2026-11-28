"use client";

import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { useAction } from "@/lib/useAction";
import { useVault } from "@/lib/useVault";
import { Activity } from "./activity";
import { AgentKey } from "./agent-key";
import { CreateVault } from "./create-vault";
import { Funds } from "./funds";
import { Landing } from "./landing";
import { Merchants } from "./merchants";
import { Overview } from "./overview";
import { Pending } from "./pending";
import { Playground } from "./playground";
import { Policy } from "./policy";
import { SolNotice } from "./sol-notice";
import { Toasts } from "./toasts";

/** Picks the screen: not connected -> landing, no vault -> setup, otherwise the control room. */
export function Dashboard() {
  const { client, vaultAddress, state, error, refresh } = useVault();
  const actions = useAction(refresh);

  let body: React.ReactNode;
  if (!client || !vaultAddress) {
    body = <Landing />;
  } else if (state === undefined) {
    body = <Loading />;
  } else if (state === null) {
    body = <CreateVault client={client} {...actions} />;
  } else {
    body = (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-6 sm:px-6 sm:py-8">
        <Overview
          client={client}
          vaultAddress={vaultAddress}
          state={state}
          {...actions}
        />
        <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
          <div className="min-w-0 space-y-4">
            <Playground
              client={client}
              vaultAddress={vaultAddress}
              vault={state.vault}
              merchants={state.merchants}
              refresh={refresh}
              {...actions}
            />
            <Activity activity={state.activity} />
          </div>
          <div className="min-w-0 space-y-4">
            <Pending
              client={client}
              vaultAddress={vaultAddress}
              pending={state.pending}
              {...actions}
            />
            <Policy
              // Re-create the form when the on-chain policy changes, so it shows the new values.
              key={`${state.vault.perTxCap}-${state.vault.dailyCap}-${state.vault.approvalThreshold}`}
              client={client}
              vaultAddress={vaultAddress}
              vault={state.vault}
              {...actions}
            />
            <Merchants
              client={client}
              vaultAddress={vaultAddress}
              merchants={state.merchants}
              {...actions}
            />
            <AgentKey
              client={client}
              vaultAddress={vaultAddress}
              vault={state.vault}
              {...actions}
            />
            <Funds
              client={client}
              vaultAddress={vaultAddress}
              state={state}
              {...actions}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {state && <SolNotice />}
      {error && state && (
        <div className="bg-sunken px-4 py-1.5 text-center text-[12px] text-ink-3">
          Couldn&apos;t refresh just now; showing the last data. ({error})
        </div>
      )}
      {body}
      {state && state.pending.length > 0 && (
        <ApprovalBar count={state.pending.length} />
      )}
      <Toasts toasts={actions.toasts} />
    </>
  );
}

/** Skeleton while the vault loads, shaped like the dashboard. */
function Loading() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6" aria-busy>
      <div className="h-40 animate-pulse rounded-2xl bg-sunken" />
      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <div className="h-96 animate-pulse rounded-2xl bg-sunken" />
        <div className="h-96 animate-pulse rounded-2xl bg-sunken" />
      </div>
    </div>
  );
}

/**
 * Phones only: the Approvals card sits far down the page there, so a floating bar points to
 * it whenever a payment is waiting for the owner.
 */
function ApprovalBar({ count }: { count: number }) {
  // Hide the bar while the Approvals card itself is on screen.
  const [cardVisible, setCardVisible] = useState(false);
  useEffect(() => {
    const card = document.getElementById("approvals");
    if (!card) return;
    const observer = new IntersectionObserver(([entry]) =>
      setCardVisible(entry.isIntersecting)
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, []);
  if (cardVisible) return null;

  return (
    <a
      href="#approvals"
      className="fixed inset-x-4 bottom-4 z-40 enter-up flex items-center justify-between gap-3 rounded-2xl border border-warn/50 bg-surface px-4 py-3 shadow-lift lg:hidden"
    >
      <span className="flex items-center gap-2 text-[13px] font-medium">
        <Clock3 className="h-4 w-4 text-warn" />
        {count} payment{count === 1 ? "" : "s"} need{count === 1 ? "s" : ""}{" "}
        your approval
      </span>
      <span className="rounded-full bg-primary px-3 py-1 text-[12px] font-medium text-on-primary">
        Review
      </span>
    </a>
  );
}
