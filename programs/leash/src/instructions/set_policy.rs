use anchor_lang::prelude::*;

use crate::errors::LeashError;
use crate::events::PolicyUpdated;
use crate::state::Vault;

/// Owner only. The agent cannot raise its own limits.
#[derive(Accounts)]
pub struct SetPolicy<'info> {
    pub owner: Signer<'info>,

    #[account(mut, has_one = owner @ LeashError::NotOwner)]
    pub vault: Account<'info, Vault>,
}

pub fn handler(
    ctx: Context<SetPolicy>,
    per_tx_cap: u64,
    daily_cap: u64,
    approval_threshold: u64,
) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    vault.set_policy(per_tx_cap, daily_cap, approval_threshold)?;

    emit!(PolicyUpdated {
        vault: vault.key(),
        per_tx_cap,
        daily_cap,
        approval_threshold,
    });
    Ok(())
}
