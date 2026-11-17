//! One file per instruction. Each file has the accounts struct (what Anchor checks
//! before the code runs) and a `handler` (the code itself).

// Every module exports a function called `handler`, so the glob re-exports below overlap.
// That's fine: lib.rs always calls them by path (`agent_pay::handler`). The globs are needed
// because Anchor's macros look up generated helper modules through them.
#![allow(ambiguous_glob_reexports)]

pub mod add_merchant;
pub mod agent_pay;
pub mod approve_payment;
pub mod deposit;
pub mod expire_payment;
pub mod initialize_vault;
pub mod reject_payment;
pub mod remove_merchant;
pub mod set_agent;
pub mod set_paused;
pub mod set_policy;
pub mod withdraw;

pub use add_merchant::*;
pub use agent_pay::*;
pub use approve_payment::*;
pub use deposit::*;
pub use expire_payment::*;
pub use initialize_vault::*;
pub use reject_payment::*;
pub use remove_merchant::*;
pub use set_agent::*;
pub use set_paused::*;
pub use set_policy::*;
pub use withdraw::*;
