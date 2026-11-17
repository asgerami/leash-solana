//! Leash: a USDC vault an AI agent can spend from, only within on-chain rules.
//!
//! - The owner creates a vault, deposits USDC, sets limits and allowlists merchants.
//! - The agent can only call `agent_pay`, which enforces every rule (see SPEC.md).
//! - Payments above the approval threshold wait as `PendingPayment`s for the owner, and
//!   expire after a day if the owner doesn't decide.
//! - The owner can pause the agent at any time and withdraw the funds.

use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;
pub mod transfer;

use instructions::*;

declare_id!("9cE4v8oa5thtwMqUBs2GQ8kjaG971BnyTYGyH5pkSeG9");

#[program]
pub mod leash {
    use super::*;

    /// Owner creates the vault, its token account, and the initial policy.
    pub fn initialize_vault(
        ctx: Context<InitializeVault>,
        per_tx_cap: u64,
        daily_cap: u64,
        approval_threshold: u64,
    ) -> Result<()> {
        initialize_vault::handler(ctx, per_tx_cap, daily_cap, approval_threshold)
    }

    /// Anyone tops up the vault.
    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        deposit::handler(ctx, amount)
    }

    /// Owner replaces the spending limits.
    pub fn set_policy(
        ctx: Context<SetPolicy>,
        per_tx_cap: u64,
        daily_cap: u64,
        approval_threshold: u64,
    ) -> Result<()> {
        set_policy::handler(ctx, per_tx_cap, daily_cap, approval_threshold)
    }

    /// Owner allowlists a merchant wallet.
    pub fn add_merchant(ctx: Context<AddMerchant>) -> Result<()> {
        add_merchant::handler(ctx)
    }

    /// Owner removes a merchant from the allowlist.
    pub fn remove_merchant(ctx: Context<RemoveMerchant>) -> Result<()> {
        remove_merchant::handler(ctx)
    }

    /// Agent pays a merchant, or requests approval if the amount is above the threshold.
    pub fn agent_pay(ctx: Context<AgentPay>, amount: u64, memo: String) -> Result<()> {
        agent_pay::handler(ctx, amount, memo)
    }

    /// Owner approves (and executes) a pending payment.
    pub fn approve_payment(ctx: Context<ApprovePayment>) -> Result<()> {
        approve_payment::handler(ctx)
    }

    /// Owner rejects a pending payment.
    pub fn reject_payment(ctx: Context<RejectPayment>) -> Result<()> {
        reject_payment::handler(ctx)
    }

    /// Anyone closes a pending payment that waited too long for the owner. Nothing is paid.
    pub fn expire_payment(ctx: Context<ExpirePayment>) -> Result<()> {
        expire_payment::handler(ctx)
    }

    /// Owner takes tokens out of the vault. Works while paused.
    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        withdraw::handler(ctx, amount)
    }

    /// Owner replaces the agent key (e.g. after it leaked). The old key loses all access.
    pub fn set_agent(ctx: Context<SetAgent>) -> Result<()> {
        set_agent::handler(ctx)
    }

    /// Owner turns the kill switch on: every `agent_pay` fails until `unpause`.
    pub fn pause(ctx: Context<SetPaused>) -> Result<()> {
        set_paused::handler(ctx, true)
    }

    /// Owner turns the kill switch off.
    pub fn unpause(ctx: Context<SetPaused>) -> Result<()> {
        set_paused::handler(ctx, false)
    }
}
