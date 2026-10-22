#!/usr/bin/env bash
# Copies the IDL and its TypeScript type from `anchor build` into the SDK, so the dashboard
# and the agent can be built without running `anchor build` first. Run after changing the program.
set -euo pipefail
cd "$(dirname "$0")/.."
cp target/idl/leash.json sdk/src/idl/leash.json
cp target/types/leash.ts sdk/src/idl/leash.ts
echo "IDL synced to sdk/src/idl"
