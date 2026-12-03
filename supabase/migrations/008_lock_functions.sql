-- Rocco: lock down SECURITY DEFINER functions (Dec 3, 2026; applied via the Supabase MCP).
-- Supabase's security advisor flagged that anon/authenticated could call these through /rest/v1/rpc.
-- The app only calls them with the service role key (lib/limits.ts, lib/events.ts).
revoke execute on function public.rocco_funnel(int) from public, anon, authenticated;
revoke execute on function public.rocco_hit(text, int, int) from public, anon, authenticated;
revoke execute on function public.rocco_limits_cleanup() from public, anon, authenticated;
grant execute on function public.rocco_funnel(int) to service_role;
grant execute on function public.rocco_hit(text, int, int) to service_role;
grant execute on function public.rocco_limits_cleanup() to service_role;

-- Partner share default matches PARTNER_SHARE (20%, Praveen, Nov 25). The app always passes the share anyway.
alter table partners alter column share set default 0.2;
