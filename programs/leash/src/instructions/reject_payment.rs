use anchor_lang::prelude::*;

use crate::errors::LeashError;
use crate::events::PaymentRejected;
use crate::state::{PendingPayment, Vault};

/// Owner only. Drops a pending payment without paying. Rent goes back to the agent.
#[derive(Accounts)]
pub struct RejectPayment<'info> {
    pub owner: Signer<'info>,

    #[account(has_one = owner @ LeashError::NotOwner, has_one = agent)]
    pub vault: Account<'info, Vault>,

    /// CHECK: Receives the pending account's rent. `has_one = agent` above ensures it is
    /// the vault's agent.
    #[account(mut)]
    pub agent: UncheckedAccount<'info>,

    #[account(mut, has_one = vault @ LeashError::PendingVaultMismatch, close = agent)]
    pub pending_payment: Account<'info, PendingPayment>,
}

pub fn handler(ctx: Context<RejectPayment>) -> Result<()> {
    let pending = &ctx.accounts.pending_payment;
    emit!(PaymentRejected {
        vault: ctx.accounts.vault.key(),
        payment_id: pending.payment_id,
        merchant: pending.merchant,
        amount: pending.amount,
    });
    // Anchor closes `pending_payment` after this returns (`close = agent`).
    Ok(())
}
