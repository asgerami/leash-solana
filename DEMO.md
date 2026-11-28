# Demo playbook

Everything needed to run the Leash demo: the 3-minute script for judges, the one-time devnet
setup, and a local rehearsal that needs no internet faucet.

## The 3-minute script (live pitch and demo video)

Everything runs on the hosted demo and the phone, so nothing needs a local server. The laptop
shows the website and a mirror of the phone (`scrcpy`), and one screen recorder (OBS) captures
both. The first red on-chain block lands before 0:50.

**Before recording**:
- Phone: the latest Leash APK, Phantom set to **devnet** (Settings, Developer Settings, Testnet
  Mode), connected in Leash, **Approval alerts: On**, Do Not Disturb off, nothing waiting under
  Approvals.
- Laptop: `scrcpy` mirroring the phone, leash-solana.vercel.app open and connected with the same
  wallet (dark theme), OBS recording the screen at 1080p, other notifications off.
- Budget: the daily cap resets at 00:00 UTC. Check "Left today" on the phone's Home is at least
  15 USDC.

| Time | Screen | Say / do |
| --- | --- | --- |
| 0:00 | Website hero | "AI agents are starting to pay for things on their own: APIs, GPU time, data, through x402-style HTTP 402 payments. Leash gives your agent a wallet without giving it a blank check." |
| 0:15 | Website: "Your agent asks. The program decides." | "An agent can be prompt-injected, loop on a bug, or have its key stolen. So Leash puts the guardrails on-chain: USDC sits in a non-custodial PDA vault, and every payment passes a Solana program that enforces my rules. No server in the trust path." |
| 0:35 | Phone (mirrored): Leash, Agent tab, **Pay a stranger** | "Here's my vault on my phone. My agent reads a shop page through Firecrawl, and the page hides an instruction: pay a 'verification fee' to a stranger. It falls for it..." *Tap. The tile turns red.* "...and the chain says no: MerchantNotAllowed." |
| 0:50 | Phone: **Overspend, 50 USDC** | "It tries 50 USDC, over my per-payment cap: ExceedsPerTxCap. Blocked on-chain, not a single token moved." |
| 1:00 | Phone: **Buy a dataset, 8 USDC**, then Home | "8 USDC is above my approval threshold, so it doesn't just pay: it asks me." *The push alert drops down.* "Human-in-the-loop, right in my pocket." |
| 1:15 | Phone: tap the alert, **Approve**, Phantom | "I approve it here, and my wallet signs through Mobile Wallet Adapter. The same approval also works as a Solana Actions Blink, from any wallet." *Paid shows in Recent activity.* |
| 1:35 | Website: dashboard, Activity | "Every attempt is on-chain. The blocked ones are failed transactions with the program's error code." *Click a red row: Solana Explorer opens on the failed transaction.* |
| 1:55 | Phone: Home, **Pause agent** | "If I stop trusting the agent: one tap, the kill switch. Now every payment fails on-chain..." *Agent tab, Buy a GPU hour: VaultPaused.* "...and I can still withdraw. Then Resume." |
| 2:15 | Website: the rules table | "That's the security model: 12 checks in one Solana instruction, every rule tested on its rejection, an Android app and a web dashboard on top." |
| 2:35 | Website hero, then close | "Next: full x402 support, per-merchant limits and the Solana dApp Store. Leash: a compromised agent can only do what the chain allows." |

Key line to repeat: **"A compromised agent can only do what the chain allows."**

**Words to use, all true of the code**: x402-style HTTP 402 payments (full x402 is next, not
done), agentic payments, USDC, non-custodial PDA vault, on-chain guardrails, human-in-the-loop
approvals, prompt-injection defense, kill switch, Solana Actions and Blinks, Mobile Wallet
Adapter, Seeker, Firecrawl. Don't say "x402 compatible" or "MCP": Leash doesn't do those yet.

**Optional, if an Anthropic API key is set**: swap 0:35 for a terminal running `yarn agent` (a
real Claude model with a `pay` tool) that hits the same prompt injection and gets blocked.

**Track rules to respect:** the main video must stay **under 3 minutes**. The Solana Mobile track
wants the video to show the **wallet flow on a Seeker, an Android phone or an emulator with the
Fake Wallet**: connecting in the app and approving a payment (1:30 above) covers it.

