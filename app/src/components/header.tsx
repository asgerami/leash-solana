"use client";

import dynamic from "next/dynamic";
import { CLUSTER_LABEL } from "@/lib/config";

// The wallet button reads browser state, so it renders on the client only.
const WalletMultiButton = dynamic(
  () =>
    import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false }
);

export function Header() {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500 text-lg font-black text-black">
          L
        </div>
        <div>
          <div className="text-sm font-semibold text-white">Leash</div>
          <div className="hidden text-xs text-zinc-400 sm:block">
            On-chain spending rules for AI agents
          </div>
        </div>
        <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300 ring-1 ring-inset ring-amber-500/30">
          {CLUSTER_LABEL}
        </span>
      </div>
      <WalletMultiButton />
    </header>
  );
}
