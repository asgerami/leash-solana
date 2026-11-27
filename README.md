# Leash on Solana

[![CI](https://github.com/asgerami/leash-solana/actions/workflows/ci.yml/badge.svg)](https://github.com/asgerami/leash-solana/actions/workflows/ci.yml)

**Give your AI agent a wallet. Keep it on a leash.**

Leash is an Anchor program that holds USDC in a PDA vault and lets an AI agent spend it only
within rules enforced on-chain. The chain enforces the limits, not a server, so a
compromised, buggy or prompt-injected agent cannot overspend.

![Leash dashboard: paid, pending and blocked payments](docs/dashboard.png)

| Rule | What it does |
| --- | --- |
| Per-transaction cap | No single payment above the cap. |
| Daily cap | Total spend per unix day is capped, and resets each day. |
| Merchant allowlist | The agent can only pay merchants the owner added. |
| Approval threshold | Bigger payments become a `PendingPayment` the owner approves or rejects. |
| Kill switch | The owner pauses the vault and every agent payment fails. Withdraw still works. |
| Key rotation | The owner replaces a leaked agent key; the old key is rejected on-chain. |
| Expiring approvals | A payment the owner doesn't decide on within a day expires; anyone can close it. |

The owner keeps full control (policy, allowlist, approvals, withdraw). The agent key can only
call `agent_pay`, and cannot raise its own limits.

Built for the Dev3Pack Hackathon 2026 (Addis Ababa Build Station). Runs on devnet.

**Live dashboard:** https://leash-solana.vercel.app (connect a wallet set to Devnet)

**Approve from anywhere:** every payment waiting for approval has a Blink (Solana Action) link.
Open it on any device and approve or reject with any Solana wallet, no app needed.

**Approval alerts:** the owner's phone and browser get a push notification the moment the agent
asks for approval ([setup](DEMO.md#approval-alerts-push-notifications)).

**Android app:** approve your agent's payments and flip the kill switch from your phone, with
any Mobile Wallet Adapter wallet (Seed Vault on Seeker, Phantom, Solflare). Every CI run builds
the APK ([how to install](DEMO.md#android-app)).

![Leash on Android: connect, set up, approve, kill switch](docs/mobile.png)

**Devnet program:** [`9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9`](https://explorer.solana.com/address/9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9?cluster=devnet)

## Try it in two minutes

1. Open https://leash-solana.vercel.app with a wallet set to **devnet** (Phantom or Solflare).
2. Click "Get test funds", then "Create demo vault" (one signature).
3. Click "Run the full story" and approve the 8 USDC payment when it asks.
4. Watch the program block a "verification fee" that a prompt injection on the shop's web page
   asked for (`MerchantNotAllowed`), a 50 USDC payment (`ExceedsPerTxCap`) and the purchase past
   the daily limit (`ExceedsDailyCap`).

On Android: install the APK ([how](DEMO.md#android-app)), connect a devnet wallet with Mobile
Wallet Adapter, and do the same from the app.

## Hackathon tracks

| Track | How Leash fits |
| --- | --- |
| Best App Overall on Solana | A Rust (Anchor) program on devnet ([`9cE4…eG9`](https://explorer.solana.com/address/9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9?cluster=devnet)) with a web app, an Android app, an SDK and 36 tests. |
| Best Agentic App on Solana | Autonomous agents that hold a wallet and pay for APIs with on-chain spending limits: AI does the shopping, Solana enforces the rules. |
| Solana Mobile: Best Seeker Mobile App | Native Android app (Expo, `mobile/`) built on the official Solana Mobile Expo template (its Expo SDK, Mobile Wallet Adapter wiring through `@wallet-ui/react-native-web3js`, and polyfills). The owner connects and signs with Mobile Wallet Adapter (Seed Vault on Seeker, Phantom, Solflare) and gets push alerts for approvals. |
| Firecrawl | The demo agent reads the shop's live web page through Firecrawl before buying ([`web-reader.ts`](app/src/server/web-reader.ts)). The page hides a prompt injection; Leash blocks the payment it causes. |
| Supabase | Approval-alert sign-ups are stored in Supabase ([`alerts.sql`](supabase/alerts.sql), [`store.ts`](app/src/server/alerts/store.ts)). |
| Local track: Ethiopia | Built at the Addis Ababa Build Station. |

## How it fits together

```
 Owner (Phantom)                         AI agent (own keypair)
      │                                        │  browse → 402 invoice → pay → confirm
      ▼                                        ▼
 ┌──────────────┐                     ┌─────────────────┐        ┌──────────────────┐
 │  Dashboard   │                     │  agent tools    │ ─HTTP─▶│  Mock merchant   │
 │  (Next.js)   │                     │  pay = agent_pay│        │  402 + on-chain  │
 └──────┬───────┘                     └────────┬────────┘        │  payment check   │
        │ owner instructions                   │ agent_pay        └────────┬─────────┘
        ▼                                      ▼                           │ reads events
 ┌────────────────────────────────────────────────────────────────────────▼─────────┐
 │  Leash program (Solana)   Vault PDA ─ USDC token account ─ MerchantEntry PDAs      │
 │  every rule checked here: signer, pause, allowlist, per-tx cap, daily cap, approval │
 └─────────────────────────────────────────────────────────────────────────────────────┘
```

All the clients (dashboard, Android app, agent, merchant) use one TypeScript SDK (`sdk/`). The dashboard rebuilds the vault's history
from the chain alone, including blocked attempts and the reason the program gave.

## Repository

| Path | What |
| --- | --- |
| `programs/leash/` | The Anchor program. `instructions/agent_pay.rs` is the core. |
| `tests/` | End-to-end tests for the program and the SDK (localnet). |
| `sdk/` | `@leash/sdk`: client, PDAs, amounts, error decoding, on-chain activity. |
| `app/` | Next.js dashboard with wallet adapter, plus the hosted demo API (faucet, demo agent). |
| `mobile/` | Android app (Expo / React Native) for owners, with Mobile Wallet Adapter. |
| `agent/` | Demo AI agent (scripted, or Claude) and the mock x402-style merchant. |
| `scripts/` | Devnet deploy, mock USDC, IDL sync, local test runner. |

Docs: [`SPEC.md`](SPEC.md) (accounts, every check, errors, events),
[`SECURITY.md`](SECURITY.md) (every attack we considered and what stops it),
[`DEMO.md`](DEMO.md) (demo script and setup), [`HACKATHON.md`](HACKATHON.md) (context).

## Quick start

Requirements: Rust, Solana/Agave CLI 4.x, Anchor 1.2.1, Node 22, yarn.

```bash
yarn install
anchor build
yarn test              # program + SDK tests (anchor test --validator legacy)
cargo test -p leash    # unit tests for the policy logic
yarn app               # dashboard on http://localhost:3000 (devnet by default)
```

If `anchor test` cannot start a validator in your environment, run `./scripts/test-local.sh`.
To run the agent demo, follow [`DEMO.md`](DEMO.md).

## Status

- Program, SDK, dashboard and demo agent: done and tested (36 TypeScript tests, 5 Rust unit
  tests, plus a browser run of the dashboard).
- Deployed to devnet (program id above).
- Android app: built and typechecked in CI on every push; APK attached to each run.

## Roadmap

- x402 facilitator support, so any x402 merchant can be paid through a Leash vault.
- Per-merchant limits, expiring allowlist entries, multiple agents per vault.
- Push notifications on the phone when the agent asks for an approval.
- Publish the Android app on the Solana Mobile dApp Store.

## License

MIT, see [`LICENSE`](LICENSE).
