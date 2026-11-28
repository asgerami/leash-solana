# Handoff (temporary: delete this file once you have read it)

Written at the end of a cloud session on 27 Nov 2026, for the next session on Amir's own
laptop (Arch Linux). Read `CLAUDE.md`, `HACKATHON.md`, `SPEC.md` and `docs/SUBMISSION.md` too.
After reading, delete this file in its own commit ("Remove the handoff note").

## The situation

- **Dev3Pack Hackathon 2026**, 27–29 Nov. **Submission is due 29 Nov.** Goal: win.
- Leash is **done and live**; what is left is mostly setup, the video and submitting.
- Tracks we are entering (rules were checked on the Dev3Pack dashboard):
  Best App Overall on Solana (2,500/1,500/1,000 USDC), Best Agentic App on Solana (its idea
  list describes Leash almost word for word), Solana Mobile "Best Seeker Mobile App" (Seeker
  phones), Firecrawl, Supabase, and the Ethiopia local track (500 USDC). Skipped on purpose:
  Pollar (needs their SDK and a separate 2-minute video), ElevenLabs, Byte (games).
- Best App Overall requires: a Rust program on devnet with its address in the README (done), a
  **public** repo with setup instructions (make public on 29 Nov), a live demo link (done) and a
  **demo video under 3 minutes** (not recorded yet).
- Solana Mobile requires: a native Android app (Expo, done) that judges install from an APK and
  connect + sign with Mobile Wallet Adapter (see "In progress"), a public repo, an installable APK
  (attached to the GitHub release by CI), and a video showing the wallet flow on a phone or an
  emulator with Solana Mobile's Fake Wallet. Wrapped web apps are rejected; ours is native.
  They also value push notifications (built; needs Firebase setup, below).

## What exists (all pushed to `main`, CI green)

- Program `9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9` on devnet, upgraded on 17 Nov with
  expiring approvals (`expire_payment`, errors 6015/6016). Upgrade authority / deployer:
  `8Tv5hmpmfWpYJ4Eawcs9jSq8HctbqyZwkVm4WrEQkqgA` (~1.73 devnet SOL).
- 36 TypeScript tests + 5 Rust unit tests pass (`./scripts/test-local.sh` builds with the
  `short-ttl` feature so the expiry test can wait 20 s; the deploy script always does a normal build).
- Live site https://leash-solana.vercel.app (Next.js 16.4.5): one-click demo, hosted agent,
  approval Blinks (`/api/actions/approval`, `/actions.json`), `/shop` page with a prompt
  injection that the agent reads **through Firecrawl** (verified live: "read via Firecrawl",
  then `MerchantNotAllowed`).
- Approval alerts (web push + FCM) via a Helius webhook; sign-ups stored in **Supabase**
  (`supabase/alerts.sql`). Live, `/api/webhooks/helius` answers "Alerts are not configured"
  until the Vercel variables below are set. Fully tested locally, not yet live.
- Android app in `mobile/` (Expo SDK 55, Mobile Wallet Adapter via
  `@wallet-ui/react-native-web3js`). CI builds the APK (artifact `leash-android`; also attached
  to GitHub releases).
- Docs: README (try-it guide, tracks table), SPEC, SECURITY (threat model), DEMO (video
  script under 3 minutes, setup guides), `docs/SUBMISSION.md` (paste-ready submission text).
- Pitch deck: a claude.ai artifact, https://claude.ai/artifact/Mr81L3XBEgVmxryoQgJaD6 (private;
  Amir shares it from its Share menu). Not yet updated for Firecrawl; team names are a placeholder.

## In progress: Android emulator smoke test

`.github/workflows/android-smoke.yml` (run by hand from the Actions tab) builds an x86_64 APK and
Solana Mobile's Fake Wallet, then `mobile/e2e/smoke.sh` drives an emulator: connect the wallet,
get test funds, create a vault, with screenshots and logcat in the `android-smoke` artifact.

- Earlier runs showed: the APK **installs and launches without crashing**, shows the Connect
  screen, and Connect opens the Fake Wallet's authorize screen with our name and icon.
- They failed only because of test bugs (disk space, APK path, tapping the "AUTHORIZE DAPP"
  heading instead of the button), all fixed.
- Runs 46061689656 and 46064792800 reached the wallet's Authorize screen, but the script tapped
  the "AUTHORIZE DAPP" heading instead of the button (touch log: x=107, y=104). Cause: a Python
  bug in its text matcher (an XML element without children counts as false). Fixed; the script
  now also prefers tappable elements and retries until the wallet screen closes.
- Run 46068529990: **connecting the wallet works** (the Fake Wallet authorized Leash) and the
  faucet works. Its "Create vault" tap missed because the green "sent" banner hid itself just
  before the tap and the button moved up; the script now waits for it.