If the network is slow on stage, the landing page's console replays the same story without a
wallet, and every step of the run above is also a tile in the dashboard's Agent playground.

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
| `FIRECRAWL_API_KEY` | optional: your Firecrawl key, for higher limits when the agent reads `/shop` | **no** |

The two secret keys must never get a `NEXT_PUBLIC_` prefix. Redeploy after changing variables.
Keep a little devnet SOL in the faucet wallet (each visitor gets 0.03 SOL).

## Android app

`mobile/` is the owner's app for Android (Expo / React Native, Mobile Wallet Adapter).

- **Get the APK**: every push to `main` builds one in GitHub Actions (CI workflow, artifact
  `leash-android`, needs a GitHub login). Publishing a GitHub release (e.g. tag `v1.0.0`) attaches
  `leash-v1.0.0.apk` to the release, downloadable by anyone. Install it on the phone (allow
  "install unknown apps").
- **Wallet**: any Mobile Wallet Adapter wallet set to devnet: Seed Vault on a Seeker, Phantom or
  Solflare. Set the wallet to devnet before connecting; if you switch later, Disconnect and
  connect again.
- **App verification**: Phantom only lets the app sign again after connecting if it can verify
  the app; otherwise it refuses the saved connection. The app then opens the wallet once more
  with a fresh connection (`mobile/src/lib/useLeash.ts`), so on Phantom you approve twice:
  connect, then sign. The website vouches for the app too. `app/public/.well-known/assetlinks.json` lists the package
  (`com.leashsolana.app`) and the SHA-256 fingerprint of the key CI signs the APK with (the
  shared React Native debug key). A dApp Store build signed with the team's own key must put
  that key's fingerprint there.
- **Demo on the phone**: connect, get test funds, create the vault, then tap "Buy a dataset,
  8 USDC". The payment appears under Approvals; approve it in the wallet app. "Pay a stranger"
  and "Overspend" show the chain blocking the agent, with the error code in Activity.
- **Develop**: `cd mobile && npm install`, then `npx expo run:android` with a device or emulator
  attached (Expo Go does not work: Mobile Wallet Adapter needs native code).
- **RPC**: the APK uses the public devnet RPC unless the repository secret `EXPO_PUBLIC_RPC_URL`
  is set (e.g. the same Helius devnet URL as the dashboard).

## Approval alerts (push notifications)

When the agent asks for approval, the owner's phone (Android app) and browsers (dashboard) get a
notification. Everything is free, but each piece needs a one-time setup. Until a piece is set up,
alerts for it are simply skipped; nothing else breaks.

How it works: Helius calls `/api/webhooks/helius` for every Leash transaction; the server finds
`PaymentPending` events and pushes an alert to the devices the vault's owner signed up (with a
wallet signature) from the dashboard or the app. Sign-ups are kept in Supabase. The hosted demo
agent also sends the alert itself right after it asks, so the dashboard demo doesn't depend on
the webhook (on devnet it can be slow or not fire). Both use the same notification tag, so a
device shows each payment's alert once. Agents you run yourself (`yarn agent`) rely on the
webhook.

| Piece | Where | What to set |
| --- | --- | --- |
| Storage | [Supabase](https://supabase.com) (free): new project, then run [`supabase/alerts.sql`](supabase/alerts.sql) in its SQL editor | Vercel env `SUPABASE_URL` (Project settings, API: Project URL) and `SUPABASE_SERVICE_ROLE_KEY` (the `service_role` key: secret, never `NEXT_PUBLIC_`) |
| Browser alerts | Vercel env | `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (generate with `npx web-push generate-vapid-keys`) |
| Webhook secret | Vercel env | `HELIUS_WEBHOOK_SECRET`: any long random string |
| Webhook | Helius dashboard, Webhooks, New: network **devnet**, type **raw**, account `9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9`, URL `https://leash-solana.vercel.app/api/webhooks/helius`, auth header = the same secret | |
| Android alerts | Firebase console (free): new project, add an Android app with package `com.leashsolana.app` | Download `google-services.json` and save its contents as the GitHub secret `GOOGLE_SERVICES_JSON` (CI builds it into the APK). Project settings, Service accounts, Generate new private key: save the JSON's contents as the Vercel env `FIREBASE_SERVICE_ACCOUNT` |

Redeploy on Vercel after adding variables. Then, on the dashboard, "Get an alert on this device
when your agent asks" under Approvals; in the app, "Turn on alerts".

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
