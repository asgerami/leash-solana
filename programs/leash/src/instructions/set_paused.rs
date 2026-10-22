use anchor_lang::prelude::*;

use crate::errors::LeashError;
use crate::events::PauseChanged;
use crate::state::Vault;

/// Owner only. Backs both `pause` (kill switch on) and `unpause`.
#[derive(Accounts)]
pub struct SetPaused<'info> {
    pub owner: Signer<'info>,

    #[account(mut, has_one = owner @ LeashError::NotOwner)]
    pub vault: Account<'info, Vault>,
}

pub fn handler(ctx: Context<SetPaused>, paused: bool) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    vault.paused = paused;

    emit!(PauseChanged {
        vault: vault.key(),
        paused,
    });
    Ok(())
}
