#!/usr/bin/env bash
# Deploys Leash to devnet, or upgrades it if it is already deployed.
#
#   ./scripts/deploy-devnet.sh <deployer-keypair.json> [program-keypair.json]
#
# - deployer: pays for the deploy and becomes the upgrade authority. Keep it safe.
# - program keypair: decides the program address. Defaults to target/deploy/leash-keypair.json.
#   Only needed for the first deploy; upgrades are authorized by the deployer.
# Needs about 3 devnet SOL for the first deploy (https://faucet.solana.com).
set -euo pipefail
cd "$(dirname "$0")/.."

DEPLOYER=${1:?"usage: $0 <deployer-keypair.json> [program-keypair.json]"}
PROGRAM_KEYPAIR=${2:-target/deploy/leash-keypair.json}

PROGRAM_ID=$(solana address -k "$PROGRAM_KEYPAIR")
DECLARED_ID=$(grep -oP 'declare_id!\("\K[^"]+' programs/leash/src/lib.rs)
if [[ "$PROGRAM_ID" != "$DECLARED_ID" ]]; then
  echo "Program keypair is $PROGRAM_ID but lib.rs declares $DECLARED_ID." >&2
  echo "Pass the team's program keypair (leash-program-keypair.json). Don't run 'anchor keys sync'." >&2
  exit 1
fi

echo "Deployer: $(solana address -k "$DEPLOYER") ($(solana balance -k "$DEPLOYER" -u devnet))"
echo "Program:  $PROGRAM_ID"

anchor build
# --use-rpc: send the upload through the RPC endpoint instead of straight to validators
# (direct QUIC connections are often blocked on cloud machines and some networks).
# --max-sign-attempts: retry chunks that the free public RPC drops.
solana program deploy target/deploy/leash.so \
  --url devnet \
  --use-rpc \
  --max-sign-attempts 50 \
  --keypair "$DEPLOYER" \
  --program-id "$PROGRAM_KEYPAIR" \
  --upgrade-authority "$DEPLOYER"

solana program show "$PROGRAM_ID" --url devnet
echo "Explorer: https://explorer.solana.com/address/$PROGRAM_ID?cluster=devnet"
