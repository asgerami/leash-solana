use anchor_lang::prelude::*;

use crate::errors::LeashError;
use crate::events::PaymentExpired;
use crate::state::{PendingPayment, Vault};

/// Anyone. Closes a pending payment that waited longer than `PENDING_TTL_SECONDS` without the
/// owner deciding. Nothing is paid; the rent goes back to the agent, who paid for the account.
/// This keeps old requests from piling up in the approval list, without needing the owner.
#[derive(Accounts)]
pub struct ExpirePayment<'info> {
    #[account(has_one = agent)]
    pub vault: Account<'info, Vault>,

    /// CHECK: Receives the pending account's rent. `has_one = agent` above ensures it is
    /// the vault's agent.
    #[account(mut)]
    pub agent: UncheckedAccount<'info>,

    #[account(mut, has_one = vault @ LeashError::PendingVaultMismatch, close = agent)]
    pub pending_payment: Account<'info, PendingPayment>,
}

pub fn handler(ctx: Context<ExpirePayment>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let pending = &ctx.accounts.pending_payment;

    // Only an expired payment can be closed this way; a fresh one is the owner's decision.
    require!(pending.is_expired(now), LeashError::PaymentNotExpired);

    emit!(PaymentExpired {
        vault: ctx.accounts.vault.key(),
        payment_id: pending.payment_id,
        merchant: pending.merchant,
        amount: pending.amount,
    });
    // Anchor closes `pending_payment` after this returns (`close = agent`).
    Ok(())
}
