//! On-chain accounts, plus the small pieces of pure policy logic that use them.
//! The policy logic is plain Rust, so it is unit tested in this file (`cargo test -p leash`).

use anchor_lang::prelude::*;

use crate::constants::{MAX_MEMO_LEN, PENDING_TTL_SECONDS, SECONDS_PER_DAY};
use crate::errors::LeashError;

/// The vault: who controls it, the spending rules, and today's spend counter.
/// PDA seeds: `["vault", owner]`. Its token account is the vault PDA's ATA for `mint`.
#[account]
#[derive(InitSpace)]
pub struct Vault {
    /// Full control: policy, allowlist, approvals, pause, withdraw.
    pub owner: Pubkey,
    /// The only key allowed to call `agent_pay`.
    pub agent: Pubkey,
    /// The token this vault holds (devnet USDC).
    pub mint: Pubkey,
    /// Max amount of a single payment.
    pub per_tx_cap: u64,
    /// Max total paid to merchants per unix day.
    pub daily_cap: u64,
    /// Payments strictly above this amount wait for owner approval.
    pub approval_threshold: u64,
    /// Kill switch: while true, `agent_pay` always fails.
    pub paused: bool,
    /// The unix day (`unix_timestamp / 86400`) that `spent_today` refers to.
    pub current_day: i64,
    /// Amount paid to merchants during `current_day`.
    pub spent_today: u64,
    /// Id of the next `PendingPayment`. Part of that account's PDA seeds.
    pub next_payment_id: u64,
    /// PDA bump, needed when the vault signs token transfers.
    pub bump: u8,
}

impl Vault {
    /// Validates and stores new limits. Used by `initialize_vault` and `set_policy`.
    pub fn set_policy(
        &mut self,
        per_tx_cap: u64,
        daily_cap: u64,
        approval_threshold: u64,
    ) -> Result<()> {
        require!(per_tx_cap > 0 && daily_cap > 0, LeashError::InvalidPolicy);
        // A single payment can never be bigger than a whole day's budget.
        require!(per_tx_cap <= daily_cap, LeashError::InvalidPolicy);

        self.per_tx_cap = per_tx_cap;
        self.daily_cap = daily_cap;
        self.approval_threshold = approval_threshold;
        Ok(())
    }

    /// If a new unix day has started since the last payment, reset the daily counter.
    pub fn roll_day(&mut self, unix_timestamp: i64) {
        let today = unix_timestamp.div_euclid(SECONDS_PER_DAY);
        if today != self.current_day {
            self.current_day = today;
            self.spent_today = 0;
        }
    }

    /// Checks that paying `amount` keeps today's total within the daily cap.
    /// Returns what `spent_today` would become. It does not record the spend:
    /// the caller does that only once tokens actually move.
    pub fn check_daily_cap(&self, amount: u64) -> Result<u64> {
        let new_total = self
            .spent_today
            .checked_add(amount)
            .ok_or(LeashError::MathOverflow)?;
        require!(new_total <= self.daily_cap, LeashError::ExceedsDailyCap);
        Ok(new_total)
    }

    /// True if this payment must wait for the owner.
    pub fn needs_approval(&self, amount: u64) -> bool {
        amount > self.approval_threshold
    }
}

/// One allowlisted merchant. The account existing *is* the permission.
/// PDA seeds: `["merchant", vault, merchant]`.
#[account]
#[derive(InitSpace)]
pub struct MerchantEntry {
    pub vault: Pubkey,
    /// The merchant's wallet. Payments go to a token account owned by this wallet.
    pub merchant: Pubkey,
    pub bump: u8,
}

/// A payment above the approval threshold, waiting for the owner to approve or reject it.
/// PDA seeds: `["pending", vault, payment_id (u64 little-endian)]`.
#[account]
#[derive(InitSpace)]
pub struct PendingPayment {
    pub vault: Pubkey,
    pub payment_id: u64,
    pub merchant: Pubkey,
    pub amount: u64,
    /// Order id or reason supplied by the agent.
    #[max_len(MAX_MEMO_LEN)]
    pub memo: String,
    pub created_at: i64,
    pub bump: u8,
}

impl PendingPayment {
    /// True once the payment has waited `PENDING_TTL_SECONDS` or more: it can no longer be
    /// approved, and anyone may close it.
    pub fn is_expired(&self, unix_timestamp: i64) -> bool {
        unix_timestamp >= self.created_at.saturating_add(PENDING_TTL_SECONDS)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vault(per_tx_cap: u64, daily_cap: u64, approval_threshold: u64) -> Vault {
        Vault {
            owner: Pubkey::new_unique(),
            agent: Pubkey::new_unique(),
            mint: Pubkey::new_unique(),
            per_tx_cap,
            daily_cap,
            approval_threshold,
            paused: false,
            current_day: 0,
            spent_today: 0,
            next_payment_id: 0,
            bump: 255,
        }
    }

    #[test]
    fn rejects_invalid_policies() {
        let mut v = vault(1, 1, 0);
        assert_eq!(
            v.set_policy(0, 10, 0),
            Err(LeashError::InvalidPolicy.into())
        );
        assert_eq!(
            v.set_policy(10, 0, 0),
            Err(LeashError::InvalidPolicy.into())
        );
        assert_eq!(
            v.set_policy(11, 10, 0),
            Err(LeashError::InvalidPolicy.into())
        );
        assert!(v.set_policy(10, 10, 5).is_ok());
        assert_eq!(
            (v.per_tx_cap, v.daily_cap, v.approval_threshold),
            (10, 10, 5)
        );
    }

    #[test]
    fn daily_cap_allows_up_to_the_limit() {
        let mut v = vault(10, 25, 5);
        v.spent_today = 20;
        assert_eq!(v.check_daily_cap(5), Ok(25));
        assert_eq!(
            v.check_daily_cap(6),
            Err(LeashError::ExceedsDailyCap.into())
        );
    }

    #[test]
    fn daily_counter_resets_on_a_new_unix_day() {
        let mut v = vault(10, 25, 5);
        let day_one = 20_000 * SECONDS_PER_DAY + 100;
        v.roll_day(day_one);
        v.spent_today = 25;

        // Later the same day: nothing resets.
        v.roll_day(day_one + 3_600);
        assert_eq!(v.spent_today, 25);
        assert_eq!(
            v.check_daily_cap(1),
            Err(LeashError::ExceedsDailyCap.into())
        );

        // Next day: the budget is back.
        v.roll_day(day_one + SECONDS_PER_DAY);
        assert_eq!(v.current_day, 20_001);
        assert_eq!(v.spent_today, 0);
        assert_eq!(v.check_daily_cap(10), Ok(10));
    }

    #[test]
    fn pending_payment_expires_after_the_ttl() {
        let pending = PendingPayment {
            vault: Pubkey::new_unique(),
            payment_id: 0,
            merchant: Pubkey::new_unique(),
            amount: 8,
            memo: String::new(),
            created_at: 1_000,
            bump: 255,
        };
        assert!(!pending.is_expired(1_000));
        assert!(!pending.is_expired(1_000 + PENDING_TTL_SECONDS - 1));
        assert!(pending.is_expired(1_000 + PENDING_TTL_SECONDS));
    }

    #[test]
    fn approval_needed_only_above_threshold() {
        let v = vault(10, 25, 5);
        assert!(!v.needs_approval(5));
        assert!(v.needs_approval(6));
    }
}
