-- ============================================================================
-- Migration 003: Serverless DB Rate Limiting & Free-Tier pg_cron Scheduling
-- Prerequisite: In Supabase Dashboard -> Database -> Extensions, enable "pg_cron"
-- before running this migration so the 5-minute lifecycle/cleanup schedule is created.
-- ============================================================================

create table if not exists public.paid_rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 1,
  primary key (key, window_start)
);

create index if not exists idx_paid_rate_limits_window_start
  on public.paid_rate_limits (window_start);

alter table public.paid_rate_limits enable row level security;

create or replace function public.paid_rate_limit_check(
  p_key text,
  p_max int,
  p_window_seconds int
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window_sec int := greatest(1, coalesce(p_window_seconds, 60));
  v_max int := greatest(1, coalesce(p_max, 1));
  v_epoch double precision;
  v_window_start timestamptz;
  v_count int;
begin
  if p_key is null or char_length(trim(p_key)) = 0 then
    return false;
  end if;

  v_epoch := floor(extract(epoch from clock_timestamp()) / v_window_sec) * v_window_sec;
  v_window_start := to_timestamp(v_epoch);

  insert into public.paid_rate_limits (key, window_start, count)
  values (p_key, v_window_start, 1)
  on conflict (key, window_start) do update
    set count = public.paid_rate_limits.count + 1
  returning count into v_count;

  return v_count <= v_max;
end;
$$;

revoke execute on function public.paid_rate_limit_check(text, int, int) from public, anon, authenticated;
grant execute on function public.paid_rate_limit_check(text, int, int) to service_role;

-- Schedule paid_process_tournament_lifecycle() and paid_rate_limits cleanup (> 1 day) every 5 minutes
-- Prerequisite: Enable pg_cron in Supabase Dashboard -> Database -> Extensions
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'paid_lifecycle_and_rate_limit_cleanup') then
      perform cron.unschedule('paid_lifecycle_and_rate_limit_cleanup');
    end if;
    perform cron.schedule(
      'paid_lifecycle_and_rate_limit_cleanup',
      '*/5 * * * *',
      $cmd$
        select public.paid_process_tournament_lifecycle();
        delete from public.paid_rate_limits where window_start < now() - interval '1 day';
      $cmd$
    );
  end if;
end;
$$;
