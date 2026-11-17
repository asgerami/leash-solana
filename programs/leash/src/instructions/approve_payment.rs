use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::errors::LeashError;
use crate::events::PaymentApproved;
use crate::state::{PendingPayment, Vault};
use crate::transfer::transfer_from_vault;

/// Owner only. Pays a pending payment and closes it (rent goes back to the agent, who paid it).
#[derive(Accounts)]
pub struct ApprovePayment<'info> {
    pub owner: Signer<'info>,

    #[account(
        mut,
        has_one = owner @ LeashError::NotOwner,
        has_one = agent,
        has_one = mint @ LeashError::WrongMint,
    )]
    pub vault: Account<'info, Vault>,

    /// CHECK: Receives the pending account's rent. `has_one = agent` above ensures it is
    /// the vault's agent.
    #[account(mut)]
    pub agent: UncheckedAccount<'info>,

    #[account(mut, has_one = vault @ LeashError::PendingVaultMismatch, close = agent)]
    pub pending_payment: Account<'info, PendingPayment>,

    pub mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = vault,
        associated_token::token_program = token_program,
    )]
    pub vault_token_account: InterfaceAccount<'info, TokenAccount>,

    // The payment can only go to the merchant the agent asked to pay.
    #[account(
        mut,
        token::mint = mint,
        token::token_program = token_program,
        constraint = merchant_token_account.owner == pending_payment.merchant
            @ LeashError::MerchantNotAllowed,
    )]
    pub merchant_token_account: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
}

pub fn handler(ctx: Context<ApprovePayment>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let amount = ctx.accounts.pending_payment.amount;

    // A request that waited longer than PENDING_TTL_SECONDS is stale: it can only be closed.
    require!(
        !ctx.accounts.pending_payment.is_expired(now),
        LeashError::PaymentExpired
    );

    // Tokens leave the vault now, so the daily cap is checked again for today.
    // (Pause and allowlist are not re-checked: approving is an explicit owner decision.)
    let vault = &mut ctx.accounts.vault;
    vault.roll_day(now);
    let new_spent_today = vault.check_daily_cap(amount)?;

    transfer_from_vault(
        &ctx.accounts.vault,
        &ctx.accounts.vault_token_account,
        &ctx.accounts.mint,
        &ctx.accounts.merchant_token_account,
        &ctx.accounts.token_program,
        amount,
    )?;
    let vault = &mut ctx.accounts.vault;
    vault.spent_today = new_spent_today;

    let pending = &ctx.accounts.pending_payment;
    emit!(PaymentApproved {
        vault: vault.key(),
        payment_id: pending.payment_id,
        merchant: pending.merchant,
        amount,
        memo: pending.memo.clone(),
        spent_today: vault.spent_today,
    });
    // Anchor closes `pending_payment` after this returns (`close = agent`).
    Ok(())
}
