use anchor_lang::prelude::*;

use crate::constants::MERCHANT_SEED;
use crate::errors::LeashError;
use crate::events::MerchantRemoved;
use crate::state::{MerchantEntry, Vault};

/// Owner only. Closing the `MerchantEntry` removes the merchant from the allowlist
/// (and refunds its rent to the owner).
#[derive(Accounts)]
pub struct RemoveMerchant<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(has_one = owner @ LeashError::NotOwner)]
    pub vault: Account<'info, Vault>,

    /// CHECK: The merchant's wallet. Only its public key is used, in the PDA seeds.
    pub merchant: UncheckedAccount<'info>,

    #[account(
        mut,
        close = owner,
        seeds = [MERCHANT_SEED, vault.key().as_ref(), merchant.key().as_ref()],
        bump = merchant_entry.bump,
    )]
    pub merchant_entry: Account<'info, MerchantEntry>,
}

pub fn handler(ctx: Context<RemoveMerchant>) -> Result<()> {
    emit!(MerchantRemoved {
        vault: ctx.accounts.vault.key(),
        merchant: ctx.accounts.merchant.key(),
    });
    Ok(())
}
