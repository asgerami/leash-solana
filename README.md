# Leash on Solana

**Give your AI agent a wallet, keep it on a leash.**

Leash is an Anchor program that holds USDC in a PDA vault and lets an AI agent spend it only
within rules enforced **on-chain**. The chain enforces the limits, not a server, so a
compromised or misbehaving agent cannot overspend.

| Rule | What it does |
| --- | --- |
| Per-transaction cap | No single payment above the cap. |
| Daily cap | Total spend per unix day is capped, and resets each day. |
| Merchant allowlist | The agent can only pay merchants the owner added. |
| Approval threshold | Bigger payments become a `PendingPayment` the owner approves or rejects. |
| Kill switch | The owner pauses the vault and every agent payment fails. |

The owner keeps full control (policy, allowlist, approvals, withdraw). The agent key can only
call `agent_pay`, and cannot raise its own limits.

Built for the Dev3Pack Hackathon 2026 (Addis Ababa Build Station). Runs on devnet.

## Docs

- [`SPEC.md`](SPEC.md): accounts, PDAs, instructions, every check `agent_pay` performs, errors, demo flow.
- [`HACKATHON.md`](HACKATHON.md): hackathon context and roadmap.

## Run it

Requirements: Rust, Solana/Agave CLI 4.x, Anchor 1.2.1, Node 22, yarn.

```bash
yarn install
anchor build
yarn test              # anchor test --validator legacy
cargo test -p leash    # unit tests for the policy logic
```

If `anchor test` cannot start a validator in your environment, run `./scripts/test-local.sh`.

## Layout

```
programs/leash/src/
  lib.rs             instruction entry points
  state.rs           Vault, MerchantEntry, PendingPayment + policy logic (unit tested)
  instructions/      one file per instruction (agent_pay.rs is the core)
  transfer.rs        the single place where tokens leave the vault
  errors.rs events.rs constants.rs
tests/leash.ts       end-to-end tests: happy path, approvals, every rejection
```

## Roadmap

Devnet deploy, a Next.js dashboard (create vault, set limits, spend log, approve pending,
kill switch), and a demo AI agent with a `pay` tool buying from a mock merchant (stretch: x402).

## License

MIT, see [`LICENSE`](LICENSE).