- Run 46072569809: the wallet **signed** "Create vault", but devnet answered "Blockhash not
  found" (the test waited ~75 s on the wallet screen; also the app used a "confirmed"
  blockhash, which a wallet checking against finalized state does not know yet). Fixed: the
  app now uses a finalized blockhash (`mobile/src/lib/provider.ts`), the test taps faster.
- Run 46076514095: **the whole wallet flow works on chain.** Connect, faucet, then "Create
  vault" was authorized, signed and sent by the Fake Wallet, and devnet ran InitializeVault +
  Deposit + AddMerchant successfully (22:47:53 UTC, signer FS9K9b...CxjRh). The app still did not
  show the vault screen within 2 minutes; that run saved no screenshots (a "|" in a file name).
- Run 46079123586: the app showed "Vault created" but stayed on the setup screen. Its reload
  needed the vault, balance, pending list and activity to all load; one of them kept failing
  on the phone (the same reads work from Node), so the error was swallowed. Fixed in
  `mobile/src/lib/useLeash.ts`: the vault shows as soon as it loads, a failing part keeps its
  last value, and the error is shown and logged ("Leash refresh failed:" in logcat). Its
  "Leash crashed" was Gmail crashing in the emulator; the check now only counts Leash.
- Run 46082368567 logged the failing reload: "undefined is not a function" while reading the
  vault. Likely cause: on Hermes, `Buffer.subarray()` returns a plain Uint8Array, and Anchor's
  decoder then calls `readUIntLE` on it. Fixed in `mobile/polyfill.js` (subarray returns a
  Buffer); the app also logs which read fails, with its stack, and CI keeps the source map.
- Run 46085398018 never reached the app: the emulator's launcher froze ("isn't responding"
  dialog). The test now hides and dismisses those dialogs.
- Run **46088305412** (with that fix) was still running at handoff. Check it:
  `gh run view 46088305412`. Passing = "seen: Vault balance". If not, its log names the step
  that fails ("Leash refresh failed (...)"), and the artifact has the source map.

## Left to do

Amir (accounts and things only he can do; step-by-step guides were given in chat and are in
`DEMO.md`):

1. Faucet wallet `HD7xr98i5XFXvMHU3rVJpzB2RMVRBuAh9PhdSr2iTuqB` has ~0.47 devnet SOL (each
   visitor gets 0.03). Top it up, e.g. `solana transfer` 1 SOL from the deployer keypair.
2. Supabase project: run `supabase/alerts.sql`; Vercel env `SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY`.
3. Firebase (Android app `com.leashsolana.app`): GitHub secret `GOOGLE_SERVICES_JSON` (contents of
   google-services.json); Vercel env `FIREBASE_SERVICE_ACCOUNT` (service account key JSON). Then
   re-run CI to rebuild the APK with it.
4. Vercel env from `vercel-alerts.env` (sent in chat): `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
   `VAPID_PRIVATE_KEY`, `HELIUS_WEBHOOK_SECRET`. Optional `FIRECRAWL_API_KEY`. Helius webhook:
   devnet, type raw, account = program id, URL `/api/webhooks/helius`, auth header = the secret.
   Redeploy Vercel. Test: dashboard, "Get an alert on this device", run the demo.
5. Record the video (OBS + scrcpy for the phone; script in `DEMO.md`; < 3 min; show the phone's
   wallet connect and sign). Upload unlisted.
6. Fill placeholders: team names (deck cover, `docs/SUBMISSION.md`), video and deck links.
7. **29 Nov:** make the repo public, publish release `v1.0.0` (CI attaches
   `leash-v1.0.0.apk`; check it appears), submit on the Dev3Pack dashboard with the text from
   `docs/SUBMISSION.md`.
8. Bootcamp: the Rust exercises are done (PR #40, all 37 tests pass); the quizzes are Amir's to
   take himself. Per the course's `AI_POLICY.md`, do not write bootcamp solutions or quiz answers
   for him; explaining concepts is fine.

Possible improvements if time allows: update the deck's demo slide for Firecrawl; once alerts
are configured, test them live end to end.

## Things to know

- **Commits**: authored as Amir. **Never** add Co-Authored-By, "Generated with Claude" or any AI
  attribution to commits, PRs or files (also in `CLAUDE.md`). Small, logical commits; push to `main`.
- Key notes (where every key and secret is; local only, not in git): `~/leash-keys/KEYS.md` on
  Amir's laptop, next to the key files themselves.
- Never commit keypairs or secrets. Amir has the deployer and program keypairs (sent as files)
  and the demo agent and faucet keys (in `vercel-demo.env` and Vercel). No deploy is planned.
- Anchor: if the `anchor` command tries to install Solana 4.1.2 and fails, run
  `~/.avm/bin/anchor-1.2.1` directly. Never run `anchor keys sync`.
- The program account layouts must not change (live on devnet); see `SPEC.md`.
- Explain things to Amir simply and step by step; he prefers short, concrete instructions.
