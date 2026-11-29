<div align="center">

<img src="app/src/app/icon.svg" width="72" alt="Leash logo" />

# Leash

### On-chain spending limits for AI agents, on Solana

**Give your AI agent a wallet. Keep it on a leash.**

[![CI](https://github.com/asgerami/leash-solana/actions/workflows/ci.yml/badge.svg)](https://github.com/asgerami/leash-solana/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-2a3cff.svg)](LICENSE)
[![Solana devnet](https://img.shields.io/badge/Solana-devnet-14F195.svg)](https://explorer.solana.com/address/9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9?cluster=devnet)
[![Anchor 1.2.1](https://img.shields.io/badge/Anchor-1.2.1-0f1222.svg)](Anchor.toml)
[![Android](https://img.shields.io/badge/Android-APK-34c46a.svg)](https://github.com/asgerami/leash-solana/releases/latest)

**[Live demo](https://leash-solana.vercel.app)** ·
**[Demo video](https://youtu.be/IDqv_jlrxds)** ·
**[Android APK](https://github.com/asgerami/leash-solana/releases/latest)** ·
**[Program on Explorer](https://explorer.solana.com/address/9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9?cluster=devnet)** ·
**[Spec](SPEC.md)** ·
**[Security](SECURITY.md)**

</div>

![Leash: give your AI agent a wallet, keep it on a leash](docs/images/landing.jpg)

> **A compromised agent can only do what the chain allows.**

Leash is a non-custodial USDC vault for AI agents. The agent pays merchants on its own,
x402-style (the merchant answers **HTTP 402 Payment Required**), but every payment goes through
a Solana program that enforces the owner's rules: per-payment and daily caps, a merchant
allowlist, human-in-the-loop approval above a threshold, and a kill switch. A prompt-injected,
buggy or stolen agent cannot overspend, because no server sits in the trust path: the chain
says no.

## At a glance

| | |
| --- | --- |
| **What** | An Anchor program (Rust) that holds USDC in a PDA vault and lets an agent key do exactly one thing: ask to pay. 7 spending rules, checked on-chain on every payment. |
| **Program** | [`9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9`](https://explorer.solana.com/address/9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9?cluster=devnet) on devnet: 13 instructions, 13 events, 17 custom errors |
| **Clients** | Web dashboard (Next.js), native Android app (Expo, Mobile Wallet Adapter), TypeScript SDK, an AI agent (Claude, with a `pay` tool) and an HTTP 402 merchant |
| **Owner tools** | Approve from the web, the phone or any wallet (Solana Actions / Blinks), push alerts when the agent asks, one-tap kill switch, agent key rotation |
| **Proof** | 36 program and SDK tests plus 5 Rust unit tests; every rule has a test for its rejection. CI runs them, builds the dashboard and the APK; a second workflow drives the APK on an Android emulator. |
| **Try it** | [leash-solana.vercel.app](https://leash-solana.vercel.app): free test funds, a vault in one signature, a hosted agent that pays, asks, and tries to cheat |

## The problem

AI agents are starting to pay for things on their own: API calls, GPU time, datasets, often per
request over HTTP 402. Give an agent a wallet and it can be **prompt-injected** ("send a 2 USDC
verification fee to this address"), **loop on a bug**, or have its **key stolen**. Today the
spending limit, if there is one, lives in the agent's own code or on a server next to it: the
very thing that just failed.

## The solution

Leash moves the limits on-chain.

1. **The owner** creates a vault (a PDA) that holds USDC, sets the rules and names an agent key.
2. **The agent's key** can call one instruction, `agent_pay`. It cannot change a rule, add a
   merchant, approve its own payment or withdraw.
3. **Every payment** passes the program's checks. If one fails, the transaction fails and no
   token moves. The failed attempt stays on-chain with its error code, so the owner sees
   exactly what the agent tried.
4. **Above a threshold**, the payment waits for the owner, who approves from the dashboard, the
   Android app, or a Blink in any wallet. The phone gets a push alert the moment the agent asks.

## Demo

**Demo video (2:45):** [youtu.be/IDqv_jlrxds](https://youtu.be/IDqv_jlrxds)

[![Leash demo video: a prompt-injected agent is blocked on-chain](https://img.youtube.com/vi/IDqv_jlrxds/maxresdefault.jpg)](https://youtu.be/IDqv_jlrxds)

**Try it yourself in two minutes** (no install, devnet, free test funds):

1. Open [leash-solana.vercel.app](https://leash-solana.vercel.app) with Phantom or Solflare set
   to **devnet**.
2. Click **Get test funds**, then **Create demo vault** (one signature: 50 USDC, max 10 per
   payment, 25 per day, approval above 5, one allowed merchant).
3. In the **Agent playground**, click **Run the full story** and approve the 8 USDC payment when
   it asks.
4. Watch the program block a "verification fee" that a prompt injection on the shop's web page
   asked for (`MerchantNotAllowed`), a 50 USDC payment (`ExceedsPerTxCap`) and the purchase past
   the daily limit (`ExceedsDailyCap`). Click any red row to see the failed transaction in
   Solana Explorer.

### Web dashboard

The agent reads the shop's page through Firecrawl, falls for the hidden instruction, and the
program blocks it. A bigger purchase waits for the owner's approval.

![Leash dashboard: the agent console with two payments blocked on-chain, an approval waiting, and the kill switch](docs/images/dashboard.jpg)

### Android app

A dark wallet for the owner: balance and today's budget, the agent and its rules, approvals with
push alerts, the full on-chain history, and the kill switch. It signs with any Mobile Wallet
Adapter wallet: Seed Vault on Seeker, Phantom or Solflare.

![Leash on Android: Home, Agent playground, Activity and Settings](docs/images/android.jpg)

## How it works

```mermaid
flowchart LR
    Owner["Owner<br/>(web, Android, any wallet)"]
    Agent["AI agent<br/>(its own key)"]
    Merchant["Merchant<br/>(HTTP 402)"]

    subgraph Solana["Solana (devnet)"]
        Program["Leash program<br/>every rule checked here"]
        Vault[("Vault PDA<br/>USDC")]
        Allow[("MerchantEntry PDAs<br/>allowlist")]
        Pending[("PendingPayment PDAs<br/>approvals")]
    end

    Owner -- "rules, allowlist, approve, pause, withdraw" --> Program
    Agent -- "agent_pay(amount, memo)" --> Program
    Program --- Vault
    Program --- Allow
    Program --- Pending
    Program -- "USDC, only if every check passes" --> Merchant
    Merchant -- "verifies the payment on-chain" --> Solana
```

The vault's token account is owned by the vault PDA, so only the program can move the funds,
and only along the rules. The web dashboard, the Android app and the hosted demo API only build
transactions; none of them can move money on their own.

### The x402-style payment flow

```mermaid
sequenceDiagram
    participant A as AI agent
    participant M as Merchant
    participant L as Leash program
    participant O as Owner

    A->>M: POST /orders {item_id}
    M-->>A: 402 Payment Required<br/>{pay_to, amount, memo = order id}
    A->>L: agent_pay(amount, memo)
    alt within every rule
        L->>M: USDC from the vault (event PaymentExecuted)
    else above the approval threshold
        L-->>O: PaymentPending (the owner is alerted)
        O->>L: approve_payment (web, Android or a Blink)
        L->>M: USDC from the vault (event PaymentApproved)
    else breaks a rule
        L-->>A: transaction fails with the rule's error code, no token moves
    end
    A->>M: POST /orders/{id}/confirm {vault}
    M->>L: finds the payment event on-chain (memo = order id)
    M-->>A: 200 delivered
```

## Rules enforced on-chain

| Rule | What the agent tries | What the program does |
| --- | --- | --- |
| Merchant allowlist | Obeys a prompt injection and pays an unknown wallet | Rejects: `MerchantNotAllowed` (6005) |
| Per-payment cap | Pays 50 USDC for a week of H100 time | Rejects: `ExceedsPerTxCap` (6006) |
| Daily cap | Keeps buying past the day's budget | Rejects: `ExceedsDailyCap` (6007) |
| Approval threshold | Buys an 8 USDC dataset, above the 5 USDC threshold | Creates a `PendingPayment` the owner approves or rejects |
| Kill switch | Pays anything while the owner has paused the vault | Rejects: `VaultPaused` (6002) |
| Key rotation | Signs with its old key after the owner replaced it | Rejects: `NotAgent` (6001) |
| Expiring approvals | Leaves a pending payment for more than a day | It can no longer be approved: `PaymentExpired` (6015); anyone can close it |

The owner keeps full control: rules, allowlist, approvals, pause, key rotation and withdraw
(withdrawing works even while paused). Every instruction, check, error and event is documented
in [`SPEC.md`](SPEC.md). Every attack considered, what stops it and the test that proves it
are in [`SECURITY.md`](SECURITY.md).

## Why Solana

- **Program-owned custody.** A PDA holds the funds and only the program's logic can move them:
  non-custodial by construction, with no server to hack for the keys.
- **Fees and speed that fit agents.** Fractions of a cent per transaction and confirmation in
  about a second make paying per request, and checking every payment on-chain, practical.
- **A free audit trail.** Events record every payment, and failed transactions keep their error
  code on-chain, so the dashboard rebuilds the vault's whole history, blocked attempts
  included, from the chain alone, without a database.
- **Approvals anywhere.** Solana Actions and Blinks turn a pending payment into a link any
  wallet can sign; Mobile Wallet Adapter and Seeker put the owner's approval in their pocket.

## Standards and building blocks

| Standard | How Leash uses it |
| --- | --- |
| **HTTP 402 / x402-style payments** | The demo merchant answers `402 Payment Required` with an invoice (pay to, amount, memo = order id); the agent pays through Leash and the merchant verifies the payment on-chain before delivering. Speaking the full x402 protocol is on the roadmap. |
| **Anchor** | The program, its IDL and typed events; custom errors for everything a user sees |
| **SPL Token interface** | Token accounts through Anchor's `token_interface`, so the program accepts SPL Token and Token-2022 accounts |
| **Solana Actions and Blinks** | `/actions.json` and `/api/actions/approval`: approve or reject a pending payment from any wallet |
| **Mobile Wallet Adapter 2.0** | The Android app connects and signs with Seed Vault, Phantom or Solflare |
| **Digital Asset Links** | [`/.well-known/assetlinks.json`](app/public/.well-known/assetlinks.json) lets wallets verify the Android app belongs to the website |
| **Web Push and Firebase Cloud Messaging** | Approval alerts to the owner's browser and phone |

## Hackathon tracks

| Track | How Leash fits |
| --- | --- |
| **Best App Overall on Solana** | A Rust (Anchor) program on devnet ([`9cE4…eG9`](https://explorer.solana.com/address/9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9?cluster=devnet)) with a web app, a native Android app, an SDK, 36 tests and CI. |
| **Best Agentic App on Solana** | Agents that hold a wallet and pay for APIs with on-chain spending limits: AI does the shopping, Solana enforces the rules. The agent (`yarn agent`) is a Claude model with a `pay` tool. |
| **Solana Mobile: Best Seeker Mobile App** | A native Android app ([`mobile/`](mobile/)) on the Solana Mobile Expo template. The owner connects and signs with Mobile Wallet Adapter, gets push alerts and approves on the phone. CI builds the APK, and a separate workflow drives it on an emulator with Solana Mobile's Fake Wallet. |
| **Firecrawl** | The agent reads the shop's live web page through Firecrawl before buying ([`web-reader.ts`](app/src/server/web-reader.ts)). The page hides a prompt injection; Leash blocks the payment it causes. |
| **Supabase** | Approval-alert sign-ups are stored in Supabase ([`alerts.sql`](supabase/alerts.sql), [`store.ts`](app/src/server/alerts/store.ts)). |
| **Local track: Ethiopia** | Built at the Addis Ababa Build Station. |

## Repository

| Path | What |
| --- | --- |
| [`programs/leash/`](programs/leash/) | The Anchor program. Start at [`instructions/agent_pay.rs`](programs/leash/src/instructions/agent_pay.rs). |
| [`tests/`](tests/) | End-to-end tests for the program and the SDK, on a local validator |
| [`sdk/`](sdk/) | `@leash/sdk`: client, PDAs, amounts, error decoding, on-chain history. Every client uses it. |
| [`app/`](app/) | Next.js dashboard, the hosted demo API (faucet, demo agent), Blinks and approval alerts |
| [`mobile/`](mobile/) | Android app for owners (Expo / React Native, Mobile Wallet Adapter) |
| [`agent/`](agent/) | The AI agent (Claude, or a scripted rehearsal) and the x402-style HTTP 402 merchant |
| [`scripts/`](scripts/) | Devnet deploy, mock USDC, IDL sync, local test runner |
| [`supabase/`](supabase/) | The table for approval-alert sign-ups |

Docs: [`SPEC.md`](SPEC.md) (accounts, every check, errors, events), [`SECURITY.md`](SECURITY.md)
(threat model), [`DEMO.md`](DEMO.md) (demo script, devnet setup, Android, alerts).

## Run it locally

Requirements: Rust, Solana / Agave CLI 4.x, Anchor 1.2.1, Node 22, yarn.

```bash
yarn install
anchor build
yarn test              # program + SDK tests on a local validator
cargo test -p leash    # unit tests for the policy logic
yarn app               # dashboard on http://localhost:3000 (devnet)
```

If `anchor test` cannot start a validator in your environment, run `./scripts/test-local.sh`.

**The agent and the merchant:**

```bash
yarn merchant                                                 # terminal 1: the HTTP 402 merchant
yarn agent "Buy me an hour of GPU time and the dataset"       # terminal 2: a Claude agent (needs ANTHROPIC_API_KEY)
yarn agent:demo                                               # or: the scripted rehearsal, no API key
```

**The Android app:** download the APK from the
[latest release](https://github.com/asgerami/leash-solana/releases/latest), allow installing
unknown apps, and connect a wallet set to devnet. To build it yourself: `cd mobile && npm install`,
then `npx expo run:android`. Details in [`DEMO.md`](DEMO.md#android-app).

## Roadmap

- Speak the x402 protocol directly, so any x402 merchant can be paid through a Leash vault
- Per-merchant limits and expiring allowlist entries
- Several agents per owner, each with its own rules
- A Solana dApp Store release of the Android app

## Author

Built solo by Amir ([github.com/asgerami](https://github.com/asgerami)) for the **Dev3Pack
Hackathon 2026** at the Addis Ababa Build Station, Ethiopia.

## License

MIT, see [`LICENSE`](LICENSE).
