-- Amazon Agent Policy (BSA Section 19, Dec 7, 2026): global stop + gateway write log. Run in the Supabase SQL editor.

-- Stops: all Amazon access halts for one account, one organisation (workspace) or everyone, within a minute
-- (the gateway re-reads this table at least every 30 seconds). Rows are never deleted: a lift sets lifted_at.
create table if not exists amazon_stops (
  id uuid primary key,
  scope text not null check (scope in ('all', 'org', 'account')),
  target text not null,
  created_at timestamptz not null default now(),
  lifted_at timestamptz,
  data jsonb not null
);
create index if not exists amazon_stops_active on amazon_stops (created_at desc) where lifted_at is null;
alter table amazon_stops enable row level security;

-- Every live Amazon write made through the gateway (lib/amazon/gateway.ts): old + new values, who approved, measure date.
create table if not exists amazon_writes (
  id uuid primary key,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  account_id text not null,
  type text not null,
  at timestamptz not null default now(),
  data jsonb not null
);
create index if not exists amazon_writes_ws on amazon_writes (workspace_id, at desc);
create index if not exists amazon_writes_acct on amazon_writes (account_id, at desc);
alter table amazon_writes enable row level security;
