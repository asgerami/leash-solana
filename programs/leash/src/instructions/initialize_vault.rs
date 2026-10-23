use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::{DISCRIMINATOR_SIZE, VAULT_SEED};
use crate::errors::LeashError;
use crate::events::VaultInitialized;
use crate::state::Vault;

#[derive(Accounts)]
pub struct InitializeVault<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,

    /// CHECK: Only the public key is stored, as the key allowed to call `agent_pay`.
    pub agent: UncheckedAccount<'info>,

    #[account(
        init,
        payer = owner,
        space = DISCRIMINATOR_SIZE + Vault::INIT_SPACE,
        seeds = [VAULT_SEED, owner.key().as_ref()],
        bump,
    )]
    pub vault: Account<'info, Vault>,

    /// The token the vault will hold (devnet USDC).
    pub mint: InterfaceAccount<'info, Mint>,

    /// The vault's token account: the vault PDA's ATA for `mint`. Only the vault PDA
    /// (and therefore only this program) can move tokens out of it.
    ///
    /// `init_if_needed`, not `init`: anyone can compute this address and create the ATA
    /// first. With plain `init`, that would make `initialize_vault` fail forever for this
    /// owner (one vault per owner). Reusing it is safe: only the associated token program can
    /// create an account at this address, always with the vault as owner and this mint.
    #[account(
        init_if_needed,
        payer = owner,
        associated_token::mint = mint,
        associated_token::authority = vault,
        associated_token::token_program = token_program,
    )]
    pub vault_token_account: InterfaceAccount<'info, TokenAccount>,

    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<InitializeVault>,
    per_tx_cap: u64,
    daily_cap: u64,
    approval_threshold: u64,
) -> Result<()> {
    let owner = ctx.accounts.owner.key();
    let agent = ctx.accounts.agent.key();
    // Owner and agent must be separate keys, otherwise the limits protect nothing.
    require_keys_neq!(owner, agent, LeashError::InvalidAgent);

    let vault = &mut ctx.accounts.vault;
    vault.owner = owner;
    vault.agent = agent;
    vault.mint = ctx.accounts.mint.key();
    vault.set_policy(per_tx_cap, daily_cap, approval_threshold)?;
    vault.paused = false;
    vault.current_day = 0;
    vault.spent_today = 0;
    vault.next_payment_id = 0;
    vault.bump = ctx.bumps.vault;

    emit!(VaultInitialized {
        vault: vault.key(),
        owner,
        agent,
        mint: vault.mint,
        per_tx_cap,
        daily_cap,
        approval_threshold,
    });
    Ok(())
}
