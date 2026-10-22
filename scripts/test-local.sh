#!/usr/bin/env bash
# Fallback for `yarn test` (= `anchor test --validator legacy`).
#
# Some sandboxes (no IPv6, e.g. cloud containers) make Anchor think port 8899 is busy, so
# `anchor test` refuses to start its own validator. This script builds the program, starts
# solana-test-validator with the program preloaded, runs the tests, and stops the validator.
set -euo pipefail

cd "$(dirname "$0")/.."

anchor build
PROGRAM_ID=$(solana address -k target/deploy/leash-keypair.json)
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
