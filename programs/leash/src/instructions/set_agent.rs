use anchor_lang::prelude::*;

use crate::errors::LeashError;
use crate::events::AgentChanged;
use crate::state::Vault;

/// Owner only. Replaces the agent key, e.g. after the agent's key leaked:
/// pause -> set_agent(new key) -> unpause. The old key can no longer call `agent_pay`.
#[derive(Accounts)]
pub struct SetAgent<'info> {
    pub owner: Signer<'info>,

    #[account(mut, has_one = owner @ LeashError::NotOwner)]
    pub vault: Account<'info, Vault>,

    /// CHECK: Only the public key is stored, as the new key allowed to call `agent_pay`.
    pub new_agent: UncheckedAccount<'info>,
}

pub fn handler(ctx: Context<SetAgent>) -> Result<()> {
    let vault = &mut ctx.accounts.vault;
    let new_agent = ctx.accounts.new_agent.key();
    // Same rule as at creation: the owner's own key can never be the agent.
    require_keys_neq!(new_agent, vault.owner, LeashError::InvalidAgent);

    let old_agent = vault.agent;
    vault.agent = new_agent;

    emit!(AgentChanged {
        vault: vault.key(),
        old_agent,
        new_agent,
    });
    Ok(())
}
