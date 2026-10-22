//! `agent_pay`: the only thing the agent can do. Every rule of the vault is checked here,
//! on-chain. If any check fails the whole transaction fails and nothing changes.
//! The numbered comments match the checklist in SPEC.md.

use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::{DISCRIMINATOR_SIZE, MAX_MEMO_LEN, MERCHANT_SEED, PENDING_SEED};
use crate::errors::LeashError;
use crate::events::{PaymentExecuted, PaymentPending};
use crate::state::{PendingPayment, Vault};
use crate::transfer::transfer_from_vault;

#[derive(Accounts)]
pub struct AgentPay<'info> {
    /// The agent. `mut` because it pays rent if a `PendingPayment` is created.
    #[account(mut)]
    pub agent: Signer<'info>,

    // 1. The signer must be this vault's agent.
    // 2. The mint must be the vault's mint.
    #[account(
        mut,
        has_one = agent @ LeashError::NotAgent,
        has_one = mint @ LeashError::WrongMint,
    )]
    pub vault: Account<'info, Vault>,

    /// CHECK: The merchant's wallet. Its key selects the allowlist entry (5) and must own
    /// the token account that receives the payment (4).
    pub merchant: UncheckedAccount<'info>,

    /// CHECK: 5. The address must be this merchant's allowlist PDA (checked by `seeds`).
    /// Whether the entry actually exists is checked in the handler (step 9), so an unknown
    /// merchant fails with the clear `MerchantNotAllowed` error.
    #[account(seeds = [MERCHANT_SEED, vault.key().as_ref(), merchant.key().as_ref()], bump)]
    pub merchant_entry: UncheckedAccount<'info>,

    pub mint: InterfaceAccount<'info, Mint>,

    // 3. Tokens come out of the vault's own token account.
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = vault,
        associated_token::token_program = token_program,
    )]
    pub vault_token_account: InterfaceAccount<'info, TokenAccount>,

    // 4. Tokens go to a token account owned by the merchant, so the agent cannot
    //    redirect the payment to an account it controls.
    #[account(
        mut,
        token::mint = mint,
        token::authority = merchant,
        token::token_program = token_program,
    )]
    pub merchant_token_account: InterfaceAccount<'info, TokenAccount>,

    /// Only passed when the payment needs approval (step 12). Anchor creates it at
    /// `["pending", vault, next_payment_id]`, paid for by the agent.
    #[account(
        init,
        payer = agent,
        space = DISCRIMINATOR_SIZE + PendingPayment::INIT_SPACE,
        seeds = [PENDING_SEED, vault.key().as_ref(), &vault.next_payment_id.to_le_bytes()],
        bump,
    )]
    pub pending_payment: Option<Account<'info, PendingPayment>>,

    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<AgentPay>, amount: u64, memo: String) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let vault = &ctx.accounts.vault;

    // 6. Kill switch.
    require!(!vault.paused, LeashError::VaultPaused);

    // 7. Amount must be positive.
    require!(amount > 0, LeashError::InvalidAmount);

    // 8. Memo must fit in the PendingPayment account and keep events small.
    require!(memo.len() <= MAX_MEMO_LEN, LeashError::MemoTooLong);

    // 9. Merchant must be allowlisted. Only this program can create an account at the
    //    merchant's PDA address, and it only does so in `add_merchant` (owner only).
    //    So: entry exists and is owned by this program <=> merchant is allowlisted.
    let entry = &ctx.accounts.merchant_entry;
    require!(
        entry.owner == &crate::ID && !entry.data_is_empty(),
        LeashError::MerchantNotAllowed
    );

    // 10. Per-transaction cap.
    require!(amount <= vault.per_tx_cap, LeashError::ExceedsPerTxCap);

    // 11. Daily cap. Reset the counter first if a new unix day has started.
    let vault = &mut ctx.accounts.vault;
    vault.roll_day(now);
    let new_spent_today = vault.check_daily_cap(amount)?;

    // 12. Approval threshold: small payments go through, big ones wait for the owner.
    let merchant = ctx.accounts.merchant.key();
    if !vault.needs_approval(amount) {
        require!(
            ctx.accounts.pending_payment.is_none(),
            LeashError::UnexpectedPendingAccount
        );

        transfer_from_vault(
            &ctx.accounts.vault,
            &ctx.accounts.vault_token_account,
            &ctx.accounts.mint,
            &ctx.accounts.merchant_token_account,
            &ctx.accounts.token_program,
            amount,
        )?;
        // Record the spend only after the tokens moved.
        let vault = &mut ctx.accounts.vault;
        vault.spent_today = new_spent_today;

        emit!(PaymentExecuted {
            vault: vault.key(),
            merchant,
            amount,
            memo,
            spent_today: vault.spent_today,
        });
    } else {
        let pending = ctx
            .accounts
            .pending_payment
            .as_mut()
            .ok_or(LeashError::PendingAccountRequired)?;

        pending.vault = vault.key();
        pending.payment_id = vault.next_payment_id;
        pending.merchant = merchant;
        pending.amount = amount;
        pending.memo = memo.clone();
        pending.created_at = now;
        pending.bump = ctx
            .bumps
            .pending_payment
            .ok_or(LeashError::PendingAccountRequired)?;

        // The next request gets a fresh PDA address.
        vault.next_payment_id = vault
            .next_payment_id
            .checked_add(1)
            .ok_or(LeashError::MathOverflow)?;

        emit!(PaymentPending {
            vault: vault.key(),
            payment_id: pending.payment_id,
            merchant,
            amount,
            memo,
        });
    }
    Ok(())
}
