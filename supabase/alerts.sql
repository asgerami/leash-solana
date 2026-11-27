-- Approval-alert sign-ups: which devices to notify for which vault.
-- Run once in your Supabase project (SQL editor). Used by app/src/server/alerts/store.ts.

create table if not exists alert_targets (
  vault text not null,          -- the vault's address
  device text not null,         -- short hash of the push token / endpoint (deviceId in the SDK)
  target jsonb not null,        -- { kind: "fcm", token } or { kind: "web", subscription }
  created_at timestamptz not null default now(),
  primary key (vault, device)
);

-- Row level security with no policies: the public (anon) key can't read or write anything.
-- Only our server, which uses the service role key, can.
alter table alert_targets enable row level security;
