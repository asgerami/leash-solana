//! Custom errors. Anchor numbers them from 6000 in the order they appear here,
//! so only append new variants at the end (see the table in SPEC.md).

use anchor_lang::prelude::*;

#[error_code]
pub enum LeashError {
    #[msg("Only the vault owner can do this")]
    NotOwner, // 6000
    #[msg("Only the vault's agent can do this")]
    NotAgent, // 6001
    #[msg("The vault is paused")]
    VaultPaused, // 6002
    #[msg("Amount must be greater than zero")]
    InvalidAmount, // 6003
    #[msg("Memo is too long")]
    MemoTooLong, // 6004
    #[msg("Merchant is not on the allowlist")]
    MerchantNotAllowed, // 6005
    #[msg("Amount is above the per-transaction cap")]
    ExceedsPerTxCap, // 6006
    #[msg("Payment would exceed the daily cap")]
    ExceedsDailyCap, // 6007
    #[msg("Invalid policy: caps must be > 0 and per_tx_cap <= daily_cap")]
    InvalidPolicy, // 6008
    #[msg("The agent must be a different key than the owner")]
    InvalidAgent, // 6009
    #[msg("Mint does not match the vault's mint")]
    WrongMint, // 6010
    #[msg("This payment needs owner approval: pass a pending_payment account")]
    PendingAccountRequired, // 6011
    #[msg("This payment does not need approval: do not pass a pending_payment account")]
    UnexpectedPendingAccount, // 6012
    #[msg("Pending payment belongs to a different vault")]
    PendingVaultMismatch, // 6013
    #[msg("Arithmetic overflow")]
    MathOverflow, // 6014
    #[msg("This payment waited too long for approval and has expired")]
    PaymentExpired, // 6015
    #[msg("This payment has not expired yet")]
    PaymentNotExpired, // 6016
}
