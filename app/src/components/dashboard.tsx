"use client";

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

/** Picks the screen: not connected -> landing, no vault -> create, otherwise the dashboard. */
export function Dashboard() {
  const { client, vaultAddress, state, error, refresh } = useVault();
  const actions = useAction(refresh);

  let body: React.ReactNode;
  if (!client || !vaultAddress) {
    body = <Landing />;
  } else if (state === undefined) {
    body = (
      <p className="px-4 py-16 text-center text-sm text-zinc-500">
        Loading your vault…
      </p>
    );
  } else if (state === null) {
    body = <CreateVault client={client} {...actions} />;
  } else {
    body = (
      <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:px-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Overview
            client={client}
            vaultAddress={vaultAddress}
            state={state}
            {...actions}
          />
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
        <div className="space-y-4">
          <Pending
            client={client}
            vaultAddress={vaultAddress}
            pending={state.pending}
            {...actions}
          />
          <Merchants
            client={client}
            vaultAddress={vaultAddress}
            merchants={state.merchants}
            {...actions}
          />
          <Funds
            client={client}
            vaultAddress={vaultAddress}
            state={state}
            {...actions}
          />
          <AgentKey
            client={client}
            vaultAddress={vaultAddress}
            vault={state.vault}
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
        </div>
      </div>
    );
  }

  return (
    <>
      <SolNotice />
      {error && state && (
        <p className="bg-amber-500/10 px-4 py-1.5 text-center text-xs text-amber-300">
          Refresh failed, showing the last data: {error}
        </p>
      )}
      {body}
      <Toasts toasts={actions.toasts} />
    </>
  );
}
