# Leash: program specification

Leash is an Anchor program that holds USDC in a vault controlled by a PDA. An AI agent can
spend from the vault, but only within rules stored and enforced **on-chain**. If the agent's key
leaks or the agent misbehaves, the worst it can do is spend within the limits the owner set.

This document is the source of truth for the program's design. When the code changes, update it.

## Roles

| Role | Who | Can do |
| --- | --- | --- |
| **Owner** | Human wallet that created the vault | Everything: set policy, manage the merchant allowlist, approve or reject pending payments, pause/unpause, rotate the agent key, withdraw. |
| **Agent** | A separate keypair used by the AI agent | Only `agent_pay`. It cannot change limits, add merchants, unpause, or withdraw. |
| Anyone | Any wallet | `deposit` (top up the vault). |

The owner and the agent must be different keys.

## Accounts and PDAs

All amounts are in the mint's base units (USDC has 6 decimals, so `1_000_000` = 1 USDC).

### `Vault` (PDA)

Seeds: `["vault", owner]`, so one vault per owner wallet.

| Field | Type | Meaning |
| --- | --- | --- |
| `owner` | `Pubkey` | Full control. |
| `agent` | `Pubkey` | The only key allowed to call `agent_pay`. |
| `mint` | `Pubkey` | The token the vault holds (devnet USDC). |
| `per_tx_cap` | `u64` | Max amount of a single payment. |
| `daily_cap` | `u64` | Max total paid out to merchants per unix day. |
| `approval_threshold` | `u64` | Payments **above** this amount wait for owner approval. |
| `paused` | `bool` | Kill switch. While `true`, `agent_pay` always fails. |
| `current_day` | `i64` | Unix day (`unix_timestamp / 86400`) that `spent_today` refers to. |
| `spent_today` | `u64` | Amount paid to merchants during `current_day`. |
| `next_payment_id` | `u64` | Counter used to derive the next `PendingPayment` address. |
| `bump` | `u8` | PDA bump, used when the vault signs token transfers. |

### Vault token account (ATA)

The associated token account of the `Vault` PDA for `mint`. The vault PDA is its authority,
so tokens can only leave through this program. Created by `initialize_vault` with
`init_if_needed`: the address is public, so anyone could create this ATA before the owner
initializes. With plain `init` that would lock the owner out forever (one vault per owner).
Reusing it is safe because only the associated token program can create an account at this
address, and it always has the vault as authority and `mint` as mint.

### `MerchantEntry` (PDA)

Seeds: `["merchant", vault, merchant_wallet]`.

| Field | Type | Meaning |
| --- | --- | --- |
| `vault` | `Pubkey` | The vault this entry belongs to. |
| `merchant` | `Pubkey` | The merchant's wallet. Payments go to a token account owned by this wallet. |
| `bump` | `u8` | PDA bump. |

**A merchant is allowlisted if and only if its `MerchantEntry` account exists.** Only the
program can create an account at a PDA address, and it only does so in `add_merchant` (owner
only). `remove_merchant` closes the account. A PDA-per-merchant allowlist has no size limit and
costs one cheap lookup per payment.

### `PendingPayment` (PDA)

Seeds: `["pending", vault, payment_id (u64, little-endian)]`, where `payment_id` is
`vault.next_payment_id` at the time of the request.

| Field | Type | Meaning |
| --- | --- | --- |
| `vault` | `Pubkey` | The vault the payment would be paid from. |
| `payment_id` | `u64` | Sequential id within the vault. |
| `merchant` | `Pubkey` | Merchant wallet to pay. |
| `amount` | `u64` | Amount requested. |
| `memo` | `String` (max 64 bytes) | Order id / reason from the agent. |
| `created_at` | `i64` | Unix timestamp of the request. |
| `bump` | `u8` | PDA bump. |

The agent pays the rent when it creates a pending payment. The account is closed (rent goes
back to the agent) when the owner approves or rejects it, or when it expires. History lives in
events, not accounts.

**Expiry.** A pending payment can wait `PENDING_TTL_SECONDS` (86,400 seconds, one day) from
`created_at`. After that it can no longer be approved (`PaymentExpired`), and anyone can close
it with `expire_payment`. Expiry uses the existing `created_at` field, so the account layout is
unchanged. (Test builds use the `short-ttl` feature: 20 seconds.)

## Instructions

