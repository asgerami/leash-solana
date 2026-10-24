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
- Yarn workspaces: `sdk/` (`@leash/sdk`, shared client), `app/` (Next.js 16 dashboard), `agent/`
  (demo agent + mock merchant). The dashboard and agent only talk to the program through the SDK.
- `mobile/` is the Android app (Expo SDK 55, React Native). It is **not** a yarn workspace: it
  uses npm (`mobile/package-lock.json`) and bundles the SDK from `../sdk/src` (see
  `mobile/metro.config.js`). It also only talks to the program through the SDK, so SDK code
  must stay React Native compatible (no Node-only APIs such as `fs`; import `Buffer` from
  `buffer`).
- After changing the program's interface, run `anchor build && yarn sync-idl` so the SDK's copy
  of the IDL (`sdk/src/idl/`) matches.
- `app/AGENTS.md` (from Next.js): Next 16 differs from older versions; read the docs bundled in
  `node_modules/next/dist/docs/` before changing app code.
- Every rule enforced in `agent_pay` must have a test, including a test for its rejection.
- **Never change account layouts** (`Vault`, `MerchantEntry`, `PendingPayment` fields) without a
  migration: the program is live on devnet and existing accounts would stop deserializing
  (see SPEC.md, "Upgrades and account layouts").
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
- Dashboard: `yarn app` (dev), `yarn --cwd app build`, `yarn --cwd app lint`.
- Android app: `cd mobile && npm install`, `npx tsc --noEmit` (typechecks the app and the SDK),
  `npm run bundle` (Android JS bundle). The APK is built by CI (`.github/workflows/ci.yml`,
  artifact `leash-android`); locally, `npx expo run:android` needs the Android SDK and a device.
- Agent demo: see `DEMO.md`. Keys live in `agent/.keys/` (git-ignored); never commit keypairs.
- Devnet deploy: `./scripts/deploy-devnet.sh <deployer-keypair.json> [program-keypair.json]`.
  The deployer and program keypairs are kept by the team outside the repo.
- The program id is fixed: `9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9`. Its keypair is not
  committed. On a fresh checkout, copy the team's `leash-program-keypair.json` to
  `target/deploy/leash-keypair.json` before deploying. Do **not** run `anchor keys sync`
  (it would replace the id). Without that keypair, build with `anchor build --ignore-keys` and
  test with `./scripts/test-local.sh` (it loads the program at the declared id).
- In cloud containers, `avm install` may fail on attestation; `avm install 1.2.1 --from-source`
  works. If `avm` tries to install a different Solana version, call `~/.avm/bin/anchor-1.2.1`
  directly instead of the `anchor` proxy.
