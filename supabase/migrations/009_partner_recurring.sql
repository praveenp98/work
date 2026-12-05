-- Partner commission is recurring (Dec 3, 2026): 20% of every payment while the referred seller stays.
-- One partner_referrals row per payment (was one per team). Replays are ignored by payment_id.
update partner_referrals set payment_id = workspace_id || ':' || paid_at::text where payment_id is null;
alter table partner_referrals drop constraint if exists partner_referrals_workspace_id_key;
alter table partner_referrals alter column payment_id set not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'partner_referrals_payment_id_key') then
    alter table partner_referrals add constraint partner_referrals_payment_id_key unique (payment_id);
  end if;
end $$;
create index if not exists partner_referrals_ws on partner_referrals (workspace_id, paid_at);
