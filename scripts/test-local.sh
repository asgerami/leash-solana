#!/usr/bin/env bash
# Fallback for `yarn test` (= `anchor test --validator legacy`).
#
# Some sandboxes (no IPv6, e.g. cloud containers) make Anchor think port 8899 is busy, so
# `anchor test` refuses to start its own validator. This script builds the program, starts
# solana-test-validator with the program preloaded, runs the tests, and stops the validator.
set -euo pipefail

cd "$(dirname "$0")/.."

# --ignore-keys: tests don't need the real program keypair; the program is loaded below at
# the address declared in lib.rs, whatever keypair is in target/deploy.
# --features short-ttl: pending payments expire after 20 seconds instead of a day, so the
# expiry tests can watch it happen (LEASH_TEST_PENDING_TTL tells them the value). The deploy
# script runs its own normal `anchor build`, so this test build is never deployed.
anchor build --ignore-keys -- --features short-ttl
export LEASH_TEST_PENDING_TTL=20
PROGRAM_ID=$(grep -oP 'declare_id!\("\K[^"]+' programs/leash/src/lib.rs)
LEDGER=$(mktemp -d)

solana-test-validator --reset --quiet --ledger "$LEDGER" \
  --bpf-program "$PROGRAM_ID" target/deploy/leash.so >"$LEDGER/validator.log" 2>&1 &
VALIDATOR_PID=$!
trap 'kill $VALIDATOR_PID 2>/dev/null || true; rm -rf "$LEDGER"' EXIT

# Wait until the validator answers RPC calls.
for _ in $(seq 1 60); do
  solana cluster-version -u localhost >/dev/null 2>&1 && break
  sleep 1
done

anchor test --skip-local-validator --skip-deploy --skip-build
