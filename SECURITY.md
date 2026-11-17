# Security model

Leash exists so that a misbehaving AI agent cannot overspend. This page lists who can do what,
every attack we considered, what stops it, and the test that proves it. It also lists what Leash
does **not** protect against.

Program: `programs/leash/src/`. Every check is described in [`SPEC.md`](SPEC.md). Tests:
`tests/leash.ts` (program) and `tests/sdk.ts` (SDK).

## Trust assumptions

- The Solana runtime, the SPL Token / Token-2022 programs and the Associated Token Account
  program behave as documented.
- The **owner's key** is safe. Whoever holds it controls the vault (this is the point: the owner
  is the human in charge). Keep it in a hardware wallet or Seed Vault.
- The **agent's key** is *not* trusted. Leash assumes it can be tricked, buggy or stolen.
- No server is trusted with funds. The web dashboard, the Android app and our hosted demo API
  only build transactions; the program decides.

## Who can do what

| Key | Can | Cannot |
| --- | --- | --- |
| Owner | Create the vault, set limits, add and remove merchants, approve or reject pending payments, pause and resume, rotate the agent key, deposit, withdraw | Act as the agent (`agent_pay` requires the agent's signature, and the owner can never be the agent) |
| Agent | Call `agent_pay`: pay an allowlisted merchant within the limits, or create a pending payment above the approval threshold | Everything else: change limits, add merchants, approve its own payments, withdraw, unpause |
| Anyone else | Read the vault, its events and its history (it is on-chain) | Any instruction that moves funds or changes the vault |

## Attacks and what stops them

| # | Attack | Worst case | What stops it | Test |
| --- | --- | --- | --- | --- |
| 1 | **Prompt injection**: the agent is told to pay an attacker | Nothing is paid | The merchant must be on the owner's allowlist (`MerchantNotAllowed`, 6005) | "blocks a payment to a merchant that is not allowlisted" |
| 2 | **Runaway agent**: a bug buys the same thing in a loop | At most `daily_cap` per UTC day, only to allowlisted merchants | Per-payment cap (`ExceedsPerTxCap`, 6006) and daily cap (`ExceedsDailyCap`, 6007) | "blocks a payment over the per-transaction cap", "blocks a payment over the daily cap" |
| 3 | **Stolen agent key** | Same as 2 until the owner reacts | Kill switch (`VaultPaused`, 6002), then `set_agent` rotates the key; the old key gets `NotAgent` (6001) | "blocks every agent payment while paused", "rotates a leaked agent key" |
| 4 | Agent redirects an allowlisted payment to its own token account | Nothing is paid | The receiving token account must be owned by the merchant (`token::authority = merchant`) | "blocks redirecting an allowlisted payment to the agent's own token account" |
| 5 | Agent passes a fake allowlist entry | Nothing is paid | The entry's address is checked against its PDA seeds, and it must exist and be owned by the program | "blocks a payment to a merchant that is not allowlisted" |
| 6 | Agent tries owner actions: raise its limits, add a merchant, withdraw | Nothing changes | Every owner instruction has `has_one = owner` (`NotOwner`, 6000) | "does not let the agent change its own limits, add merchants, or withdraw" |
| 7 | Agent approves its own big payment | Nothing is paid | `approve_payment` is owner-only | "does not let the agent approve its own payment" |
| 8 | Agent skips the approval step for a big payment | Nothing is paid | Above the threshold a `PendingPayment` is required (`PendingAccountRequired`, 6011); below it, it is refused (6012) | "refuses a payment above the threshold without a pending account" |
| 9 | Approval paid to a different account than the agent asked for | Nothing is paid | At approval, the receiving token account must belong to the merchant stored in the pending payment (`MerchantNotAllowed`) | "refuses to pay an approval into an account that is not the merchant's" |
| 10 | Wrong token or fake vault token account | Nothing is paid | `has_one = mint` (`WrongMint`, 6010) and the vault token account must be the vault PDA's ATA | Anchor constraints, used by every payment test |
| 11 | Attacker creates the vault's token account first, to block vault creation | Nothing | `init_if_needed` on the vault's ATA (only the ATA program can create it, always with the vault as owner) | "still initializes if an attacker created the vault's token account first" |
| 12 | Re-initialize someone's vault to take it over | Nothing | One vault per owner (`init` fails with "already in use") | "cannot be initialized a second time" |
| 13 | Owner sets the agent to the owner's own key (limits would protect nothing) | Refused | `InvalidAgent` (6009), at creation and in `set_agent` | "rejects an agent that is the owner itself" |
| 14 | Agent floods the owner with approval requests | Each request costs the agent rent; nothing is paid without the owner | Requests expire after a day and anyone can close them (`expire_payment`); pause stops new ones | "cannot expire a payment that is still waiting", "refuses to approve an expired payment, and lets anyone close it" |
| 15 | Malicious merchant | It only gets what the agent paid it, within the rules | The merchant cannot pull funds; the demo merchant also checks every payment on-chain before delivering | `agent/src/merchant.ts` |
| 16 | Owner approves a stale request days later, after forgetting the context | Nothing is paid | Pending payments expire after a day (`PaymentExpired`, 6015) | "refuses to approve an expired payment" |

## Off-chain pieces

- **Web dashboard and Android app.** They only build transactions for the owner's wallet to sign;
  the wallet shows what is signed. A compromised frontend could ask the owner to sign something
  harmful (as with any dApp), but it cannot move funds by itself. Both are open source.
- **Approval Blinks** (`/api/actions/approval`). The server only builds an unsigned transaction
  for the wallet that asks, and refuses unless it is the vault's owner. Even if it built a
  transaction for someone else, the program requires the owner's signature (attack 7). Anyone
  holding the link can see the payment's details, which are public on-chain anyway.
- **Approval alerts.** Only the vault's owner can sign a device up: the server checks the
  owner's signature of a message naming the vault and that device, so a signature can't be
  reused for another device. The webhook only accepts calls carrying the shared secret. An
  alert never moves funds: approving still takes the owner's own transaction.
- **Hosted demo API** (`app/src/app/api/`). It holds two devnet keys: the shared demo agent and the
  faucet. If the server were compromised, the demo agent key is bound by each vault's rules like
  any agent (attacks 1 to 8), and owners can rotate away from it. The faucet only holds devnet
  SOL and the mock USDC mint authority: no real value. Its rate limit is per server instance
  (best effort).
- **Secrets.** Keypairs are never committed: `agent/.keys/` is git-ignored, the server keys are
  Vercel environment variables without the `NEXT_PUBLIC_` prefix.

## Known limitations

- **Daily window.** The daily cap resets at 00:00 UTC (unix day), not on a rolling 24 hours. An
  agent can spend up to `daily_cap` just before midnight and again just after.
- **Approval is an explicit owner decision.** `approve_payment` re-checks the daily cap and the
  payment's age, but not the pause flag or the allowlist: approving while paused, or after
  removing that merchant, still pays. Reject instead if you changed your mind.
- **The number of open pending payments is not capped** (attack 14). They expire after a day and
  each costs the agent rent; a hard cap needs a new vault field, so a migration.
- **Token-2022 extensions.** Mints with transfer hooks are not supported (the transfer would fail);
  with a transfer fee, the merchant receives the amount minus the fee.
- **Upgrade authority.** On devnet the team holds the program's upgrade authority, so the team
  could change the rules. A mainnet release should put the upgrade authority behind a multisig
  (e.g. Squads) or make the program immutable.
- **Not audited.** This is a hackathon project on devnet. Do not use it with real funds.

## Reporting a problem

Open an issue on GitHub, or contact the team privately for anything sensitive.