| Instruction | Signer | What it does |
| --- | --- | --- |
| `initialize_vault(per_tx_cap, daily_cap, approval_threshold)` | owner | Creates the `Vault` PDA and its token account, sets the agent and the initial policy. |
| `deposit(amount)` | anyone | Moves tokens from the depositor's token account into the vault. |
| `set_policy(per_tx_cap, daily_cap, approval_threshold)` | owner | Replaces the limits. |
| `add_merchant()` | owner | Creates the `MerchantEntry` for a merchant wallet. |
| `remove_merchant()` | owner | Closes the `MerchantEntry` (rent back to the owner). |
| `agent_pay(amount, memo)` | agent | Pays an allowlisted merchant, or creates a `PendingPayment` if the amount is above the approval threshold. |
| `approve_payment()` | owner | Executes a `PendingPayment` and closes it. |
| `reject_payment()` | owner | Closes a `PendingPayment` without paying. |
| `expire_payment()` | anyone | Closes a `PendingPayment` older than `PENDING_TTL_SECONDS`, without paying (rent to the agent). |
| `withdraw(amount)` | owner | Moves tokens from the vault to the owner's token account. Works while paused. |
| `set_agent()` | owner | Replaces the agent key (`new_agent` account). The old key can no longer call `agent_pay`. Recovery from a leaked key: `pause`, then `set_agent`, then `unpause`. |
| `pause()` / `unpause()` | owner | Flips the kill switch. |

### Policy validation (`initialize_vault`, `set_policy`)

- `per_tx_cap > 0`, `daily_cap > 0` (`InvalidPolicy`)
- `per_tx_cap <= daily_cap` (`InvalidPolicy`): a single payment can never be larger than a day's budget.
- `approval_threshold` can be anything. If `approval_threshold >= per_tx_cap`, approvals never
  happen. If it is `0`, every payment needs approval.
- `initialize_vault` and `set_agent` also require `agent != owner` (`InvalidAgent`).

### `agent_pay`: every check, in order

Accounts: `agent` (signer), `vault`, `merchant` (wallet), `merchant_entry`, `mint`,
`vault_token_account`, `merchant_token_account`, `pending_payment` (optional), token, associated
token and system programs.

Account checks (Anchor constraints, before the handler runs):

1. **Signer is the vault's agent.** `agent` must sign and equal `vault.agent`, else `NotAgent`.
   The owner is not the agent, so the owner cannot use this instruction either.
2. **Correct mint.** `mint` must equal `vault.mint`, else `WrongMint`.
3. **Real vault token account.** `vault_token_account` must be the vault's ATA for `mint`.
4. **Merchant token account belongs to the merchant.** `merchant_token_account.mint == mint`
   and `merchant_token_account.owner == merchant`. The agent cannot redirect funds to a
   different account.
5. **Allowlist address.** `merchant_entry` must be at `["merchant", vault, merchant]`.

Handler checks:

6. **Not paused.** `vault.paused == false`, else `VaultPaused`.
7. **Amount is positive.** `amount > 0`, else `InvalidAmount`.
8. **Memo length.** `memo.len() <= 64` bytes, else `MemoTooLong`.
9. **Merchant is allowlisted.** `merchant_entry` exists and is owned by this program, else
   `MerchantNotAllowed`.
10. **Per-transaction cap.** `amount <= vault.per_tx_cap`, else `ExceedsPerTxCap`.
11. **Daily cap.** First roll the day: if `today = unix_timestamp / 86400` differs from
    `vault.current_day`, set `current_day = today` and `spent_today = 0`. Then require
    `spent_today + amount <= daily_cap`, else `ExceedsDailyCap`.
12. **Approval threshold.**
    - `amount <= approval_threshold`: `pending_payment` must **not** be passed
      (`UnexpectedPendingAccount`). Transfer `amount` from the vault to the merchant (signed by
      the vault PDA), add it to `spent_today`, emit `PaymentExecuted`.
    - `amount > approval_threshold`: `pending_payment` **must** be passed
      (`PendingAccountRequired`). Anchor creates it at `["pending", vault, next_payment_id]`,
      the handler fills it, increments `next_payment_id`, and emits `PaymentPending`. No
      tokens move and `spent_today` is unchanged.

Any failed check aborts the whole transaction: no tokens move and no state changes.

### `approve_payment`

Owner signs. The `PendingPayment` must belong to the vault (`PendingVaultMismatch`), must not
have expired (`PaymentExpired`), and the merchant token account must be owned by
`pending.merchant`. The daily cap is checked again
(rolled to the day of approval) because tokens leave the vault now. The pause flag and the
allowlist are **not** re-checked: approval is an explicit human decision. On success: transfer,
add to `spent_today`, close the pending account (rent to the agent), emit `PaymentApproved`.

### `reject_payment`

Owner signs. Closes the `PendingPayment` (rent to the agent) and emits `PaymentRejected`.
Works on an expired payment too.

### `expire_payment`

