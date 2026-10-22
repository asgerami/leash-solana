// Shown before a wallet is connected: what Leash is, in one screen.

const RULES = [
  ["Per-transaction cap", "No single payment above the limit."],
  ["Daily cap", "Total spend per day is capped and resets every day."],
  ["Merchant allowlist", "The agent can only pay merchants you added."],
  ["Approval threshold", "Bigger payments wait for your approval."],
  ["Kill switch", "Pause the agent instantly. Withdraw any time."],
];

export function Landing() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
        Give your AI agent a wallet.
        <br />
        <span className="text-emerald-400">Keep it on a leash.</span>
      </h1>
      <p className="mx-auto mt-5 max-w-xl text-zinc-400">
        Leash holds USDC in a Solana program vault. Your agent can spend it, but
        only within the rules you set. The chain enforces them, not a server, so
        even a compromised agent cannot overspend.
      </p>
      <p className="mt-3 text-sm text-zinc-500">
        Connect a wallet (set to Devnet) to create your vault.
      </p>
      <div className="mt-10 grid gap-3 text-left sm:grid-cols-2">
        {RULES.map(([title, text]) => (
          <div
            key={title}
            className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
          >
            <div className="text-sm font-semibold text-white">{title}</div>
            <div className="mt-1 text-sm text-zinc-400">{text}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
