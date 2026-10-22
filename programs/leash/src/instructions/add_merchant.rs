use anchor_lang::prelude::*;

use crate::constants::{DISCRIMINATOR_SIZE, MERCHANT_SEED};
use crate::errors::LeashError;
use crate::events::MerchantAdded;
use crate::state::{MerchantEntry, Vault};

/// Owner only. Creates the `MerchantEntry` PDA that puts a merchant on the allowlist.
#[derive(Accounts)]
pub struct AddMerchant<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    #[account(has_one = owner @ LeashError::NotOwner)]
    pub vault: Account<'info, Vault>,

    /// CHECK: The merchant's wallet. Only its public key is used, in the PDA seeds.
    pub merchant: UncheckedAccount<'info>,

    #[account(
        init,
        payer = owner,
        space = DISCRIMINATOR_SIZE + MerchantEntry::INIT_SPACE,
        seeds = [MERCHANT_SEED, vault.key().as_ref(), merchant.key().as_ref()],
        bump,
    )]
    pub merchant_entry: Account<'info, MerchantEntry>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<AddMerchant>) -> Result<()> {
    let entry = &mut ctx.accounts.merchant_entry;
    entry.vault = ctx.accounts.vault.key();
    entry.merchant = ctx.accounts.merchant.key();
    entry.bump = ctx.bumps.merchant_entry;

    emit!(MerchantAdded {
        vault: entry.vault,
        merchant: entry.merchant,
    });
    Ok(())
}
