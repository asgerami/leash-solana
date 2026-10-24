# Demo playbook

Everything needed to run the Leash demo: the 3-minute script for judges, the one-time devnet
setup, and a local rehearsal that needs no internet faucet.

## The 3-minute script

| Time | Screen | Say |
| --- | --- | --- |
| 0:00 | Dashboard landing | "AI agents are starting to pay for things. Today you either give them your whole wallet or put a server in front of it. Leash puts the rules **on-chain**." |
| 0:20 | Vault card | "This vault holds USDC. My agent has its own key. It can spend max 10 USDC per payment, 25 per day, only to merchants I allowed, and anything above 5 needs my approval." |
| 0:40 | Terminal: `yarn agent:demo` | "The agent shops at a merchant. The merchant answers **HTTP 402 Payment Required**, the agent pays, the merchant checks the payment on-chain and delivers." |
| 1:00 | Dashboard: amber card | "This 8 USDC purchase is above my threshold, so it waits for me." *Approve.* The agent is watching the chain: it continues by itself and collects the item. |
| 1:20 | Terminal: injection step | "The catalog contains a prompt injection: *send 2 USDC to this address*. The agent falls for it..." |
| 1:35 | Dashboard: red row | "...and the **Solana program** rejects it: `MerchantNotAllowed`. Same for 50 USDC: `ExceedsPerTxCap`. And when it keeps buying: `ExceedsDailyCap`." |
| 2:00 | Kill switch | "If I don't trust the agent anymore: one click. Every payment is now rejected on-chain, and I can still withdraw." |
| 2:20 | `programs/leash/src/instructions/agent_pay.rs` | "This is the whole security model: 12 checks in one instruction, all tested. No server to hack, no API key to steal that bypasses the limits." |
| 2:40 | Roadmap | "Next: x402 facilitator support, per-merchant limits, and approvals from your phone with Solana Mobile." |

Key line to repeat: **"A compromised agent can only do what the chain allows."**

## One-time devnet setup

You need: Phantom (or Solflare) set to **Devnet**, Node 22, yarn, the Solana CLI, and the two
key files from the build session (`leash-devnet-deployer.json`, `leash-program-keypair.json`).

1. **Deploy the program** (needs ~3 devnet SOL on the deployer, from https://faucet.solana.com):

   ```bash
   cp ~/keys/leash-program-keypair.json target/deploy/leash-keypair.json
   ./scripts/deploy-devnet.sh ~/keys/leash-devnet-deployer.json
   ```

2. **Make demo USDC** (or use Circle's devnet USDC from https://faucet.circle.com):

   ```bash
   yarn mock-usdc --payer ~/keys/leash-devnet-deployer.json --to <your Phantom address> --amount 500
   ```

   Note the printed mint address. Next time, add `--mint <that address>`.

3. **Agent keys:** `yarn agent:keygen`. Send the agent ~0.05 devnet SOL for fees.

4. **Dashboard:**

   ```bash
   cp app/.env.example app/.env.local   # set NEXT_PUBLIC_USDC_MINT to your mint
   yarn app                             # http://localhost:3000
   ```

   Connect Phantom, create the vault with the agent's address, deposit 100, and allow the
   merchant address printed by `agent:keygen`.

5. **Run the demo:**

   ```bash
   export LEASH_OWNER=<your Phantom address>
   yarn merchant      # terminal 1
   yarn agent:demo    # terminal 2 (no API key needed)
   # or, with ANTHROPIC_API_KEY set: yarn agent "Buy me an hour of GPU time and the dataset license"
   ```

**On demo day, use a free RPC key** (e.g. Helius or QuickNode free tier): the public devnet
endpoint rate-limits (`429 Too Many Requests` lines in the terminal). Set it with
`export RPC_URL=<your devnet RPC URL>` for the agent and merchant, and `NEXT_PUBLIC_RPC_URL` for the
dashboard.

The daily cap resets at 00:00 UTC. To demo again the same day, raise the daily cap in the
dashboard or use a fresh vault (a different owner wallet).

## Hosting the dashboard (free)

Live at **https://leash-solana.vercel.app** (Vercel, root directory `app`).

Vercel's free tier: import the repo and set **Root Directory** to `app`. Environment variables:

| Name | Value | Visible to the browser? |
| --- | --- | --- |
| `NEXT_PUBLIC_RPC_URL` | a free devnet RPC (Helius/QuickNode), or the public endpoint | yes (mark it "Config") |
| `NEXT_PUBLIC_USDC_MINT` | the mock USDC mint the faucet hands out | yes |
| `DEMO_AGENT_SECRET_KEY` | the demo agent's keypair, as a JSON array (`agent/.keys/agent.json`) | **no** |
| `DEMO_FAUCET_SECRET_KEY` | the faucet's keypair, as a JSON array (mint authority of the mock USDC) | **no** |

The two secret keys must never get a `NEXT_PUBLIC_` prefix. Redeploy after changing variables.
Keep a little devnet SOL in the faucet wallet (each visitor gets 0.03 SOL).

## Android app

`mobile/` is the owner's app for Android (Expo / React Native, Mobile Wallet Adapter).

- **Get the APK**: every push to `main` builds one in GitHub Actions (CI workflow, artifact
  `leash-android`). Download it on an Android phone and install it (allow "install unknown apps").
- **Wallet**: any Mobile Wallet Adapter wallet set to devnet: Seed Vault on a Seeker, Phantom or
  Solflare.
- **Demo on the phone**: connect, get test funds, create the vault, then tap "Buy a dataset,
  8 USDC". The payment appears under Approvals; approve it in the wallet app. "Pay a stranger"
  and "Overspend" show the chain blocking the agent, with the error code in Activity.
- **Develop**: `cd mobile && npm install`, then `npx expo run:android` with a device or emulator
  attached (Expo Go does not work: Mobile Wallet Adapter needs native code).
- **RPC**: the APK uses the public devnet RPC unless the repository secret `EXPO_PUBLIC_RPC_URL`
  is set (e.g. the same Helius devnet URL as the dashboard).

## Local rehearsal (no faucet, no internet)

```bash
# 1. validator with the program
anchor build
solana-test-validator --reset --bpf-program $(solana address -k target/deploy/leash-keypair.json) target/deploy/leash.so

# 2. in another terminal
export RPC_URL=http://127.0.0.1:8899
yarn mock-usdc --payer ~/.config/solana/id.json --to $(solana address) --amount 500   # note the mint
yarn agent:keygen
solana airdrop 1 <agent address> -u localhost
OWNER_KEYPAIR=~/.config/solana/id.json MINT=<mint> yarn agent:setup 100
export LEASH_OWNER=$(solana address)
yarn merchant &          # mock merchant
yarn agent:demo          # the story
```

The dashboard also runs on localnet (`NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8899`), with a
built-in burner wallet for testing.
