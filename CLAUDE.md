# Leash on Solana: project rules

## Before you start

- Read `HACKATHON.md` (event, goal, constraints) and `SPEC.md` (program design) before doing
  any work. They are the source of truth.
- If you change program behaviour (accounts, instructions, checks, errors, events), update
  `SPEC.md` in the same commit.

## Commits and PRs

- **Never** add `Co-Authored-By` trailers, "Generated with Claude", "Claude Code" links, or any
  other AI attribution to commits, PR titles, or PR descriptions.
- Commit in small, logical steps with plain, descriptive messages.

## Code style

- Keep the code simple and well commented. The team must explain every line to judges.
  Prefer an obvious solution over a clever one.
- Program code lives in `programs/leash/src/`. One file per instruction in `instructions/`.
- Every rule enforced in `agent_pay` must have a test, including a test for its rejection.
- Use custom errors from `errors.rs` (not bare Anchor constraint errors) for anything a user
  or judge will see.

## Constraints

- Devnet only. Budget is $0: faucets, free RPC, free hosting. No paid services.
- The project is open source under MIT (`LICENSE`).

## Toolchain

- Anchor 1.2.1 (`[toolchain]` in `Anchor.toml`), Solana/Agave CLI 4.x, Node 22, yarn.
- Build: `anchor build`
- Test: `anchor test --validator legacy` (uses `solana-test-validator`; Surfpool is not required).
  `yarn test` runs the same thing.
- If `anchor test` says "rpc port 8899 is already in use" but nothing is running (happens in
  containers without IPv6), use `./scripts/test-local.sh`: it starts the validator itself.
- Rust unit tests for pure policy logic: `cargo test -p leash`.
- The program keypair (`target/deploy/leash-keypair.json`) is not committed. A fresh checkout
  generates a new program id: run `anchor keys sync` and rebuild. Keep the devnet deploy
  keypair safe once the program is deployed.
- In cloud containers, `avm install` may fail on attestation; `avm install 1.2.1 --from-source`
  works. If `avm` tries to install a different Solana version, call `~/.avm/bin/anchor-1.2.1`
  directly instead of the `anchor` proxy.
