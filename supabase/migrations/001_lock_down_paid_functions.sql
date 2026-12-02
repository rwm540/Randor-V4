-- ============================================================================
-- Migration 001: Lock Down SECURITY DEFINER Function EXECUTE Privileges
-- ============================================================================

-- 1. Money & item-moving RPCs: service_role ONLY (revoke from public, anon, authenticated)
revoke execute on function public.paid_apply_ledger_entry(uuid, text, bigint, text, text, text) from public, anon, authenticated;
grant execute on function public.paid_apply_ledger_entry(uuid, text, bigint, text, text, text) to service_role;

revoke execute on function public.paid_request_withdrawal(text, bigint, int, text, bigint, int, uuid) from public, anon, authenticated;
grant execute on function public.paid_request_withdrawal(text, bigint, int, text, bigint, int, uuid) to service_role;

revoke execute on function public.paid_buy_system_item(text, text, uuid) from public, anon, authenticated;
grant execute on function public.paid_buy_system_item(text, text, uuid) to service_role;

revoke execute on function public.paid_enter_or_replay_tournament(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.paid_enter_or_replay_tournament(uuid, text, uuid) to service_role;

revoke execute on function public.paid_enter_tournament(uuid, uuid) from public, anon, authenticated;
grant execute on function public.paid_enter_tournament(uuid, uuid) to service_role;

revoke execute on function public.paid_record_match_outcome(uuid, text, jsonb, jsonb, bigint, bigint, uuid) from public, anon, authenticated;
grant execute on function public.paid_record_match_outcome(uuid, text, jsonb, jsonb, bigint, bigint, uuid) to service_role;

revoke execute on function public.paid_save_tournament_match(uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.paid_save_tournament_match(uuid, jsonb, uuid) to service_role;

revoke execute on function public.paid_create_market_listing(uuid, bigint, uuid) from public, anon, authenticated;
grant execute on function public.paid_create_market_listing(uuid, bigint, uuid) to service_role;

revoke execute on function public.paid_cancel_market_listing(uuid, uuid) from public, anon, authenticated;
grant execute on function public.paid_cancel_market_listing(uuid, uuid) to service_role;

revoke execute on function public.paid_buy_market_listing(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.paid_buy_market_listing(uuid, text, uuid) to service_role;

revoke execute on function public.paid_consume_competitive_item(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.paid_consume_competitive_item(uuid, uuid, uuid) to service_role;

-- 2. Auth-UID-scoped account helpers: keep EXECUTE for authenticated only
revoke execute on function public.paid_ensure_account(text) from public, anon;
grant execute on function public.paid_ensure_account(text) to authenticated;

revoke execute on function public.paid_link_wallet(text, text, text) from public, anon;
grant execute on function public.paid_link_wallet(text, text, text) to authenticated;

-- 3. Trigger function: no direct RPC execution
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;

-- 4. Lock future functions created in public schema by default
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Verification query: list all functions in schema public executable by anon
-- select
--   n.nspname as schema_name,
--   p.proname as function_name,
--   pg_get_function_identity_arguments(p.oid) as identity_arguments
-- from pg_proc p
-- join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public'
--   and has_function_privilege('anon', p.oid, 'EXECUTE')
-- order by p.proname, identity_arguments;
