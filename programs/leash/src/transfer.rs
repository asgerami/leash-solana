//! The one place where tokens leave the vault. Used by `agent_pay`, `approve_payment`
//! and `withdraw`, so every outgoing transfer is signed the same way.

use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface, TransferChecked};

use crate::constants::VAULT_SEED;
use crate::state::Vault;

/// Moves `amount` tokens from the vault's token account to `to`.
///
/// The vault token account's authority is the vault PDA. A PDA has no private key; instead
/// the program "signs" for it by passing the PDA's seeds to the token program. Only this
/// program can produce that signature, which is why only this program can move the funds.
pub fn transfer_from_vault<'info>(
    vault: &Account<'info, Vault>,
    vault_token_account: &InterfaceAccount<'info, TokenAccount>,
    mint: &InterfaceAccount<'info, Mint>,
    to: &InterfaceAccount<'info, TokenAccount>,
    token_program: &Interface<'info, TokenInterface>,
    amount: u64,
) -> Result<()> {
    let owner = vault.owner;
    let bump = [vault.bump];
    let signer_seeds: &[&[&[u8]]] = &[&[VAULT_SEED, owner.as_ref(), &bump]];

    let cpi_accounts = TransferChecked {
        from: vault_token_account.to_account_info(),
        mint: mint.to_account_info(),
        to: to.to_account_info(),
        authority: vault.to_account_info(),
    };
    let cpi_ctx = CpiContext::new_with_signer(token_program.key(), cpi_accounts, signer_seeds);

    // `transfer_checked` also verifies the mint and its decimals.
    token_interface::transfer_checked(cpi_ctx, amount, mint.decimals)
}
