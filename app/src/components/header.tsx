"use client";

import dynamic from "next/dynamic";
import { useWallet } from "@solana/wallet-adapter-react";
import { CLUSTER_LABEL, explorerUrl } from "@/lib/config";
import { LEASH_PROGRAM_ID } from "@leash/sdk";
import { ThemeToggle } from "./theme-toggle";
import { Logo } from "./ui";

// The wallet button reads browser state, so it renders on the client only.
const WalletMultiButton = dynamic(
  () =>
    import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton),
  { ssr: false }
);

export function Header() {
  const { connected } = useWallet();
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="text-[15px] font-semibold tracking-tight">
            Leash
          </span>
          <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-2">
            <span className="h-1.5 w-1.5 rounded-full bg-warn" />
            {CLUSTER_LABEL}
          </span>
        </div>
        <nav className="flex items-center gap-1 sm:gap-2">
          {!connected && (
            <>
              <a
                href="#how"
                className="hidden rounded-full px-3 py-1.5 text-[13px] text-ink-2 hover:text-ink sm:block"
              >
                How it works
              </a>
              <a
                href="#rules"
                className="hidden rounded-full px-3 py-1.5 text-[13px] text-ink-2 hover:text-ink sm:block"
              >
                Rules
              </a>
            </>
          )}
          <a
            href={explorerUrl("address", LEASH_PROGRAM_ID.toBase58())}
            target="_blank"
            rel="noreferrer"
            className="hidden rounded-full px-3 py-1.5 text-[13px] text-ink-2 hover:text-ink md:block"
          >
            Program ↗
          </a>
          <ThemeToggle />
          <WalletMultiButton />
        </nav>
      </div>
    </header>
  );
}
