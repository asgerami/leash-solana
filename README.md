# Leash on Solana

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

The owner keeps full control (policy, allowlist, approvals, withdraw). The agent key can only
call `agent_pay`, and cannot raise its own limits.

Built for the Dev3Pack Hackathon 2026 (Addis Ababa Build Station). Runs on devnet.

**Live dashboard:** https://leash-solana.vercel.app (connect a wallet set to Devnet)

**Devnet program:** [`9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9`](https://explorer.solana.com/address/9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9?cluster=devnet)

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

All three clients use one TypeScript SDK (`sdk/`). The dashboard rebuilds the vault's history
from the chain alone, including blocked attempts and the reason the program gave.

## Repository

| Path | What |
| --- | --- |
| `programs/leash/` | The Anchor program. `instructions/agent_pay.rs` is the core. |
| `tests/` | End-to-end tests for the program and the SDK (localnet). |
| `sdk/` | `@leash/sdk`: client, PDAs, amounts, error decoding, on-chain activity. |
| `app/` | Next.js dashboard with wallet adapter. |
| `agent/` | Demo AI agent (scripted, or Claude) and the mock x402-style merchant. |
| `scripts/` | Devnet deploy, mock USDC, IDL sync, local test runner. |

Docs: [`SPEC.md`](SPEC.md) (accounts, every check, errors, events),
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

- Program, SDK, dashboard and demo agent: done and tested (31 TypeScript tests, 4 Rust unit
  tests, plus a browser run of the dashboard).
- Deployed to devnet (program id above).

## Roadmap

- x402 facilitator support, so any x402 merchant can be paid through a Leash vault.
- Per-merchant limits, expiring allowlist entries, multiple agents per vault.
- Approve pending payments from your phone (Solana Mobile).

## License

MIT, see [`LICENSE`](LICENSE).
