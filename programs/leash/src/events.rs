//! Events emitted with `emit!`. They end up in the transaction logs, so the dashboard and
//! the agent can rebuild the full history of a vault without any server.

use anchor_lang::prelude::*;

#[event]
pub struct VaultInitialized {
    pub vault: Pubkey,
    pub owner: Pubkey,
    pub agent: Pubkey,
    pub mint: Pubkey,
    pub per_tx_cap: u64,
    pub daily_cap: u64,
    pub approval_threshold: u64,
}

#[event]
pub struct Deposited {
    pub vault: Pubkey,
    pub depositor: Pubkey,
    pub amount: u64,
}

#[event]
pub struct Withdrawn {
    pub vault: Pubkey,
    pub amount: u64,
}

#[event]
pub struct PolicyUpdated {
    pub vault: Pubkey,
    pub per_tx_cap: u64,
    pub daily_cap: u64,
    pub approval_threshold: u64,
}

#[event]
pub struct MerchantAdded {
    pub vault: Pubkey,
    pub merchant: Pubkey,
}

#[event]
pub struct MerchantRemoved {
    pub vault: Pubkey,
    pub merchant: Pubkey,
}

/// The owner replaced the agent key (`set_agent`).
#[event]
pub struct AgentChanged {
    pub vault: Pubkey,
    pub old_agent: Pubkey,
    pub new_agent: Pubkey,
}

#[event]
pub struct PauseChanged {
    pub vault: Pubkey,
    pub paused: bool,
}

/// The agent paid a merchant directly (amount was at or below the approval threshold).
#[event]
pub struct PaymentExecuted {
    pub vault: Pubkey,
    pub merchant: Pubkey,
    pub amount: u64,
    pub memo: String,
    /// Total paid out today, including this payment.
    pub spent_today: u64,
}

/// The agent asked for a payment above the approval threshold. Nothing was paid yet.
#[event]
pub struct PaymentPending {
    pub vault: Pubkey,
    pub payment_id: u64,
    pub merchant: Pubkey,
    pub amount: u64,
    pub memo: String,
}

/// The owner approved a pending payment and the merchant was paid.
#[event]
pub struct PaymentApproved {
    pub vault: Pubkey,
    pub payment_id: u64,
    pub merchant: Pubkey,
    pub amount: u64,
    pub memo: String,
    pub spent_today: u64,
}

/// The owner rejected a pending payment. Nothing was paid.
#[event]
pub struct PaymentRejected {
    pub vault: Pubkey,
    pub payment_id: u64,
    pub merchant: Pubkey,
    pub amount: u64,
}

/// A pending payment waited too long and was closed by `expire_payment`. Nothing was paid.
#[event]
pub struct PaymentExpired {
    pub vault: Pubkey,
    pub payment_id: u64,
    pub merchant: Pubkey,
    pub amount: u64,
}