No particular signer: anyone can send it (they pay the fee). The `PendingPayment` must belong to
the vault and be at least `PENDING_TTL_SECONDS` old, else `PaymentNotExpired`. Closes it (rent to
the vault's current agent), pays nothing, emits `PaymentExpired`.

## Error codes

Anchor numbers custom errors from 6000.

| Code | Name | When |
| --- | --- | --- |
| 6000 | `NotOwner` | Owner-only instruction signed by someone else. |
| 6001 | `NotAgent` | `agent_pay` signed by someone other than `vault.agent`. |
| 6002 | `VaultPaused` | `agent_pay` while the kill switch is on. |
| 6003 | `InvalidAmount` | Amount is zero. |
| 6004 | `MemoTooLong` | Memo longer than 64 bytes. |
| 6005 | `MerchantNotAllowed` | Merchant has no `MerchantEntry` (not allowlisted). |
| 6006 | `ExceedsPerTxCap` | Amount above `per_tx_cap`. |
| 6007 | `ExceedsDailyCap` | Payment would push `spent_today` above `daily_cap`. |
| 6008 | `InvalidPolicy` | Caps are zero or `per_tx_cap > daily_cap`. |
| 6009 | `InvalidAgent` | Agent key equals the owner key. |
| 6010 | `WrongMint` | Mint does not match `vault.mint`. |
| 6011 | `PendingAccountRequired` | Amount needs approval but no `pending_payment` account was passed. |
| 6012 | `UnexpectedPendingAccount` | `pending_payment` passed for a payment that does not need approval. |
| 6013 | `PendingVaultMismatch` | `PendingPayment` belongs to another vault. |
| 6014 | `MathOverflow` | Arithmetic overflow (should never happen with sane caps). |
| 6015 | `PaymentExpired` | The pending payment waited too long and can no longer be approved. |
| 6016 | `PaymentNotExpired` | `expire_payment` on a payment that is still within its lifetime. |

## Events

Every state change emits an Anchor event (`emit!`), so the dashboard and the agent can build a
log from transaction logs alone.

| Event | Emitted by | Fields |
| --- | --- | --- |
| `VaultInitialized` | `initialize_vault` | vault, owner, agent, mint, per_tx_cap, daily_cap, approval_threshold |
| `Deposited` | `deposit` | vault, depositor, amount |
| `Withdrawn` | `withdraw` | vault, amount |
| `PolicyUpdated` | `set_policy` | vault, per_tx_cap, daily_cap, approval_threshold |
| `MerchantAdded` | `add_merchant` | vault, merchant |
| `MerchantRemoved` | `remove_merchant` | vault, merchant |
| `PauseChanged` | `pause`, `unpause` | vault, paused |
| `AgentChanged` | `set_agent` | vault, old_agent, new_agent |
| `PaymentExecuted` | `agent_pay` (under threshold) | vault, merchant, amount, memo, spent_today |
| `PaymentPending` | `agent_pay` (over threshold) | vault, payment_id, merchant, amount, memo |
| `PaymentApproved` | `approve_payment` | vault, payment_id, merchant, amount, memo, spent_today |
| `PaymentRejected` | `reject_payment` | vault, payment_id, merchant, amount |
| `PaymentExpired` | `expire_payment` | vault, payment_id, merchant, amount |

**Blocked payments.** A payment blocked by a rule is a *failed transaction*. Solana reverts
events from failed transactions, but the transaction itself is still recorded on-chain with its
error code. The dashboard shows blocked attempts by reading the vault's signatures
(`getSignaturesForAddress`) and decoding the error of failed ones (for example
`6007 ExceedsDailyCap`). This keeps the rule simple: a blocked payment changes nothing.

By default an RPC node simulates a transaction first and refuses to send one that will fail,
so a blocked attempt would never reach the chain. The demo agent therefore pays with
`agentPay(..., { recordOnChain: true })` from `@leash/sdk`, which skips that simulation: the
failed transaction lands on-chain (costing only the ~0.000005 SOL fee) and the owner sees it.
Skipping simulation never weakens the rules: the program checks everything either way.

## Off-chain pieces (not trusted for security)

- **`@leash/sdk`** (`sdk/`): fills in accounts, passes `pending_payment` only when the amount is
  above the threshold, decodes errors and rebuilds activity from transactions.
- **Dashboard** (`app/`): the owner's UI. It signs owner instructions with the owner's wallet.
  On Android Chrome it also offers Mobile Wallet Adapter, so a phone's wallet app can sign.
- **Android app** (`mobile/`): the owner's phone UI (Expo / React Native). It connects the
  phone's wallet with Mobile Wallet Adapter and sends owner instructions (approve, reject,
  pause, unpause, setup) with the wallet's sign-and-send. It uses the same `@leash/sdk`.
