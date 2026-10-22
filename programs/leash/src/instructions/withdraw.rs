use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::errors::LeashError;
use crate::events::Withdrawn;
use crate::state::Vault;
use crate::transfer::transfer_from_vault;

/// Owner only. Takes tokens out of the vault, to a token account owned by the owner.
/// Works while paused, so the owner can always rescue the funds.
#[derive(Accounts)]
pub struct Withdraw<'info> {
    pub owner: Signer<'info>,

    #[account(
        has_one = owner @ LeashError::NotOwner,
        has_one = mint @ LeashError::WrongMint,
    )]
    pub vault: Account<'info, Vault>,

    pub mint: InterfaceAccount<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = vault,
        associated_token::token_program = token_program,
    )]
    pub vault_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        token::mint = mint,
        token::authority = owner,
        token::token_program = token_program,
    )]
    pub owner_token_account: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
}

pub fn handler(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
    require!(amount > 0, LeashError::InvalidAmount);

    transfer_from_vault(
        &ctx.accounts.vault,
        &ctx.accounts.vault_token_account,
        &ctx.accounts.mint,
        &ctx.accounts.owner_token_account,
        &ctx.accounts.token_program,
        amount,
    )?;

    emit!(Withdrawn {
        vault: ctx.accounts.vault.key(),
        amount,
    });
    Ok(())
}
