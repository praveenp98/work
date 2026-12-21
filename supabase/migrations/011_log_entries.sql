-- Rocco Logs (Dec 21, 2026; docs/LOGS.md): one row per change to an Amazon account, whatever tool made it.
-- Sources: reported (another tool through Claude / Claude Code, `log_change`), amazon_history (Amazon's ads change
-- history), snapshot_diff (daily listing snapshot). Rocco's own changes are read from actions / amazon_writes and
-- merged on the fly (source 'rocco' is allowed here for completeness). Run in the Supabase SQL editor. Safe to run twice.
create table if not exists log_entries (
  id text primary key,
  ws_id uuid not null references workspaces(id) on delete cascade,
  account_id text not null,
  at timestamptz not null,
  area text not null,
  entity text not null,
  entity_id text,
  campaign text,
  from_value text,
  to_value text,
  source text not null check (source in ('rocco', 'reported', 'amazon_history', 'snapshot_diff')),
  tool text,
  who text,
  why text,
  result text,
  match_id text,
  raw jsonb,
  created_at timestamptz not null default now()
);
create index if not exists log_entries_ws on log_entries (ws_id, at desc);
create index if not exists log_entries_acct on log_entries (ws_id, account_id, at desc);
alter table log_entries enable row level security;