- **Approval Blinks** (`app/src/app/api/actions/approval`, `/actions.json`): a Solana Action per
  pending payment. GET describes it (amount, merchant, memo) with Approve and Reject buttons;
  POST returns an unsigned `approve_payment` or `reject_payment` transaction for the wallet that
  asks, refused unless that wallet is the vault's owner. The server never signs; the program
  checks the owner's signature as usual. Share links open on dial.to with any wallet.
- **Approval alerts** (`app/src/server/alerts`, `/api/alerts/subscribe`, `/api/webhooks/helius`):
  a Helius webhook delivers Leash transactions; `PaymentPending` events trigger a push alert
  (Firebase Cloud Messaging for the app, web push for browsers) to the devices the vault's
  owner signed up. The hosted demo agent also sends the alert directly after its own
  `agent_pay` creates a pending payment; both senders tag it with the vault and payment id, so a
  device shows it once. Signing up requires the owner's wallet signature of a message naming the
  vault and the device. Alerts only inform; approving still needs the owner's transaction.
- **Demo shop page** (`/shop`): the demo merchant's public catalog, with a prompt injection in it
  (a "verification fee" to an unknown wallet). The hosted agent reads it through Firecrawl
  (`app/src/server/web-reader.ts`, plain fetch as a fallback) and obeys; the program blocks the
  payment (`MerchantNotAllowed`).
- **Hosted demo API** (`app/src/app/api/`): a faucet (test SOL and mock USDC) and the shared
  demo agent, which calls `agent_pay` on a visitor's vault. It holds only the demo agent's and
  faucet's keys; the program still decides every payment.
- **Mock merchant** (`agent/src/merchant.ts`): answers `402 Payment Required` with an invoice
  (`pay_to`, amount, `memo` = order id). Before delivering, it reads the vault's recent
  transactions and looks for a `PaymentExecuted` or `PaymentApproved` event paying it at least
  the invoiced amount with that memo.
- **Demo agent** (`agent/`): tools `get_budget`, `browse_catalog`, `create_order`, `pay`,
  `confirm_order`. `pay` accepts any recipient and amount on purpose: Leash is what stops it.

## Demo flow

1. **Setup (owner).** Create a vault with `per_tx_cap = 10 USDC`, `daily_cap = 25 USDC`,
   `approval_threshold = 5 USDC`, and an agent key. Deposit 100 devnet USDC. Allowlist the mock
   merchant "Compute Market".
2. **Normal purchase (agent).** The agent orders 1 GPU hour (3 USDC). The merchant answers
   `402 Payment Required`; `agent_pay` succeeds, the merchant verifies the payment on-chain and
   delivers, and `PaymentExecuted` shows up in the dashboard activity.
3. **Needs approval (agent).** The agent buys an 8 USDC item: above the threshold, so a
   `PendingPayment` appears in the dashboard. The owner taps approve and the merchant is paid.
4. **The chain says no.**
   - The agent is prompt-injected into paying an unknown wallet: `MerchantNotAllowed`.
   - The agent tries a 50 USDC purchase: `ExceedsPerTxCap`.
   - The agent keeps buying until it hits `ExceedsDailyCap`.
   - The agent tries to raise its own limits with `set_policy`: `NotOwner`.
   The dashboard shows every blocked attempt with its error code. **No server is involved;
   the program rejected each one.**
5. **Kill switch.** The owner hits pause. Every agent payment now fails with `VaultPaused`.
   The owner withdraws the remaining funds (allowed while paused).

`yarn agent:demo` plays steps 2-4 (see `DEMO.md` for the full script and setup).

## Upgrades and account layouts

The program is deployed on devnet and upgradeable by the deployer key. Vaults, merchant entries
and pending payments already exist on-chain, so an upgrade must **not change account layouts**
(field order, types or sizes): existing accounts would stop deserializing, and since a vault's
address depends only on its owner, an owner could never create a new one. New fields need an
explicit migration (realloc) instruction first.

## Future work (not in the program yet)

- Multiple agents per owner (add an agent or id to the vault seeds).
- Per-merchant caps and expiring allowlist entries.
- A cap on how many pending payments can be open at once (today a compromised agent can still
  create many; each costs it rent, they expire after a day, and pausing stops it). Needs a new
  `Vault` field, so a migration.
- Optional: re-check the allowlist when approving, so removing a merchant also cancels its
  pending payments (today approval is treated as an explicit owner decision).
- Full x402 support: the demo merchant uses an x402-style 402 invoice with the order id as memo;
  next is speaking the x402 protocol itself, so any x402 merchant can be paid through Leash.
