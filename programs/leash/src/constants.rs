//! Seeds and sizes shared by the whole program.

/// Seed prefix for the `Vault` PDA: `["vault", owner]`.
pub const VAULT_SEED: &[u8] = b"vault";

/// Seed prefix for a `MerchantEntry` PDA: `["merchant", vault, merchant_wallet]`.
pub const MERCHANT_SEED: &[u8] = b"merchant";

/// Seed prefix for a `PendingPayment` PDA: `["pending", vault, payment_id]`.
pub const PENDING_SEED: &[u8] = b"pending";

/// Every Anchor account starts with an 8-byte discriminator that identifies its type.
pub const DISCRIMINATOR_SIZE: usize = 8;

/// Longest memo (order id / reason) the agent can attach to a payment, in bytes.
pub const MAX_MEMO_LEN: usize = 64;

/// Length of a "unix day". The daily cap resets when `unix_timestamp / SECONDS_PER_DAY` changes.
pub const SECONDS_PER_DAY: i64 = 86_400;

/// How long a `PendingPayment` can wait for the owner. After this it can no longer be
/// approved, and anyone can close it with `expire_payment` (the rent goes back to the agent).
#[cfg(not(feature = "short-ttl"))]
pub const PENDING_TTL_SECONDS: i64 = SECONDS_PER_DAY;

/// Test builds (`--features short-ttl`, used by scripts/test-local.sh) shorten it to 20 seconds,
/// so the tests can watch a payment expire. Deploys always use the normal build above.
#[cfg(feature = "short-ttl")]
pub const PENDING_TTL_SECONDS: i64 = 20;
