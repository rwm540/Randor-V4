-- ============================================================================
-- Migration 002: Harden finish-match, 24h Item Locks, Command Log & Payout Review
-- ============================================================================

-- 1. Track starting loadout and server-issued match ID per tournament entry
alter table public.paid_tournament_entries
  add column if not exists starting_loadout jsonb not null
  default '{"units":{"rifle_square":5},"missiles":{},"coins":5000}'::jsonb;

alter table public.paid_tournament_entries
  add column if not exists current_match_id uuid not null default gen_random_uuid();

-- 2. Add 24h tradability/withdrawal lock timestamp on paid_items
alter table public.paid_items
  add column if not exists available_after timestamptz not null default now();

-- 3. Store match_id and compact command_log (max 200 KB) on results & per-match submissions
alter table public.paid_tournament_results
  add column if not exists match_id text;

alter table public.paid_tournament_results
  add column if not exists command_log jsonb not null default '[]'::jsonb;

alter table public.paid_tournament_results
  drop constraint if exists paid_tournament_results_command_log_size_check;
alter table public.paid_tournament_results
  add constraint paid_tournament_results_command_log_size_check
  check (octet_length(command_log::text) <= 204800);

create table if not exists public.paid_tournament_match_submissions (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.paid_tournaments(id) on delete cascade,
  entry_id uuid not null references public.paid_tournament_entries(id) on delete cascade,
  user_id uuid not null references public.paid_accounts(user_id) on delete restrict,
  match_id text not null,
  outcome text not null check (outcome in ('won', 'lost')),
  score bigint not null default 0,
  coins_amount bigint not null default 0,
  command_log jsonb not null default '[]'::jsonb check (octet_length(command_log::text) <= 204800),
  created_at timestamptz not null default now(),
  unique (tournament_id, entry_id, match_id)
);

alter table public.paid_tournament_match_submissions enable row level security;

-- 4. Record starting loadout & fresh matchId on entry and replay
create or replace function public.paid_enter_or_replay_tournament(
  p_tournament_id uuid,
  p_idempotency_key text default null,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_user_id);
  v_t public.paid_tournaments;
  v_entry public.paid_tournament_entries;
  v_count int;
  v_bal bigint;
  v_ledger public.paid_wallet_ledger;
  v_idem text := coalesce(p_idempotency_key, replace(gen_random_uuid()::text, '-', ''));
  v_loadout jsonb := '{"units":{"rifle_square":5},"missiles":{},"coins":5000}'::jsonb;
  v_match_id uuid := gen_random_uuid();
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_t from public.paid_tournaments where id = p_tournament_id for update;
  if not found then
    raise exception 'TOURNAMENT_NOT_FOUND';
  end if;

  select * into v_entry
  from public.paid_tournament_entries
  where tournament_id = p_tournament_id and user_id = v_uid
  for update;

  if not found then
    if v_t.status <> 'registration_open' or now() < v_t.registration_starts_at or now() >= v_t.registration_closes_at then
      raise exception 'TOURNAMENT_REGISTRATION_CLOSED';
    end if;

    select count(*) into v_count
    from public.paid_tournament_entries
    where tournament_id = p_tournament_id and status = 'active';
    if v_count >= v_t.max_participants then
      raise exception 'TOURNAMENT_FULL';
    end if;

    v_ledger := public.paid_apply_ledger_entry(
      v_uid,
      'tournament_entry_debit',
      -v_t.entry_fee_cents,
      'tournament_entry',
      v_t.id::text,
      'entry:' || v_t.id::text || ':' || v_uid::text
    );

    insert into public.paid_tournament_entries (
      tournament_id, user_id, fee_paid_cents, status, outcome, free_reentry, starting_loadout, current_match_id
    )
    values (
      p_tournament_id, v_uid, v_t.entry_fee_cents, 'active', 'pending', false, v_loadout, v_match_id
    );

    update public.paid_tournaments
    set prize_pool_cents = prize_pool_cents + v_t.entry_fee_cents
    where id = p_tournament_id;

    return jsonb_build_object(
      'ok', true,
      'idempotent', false,
      'chargedCents', v_t.entry_fee_cents,
      'freeReentry', false,
      'balanceCents', v_ledger.balance_after_cents,
      'matchId', v_match_id,
      'startingLoadout', v_loadout
    );
  end if;

  if v_entry.status <> 'active' then
    raise exception 'TOURNAMENT_ENTRY_REFUNDED';
  end if;

  if v_entry.outcome = 'pending' then
    select balance_cents into v_bal from public.paid_accounts where user_id = v_uid;
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'chargedCents', 0,
      'freeReentry', v_entry.free_reentry,
      'balanceCents', coalesce(v_bal, 0),
      'matchId', v_entry.current_match_id,
      'startingLoadout', v_entry.starting_loadout
    );
  end if;

  if now() < v_t.starts_at or now() >= v_t.ends_at then
    raise exception 'TOURNAMENT_PLAY_WINDOW_CLOSED';
  end if;

  if v_entry.free_reentry then
    update public.paid_tournament_entries
    set outcome = 'pending',
        matches_played = matches_played + 1,
        starting_loadout = v_loadout,
        current_match_id = v_match_id
    where id = v_entry.id;

    select balance_cents into v_bal from public.paid_accounts where user_id = v_uid;
    return jsonb_build_object(
      'ok', true,
      'idempotent', false,
      'chargedCents', 0,
      'freeReentry', true,
      'balanceCents', coalesce(v_bal, 0),
      'matchId', v_match_id,
      'startingLoadout', v_loadout
    );
  end if;

  v_ledger := public.paid_apply_ledger_entry(
    v_uid,
    'tournament_reentry_debit',
    -v_t.reentry_fee_cents,
    'tournament_reentry',
    v_t.id::text,
    'reentry:' || v_t.id::text || ':' || v_uid::text || ':' || v_idem
  );

  update public.paid_tournament_entries
  set outcome = 'pending',
      fee_paid_cents = fee_paid_cents + v_t.reentry_fee_cents,
      matches_played = matches_played + 1,
      starting_loadout = v_loadout,
      current_match_id = v_match_id
  where id = v_entry.id;

  update public.paid_tournaments
  set prize_pool_cents = prize_pool_cents + v_t.reentry_fee_cents
  where id = p_tournament_id;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'chargedCents', v_t.reentry_fee_cents,
    'freeReentry', false,
    'balanceCents', v_ledger.balance_after_cents,
    'matchId', v_match_id,
    'startingLoadout', v_loadout
  );
end;
$$;

revoke execute on function public.paid_enter_or_replay_tournament(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.paid_enter_or_replay_tournament(uuid, text, uuid) to service_role;

-- 5. Hardened finish-match outcome recorder:
--    - Tournament must be 'active', entry must be 'active' & 'pending'
--    - One accepted submission per (tournament_id, entry_id, match_id)
--    - Rejects units, missiles, or coins exceeding starting_loadout + documented per-match max gain
--      (units +50, missiles +10, coins +100000), raising MATCH_RESULT_REJECTED and logging alert
--    - Never converts coinsAmount into a tradable paid_items token
--    - Mints surviving unit/missile items in 'locked' status for 24h (available_after)
--    - Stores compact command_log (<= 200 KB)
drop function if exists public.paid_record_match_outcome(uuid, text, jsonb, jsonb, bigint, bigint, uuid);

create or replace function public.paid_record_match_outcome(
  p_tournament_id uuid,
  p_outcome text,
  p_units jsonb default '[]'::jsonb,
  p_missiles jsonb default '[]'::jsonb,
  p_coins_amount bigint default 0,
  p_score bigint default 0,
  p_user_id uuid default null,
  p_match_id text default null,
  p_command_log jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_user_id);
  v_t public.paid_tournaments;
  v_entry public.paid_tournament_entries;
  v_u jsonb;
  v_m jsonb;
  v_qty int;
  v_i int;
  v_kind text;
  v_item_id uuid;
  v_serial text;
  v_saved_count int := 0;
  v_match_id text;
  v_cmd_log jsonb := coalesce(p_command_log, '[]'::jsonb);

  -- Starting loadout counts + documented per-match max gains
  v_start_units int := 0;
  v_start_missiles int := 0;
  v_start_coins bigint := 0;
  c_max_unit_gain constant int := 50;
  c_max_missile_gain constant int := 10;
  c_max_coins_gain constant bigint := 100000;

  v_total_units int := 0;
  v_total_missiles int := 0;
  v_coins bigint := coalesce(p_coins_amount, 0);
  v_lock_until timestamptz := now() + interval '24 hours';
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;
  if p_outcome not in ('won', 'lost') then
    raise exception 'INVALID_OUTCOME';
  end if;
  if jsonb_typeof(v_cmd_log) <> 'array' then
    raise exception 'INVALID_COMMAND_LOG';
  end if;
  if octet_length(v_cmd_log::text) > 204800 then
    raise exception 'COMMAND_LOG_TOO_LARGE';
  end if;

  select * into v_t from public.paid_tournaments where id = p_tournament_id for update;
  if not found then
    raise exception 'TOURNAMENT_NOT_FOUND';
  end if;
  if v_t.status <> 'active' then
    raise exception 'TOURNAMENT_NOT_ACTIVE';
  end if;

  select * into v_entry
  from public.paid_tournament_entries
  where tournament_id = p_tournament_id and user_id = v_uid and status = 'active'
  for update;
  if not found then
    raise exception 'NOT_REGISTERED_IN_TOURNAMENT';
  end if;
  if v_entry.outcome <> 'pending' then
    raise exception 'MATCH_ALREADY_SUBMITTED';
  end if;

  v_match_id := coalesce(nullif(trim(p_match_id), ''), v_entry.current_match_id::text);
  if exists (
    select 1 from public.paid_tournament_match_submissions
    where tournament_id = p_tournament_id and entry_id = v_entry.id and match_id = v_match_id
  ) then
    raise exception 'DUPLICATE_MATCH_SUBMISSION';
  end if;

  -- Resolve granted starting loadout totals
  select coalesce(sum((val)::int), 0) into v_start_units
  from jsonb_each_text(coalesce(v_entry.starting_loadout->'units', '{}'::jsonb)) as t(key, val);

  select coalesce(sum((val)::int), 0) into v_start_missiles
  from jsonb_each_text(coalesce(v_entry.starting_loadout->'missiles', '{}'::jsonb)) as t(key, val);

  v_start_coins := coalesce((v_entry.starting_loadout->>'coins')::bigint, 5000);

  -- Tally submitted units & missiles
  for v_u in select * from jsonb_array_elements(coalesce(p_units, '[]'::jsonb))
  loop
    v_kind := v_u->>'unitKind';
    v_qty := coalesce((v_u->>'count')::int, 0);
    if v_qty < 0 then
      raise exception 'MATCH_RESULT_REJECTED';
    end if;
    if v_kind in ('tank', 'rifle_scout', 'rifle_square', 'rifle_diamond', 'rifle_elite', 'flag_bearer', 'bomber') then
      v_total_units := v_total_units + v_qty;
    end if;
  end loop;

  for v_m in select * from jsonb_array_elements(coalesce(p_missiles, '[]'::jsonb))
  loop
    v_kind := v_m->>'missileKind';
    v_qty := coalesce((v_m->>'count')::int, 0);
    if v_qty < 0 then
      raise exception 'MATCH_RESULT_REJECTED';
    end if;
    if v_kind in ('missile_1', 'missile_2', 'missile_3') then
      v_total_missiles := v_total_missiles + v_qty;
    end if;
  end loop;

  -- Enforce starting loadout + documented per-match max gain caps
  if v_coins < 0
     or v_coins > (v_start_coins + c_max_coins_gain)
     or v_total_units > (v_start_units + c_max_unit_gain)
     or v_total_missiles > (v_start_missiles + c_max_missile_gain) then
    insert into public.paid_audit_alerts (event_type, details)
    values (
      'MATCH_RESULT_REJECTED',
      jsonb_build_object(
        'tournament_id', p_tournament_id,
        'entry_id', v_entry.id,
        'user_id', v_uid,
        'match_id', v_match_id,
        'submitted_units', v_total_units,
        'max_units', v_start_units + c_max_unit_gain,
        'submitted_missiles', v_total_missiles,
        'max_missiles', v_start_missiles + c_max_missile_gain,
        'submitted_coins', v_coins,
        'max_coins', v_start_coins + c_max_coins_gain
      )
    );
    raise exception 'MATCH_RESULT_REJECTED';
  end if;

  -- Save remaining troops & tanks into Vault locked for 24h
  for v_u in select * from jsonb_array_elements(coalesce(p_units, '[]'::jsonb))
  loop
    v_kind := v_u->>'unitKind';
    v_qty := greatest(0, coalesce((v_u->>'count')::int, 0));
    if v_kind in ('tank', 'rifle_scout', 'rifle_square', 'rifle_diamond', 'rifle_elite', 'flag_bearer', 'bomber') and v_qty > 0 then
      for v_i in 1..v_qty loop
        v_item_id := gen_random_uuid();
        v_serial := 'RET-' || upper(substr(replace(v_item_id::text, '-', ''), 1, 12));
        insert into public.paid_items (
          id, serial_code, item_type, title, rarity, owner_id, status, available_after, metadata
        ) values (
          v_item_id,
          v_serial,
          case when v_kind = 'tank' then 'tank' else 'troops' end,
          coalesce(nullif(v_u->>'title', ''), v_kind),
          case when v_kind = 'tank' then 'epic' else 'rare' end,
          v_uid,
          'locked',
          v_lock_until,
          jsonb_build_object('unitKind', v_kind, 'sourceTournamentId', p_tournament_id, 'matchId', v_match_id)
        );
        v_saved_count := v_saved_count + 1;
      end loop;
    end if;
  end loop;

  -- Save remaining missiles into Vault locked for 24h
  for v_m in select * from jsonb_array_elements(coalesce(p_missiles, '[]'::jsonb))
  loop
    v_kind := v_m->>'missileKind';
    v_qty := greatest(0, coalesce((v_m->>'count')::int, 0));
    if v_kind in ('missile_1', 'missile_2', 'missile_3') and v_qty > 0 then
      for v_i in 1..v_qty loop
        v_item_id := gen_random_uuid();
        v_serial := 'MSL-' || upper(substr(replace(v_item_id::text, '-', ''), 1, 12));
        insert into public.paid_items (
          id, serial_code, item_type, title, rarity, owner_id, status, available_after, metadata
        ) values (
          v_item_id,
          v_serial,
          'missile',
          coalesce(nullif(v_m->>'title', ''), v_kind),
          case when v_kind = 'missile_3' then 'legendary' when v_kind = 'missile_2' then 'epic' else 'rare' end,
          v_uid,
          'locked',
          v_lock_until,
          jsonb_build_object('missileKind', v_kind, 'sourceTournamentId', p_tournament_id, 'matchId', v_match_id)
        );
        v_saved_count := v_saved_count + 1;
      end loop;
    end if;
  end loop;

  -- Note: client-sent coinsAmount is NEVER converted into a tradable vault token item.

  insert into public.paid_tournament_match_submissions (
    tournament_id, entry_id, user_id, match_id, outcome, score, coins_amount, command_log
  ) values (
    p_tournament_id, v_entry.id, v_uid, v_match_id, p_outcome, greatest(0, p_score), v_coins, v_cmd_log
  );

  update public.paid_tournament_entries
  set outcome = p_outcome,
      free_reentry = (p_outcome = 'won'),
      last_finished_at = now()
  where id = v_entry.id;

  insert into public.paid_tournament_results (tournament_id, user_id, score, match_id, command_log, verified_at)
  values (p_tournament_id, v_uid, greatest(0, p_score), v_match_id, v_cmd_log, now())
  on conflict (tournament_id, user_id) do update
    set score = greatest(public.paid_tournament_results.score, excluded.score),
        match_id = case
          when excluded.score >= public.paid_tournament_results.score then excluded.match_id
          else public.paid_tournament_results.match_id
        end,
        command_log = case
          when excluded.score >= public.paid_tournament_results.score then excluded.command_log
          else public.paid_tournament_results.command_log
        end,
        verified_at = now();

  delete from public.paid_tournament_saves
  where tournament_id = p_tournament_id and user_id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'outcome', p_outcome,
    'matchId', v_match_id,
    'savedItemsCount', v_saved_count,
    'lockedUntil', v_lock_until,
    'freeReentry', (p_outcome = 'won'),
    'reentryFeeCents', v_t.reentry_fee_cents
  );
end;
$$;

revoke execute on function public.paid_record_match_outcome(uuid, text, jsonb, jsonb, bigint, bigint, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.paid_record_match_outcome(uuid, text, jsonb, jsonb, bigint, bigint, uuid, text, jsonb) to service_role;

-- 6. Enforce 24h lock (available_after) in P2P Market Listing & Competitive Item Use
create or replace function public.paid_create_market_listing(
  p_item_id uuid,
  p_price_cents bigint,
  p_seller_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_seller_id);
  v_acct public.paid_accounts;
  v_item public.paid_items;
  v_listing_id uuid := gen_random_uuid();
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;
  if p_price_cents < 100 or p_price_cents > 10000000 then
    raise exception 'INVALID_LISTING_PRICE';
  end if;

  select * into v_acct from public.paid_accounts where user_id = v_uid;
  if not found or v_acct.role <> 'player' or v_acct.is_frozen then
    raise exception 'P2P_PLAYERS_ONLY';
  end if;

  select * into v_item from public.paid_items where id = p_item_id for update;
  if not found or v_item.owner_id <> v_uid then
    raise exception 'ITEM_OWNERSHIP_INVALID';
  end if;
  if v_item.available_after > now() then
    raise exception 'ITEM_LOCKED_UNTIL_AVAILABLE';
  end if;
  if v_item.status = 'locked' and v_item.available_after <= now() then
    v_item.status := 'inventory';
  end if;
  if v_item.status <> 'inventory' then
    raise exception 'ITEM_NOT_LISTABLE';
  end if;

  update public.paid_items set status = 'listed' where id = p_item_id;
  insert into public.paid_market_listings (id, item_id, seller_id, price_cents, status)
  values (v_listing_id, p_item_id, v_uid, p_price_cents, 'open');

  return jsonb_build_object('ok', true, 'listingId', v_listing_id, 'itemId', p_item_id, 'priceCents', p_price_cents);
end;
$$;

revoke execute on function public.paid_create_market_listing(uuid, bigint, uuid) from public, anon, authenticated;
grant execute on function public.paid_create_market_listing(uuid, bigint, uuid) to service_role;

create or replace function public.paid_consume_competitive_item(
  p_item_id uuid,
  p_tournament_id uuid,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_user_id);
  v_item public.paid_items;
  v_entry public.paid_tournament_entries;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;
  select * into v_entry from public.paid_tournament_entries
  where tournament_id = p_tournament_id and user_id = v_uid and status = 'active';
  if not found then
    raise exception 'NOT_REGISTERED_IN_TOURNAMENT';
  end if;

  select * into v_item from public.paid_items where id = p_item_id for update;
  if not found or v_item.owner_id <> v_uid then
    raise exception 'COMPETITIVE_ITEM_NOT_AVAILABLE';
  end if;
  if v_item.available_after > now() then
    raise exception 'ITEM_LOCKED_UNTIL_AVAILABLE';
  end if;
  if v_item.status = 'locked' and v_item.available_after <= now() then
    v_item.status := 'inventory';
  end if;
  if v_item.status <> 'inventory' then
    raise exception 'COMPETITIVE_ITEM_NOT_AVAILABLE';
  end if;

  update public.paid_items set status = 'consumed' where id = p_item_id;
  return jsonb_build_object(
    'ok', true,
    'itemId', v_item.id,
    'itemType', v_item.item_type,
    'title', v_item.title,
    'metadata', v_item.metadata
  );
end;
$$;

revoke execute on function public.paid_consume_competitive_item(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.paid_consume_competitive_item(uuid, uuid, uuid) to service_role;

-- 7. Tournament payout review guard (> configurable threshold OR winner score > 3x median -> 'needs_review')
drop function if exists public.paid_process_tournament_lifecycle();

create or replace function public.paid_process_tournament_lifecycle(
  p_prize_review_threshold_cents bigint default 50000
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t public.paid_tournaments;
  v_entry record;
  v_res record;
  v_count int;
  v_rank int;
  v_payout bigint;
  v_median_score numeric;
  v_threshold bigint := coalesce(p_prize_review_threshold_cents, 50000);
  v_processed int := 0;
  v_flagged int := 0;
begin
  for v_t in
    select * from public.paid_tournaments
    where status in ('registration_open', 'registration_closed', 'active')
    for update
  loop
    begin
      if v_t.status = 'registration_open' and now() >= v_t.registration_closes_at then
        select count(*) into v_count from public.paid_tournament_entries
        where tournament_id = v_t.id and status = 'active';
        if v_count < v_t.min_participants then
          for v_entry in
            select * from public.paid_tournament_entries
            where tournament_id = v_t.id and status = 'active'
          loop
            perform public.paid_apply_ledger_entry(
              v_entry.user_id,
              'tournament_refund_credit',
              v_entry.fee_paid_cents,
              'tournament_refund',
              v_t.id::text,
              'refund:' || v_t.id::text || ':' || v_entry.user_id::text
            );
            update public.paid_tournament_entries set status = 'refunded' where id = v_entry.id;
          end loop;
          update public.paid_tournaments set prize_pool_cents = 0, status = 'cancelled_refunded' where id = v_t.id;
        else
          update public.paid_tournaments
          set status = case when now() >= v_t.starts_at then 'active' else 'registration_closed' end
          where id = v_t.id;
        end if;
        v_processed := v_processed + 1;
      elsif v_t.status = 'registration_closed' and now() >= v_t.starts_at then
        update public.paid_tournaments set status = 'active' where id = v_t.id;
        v_processed := v_processed + 1;
      elsif v_t.status = 'active' and now() >= v_t.ends_at then
        select percentile_cont(0.5) within group (order by r.score)
        into v_median_score
        from public.paid_tournament_results r
        join public.paid_tournament_entries e
          on e.tournament_id = r.tournament_id and e.user_id = r.user_id and e.status = 'active'
        where r.tournament_id = v_t.id;

        -- Pre-flight validation pass so anomalies trigger 'needs_review' with zero partial payouts
        v_rank := 0;
        for v_res in
          select r.user_id, r.score
          from public.paid_tournament_results r
          join public.paid_tournament_entries e
            on e.tournament_id = r.tournament_id and e.user_id = r.user_id and e.status = 'active'
          where r.tournament_id = v_t.id
          order by r.score desc, r.verified_at asc, r.user_id asc
          limit least(v_t.max_winners, coalesce(array_length(v_t.prize_split_bps, 1), 0))
        loop
          v_rank := v_rank + 1;
          v_payout := (v_t.prize_pool_cents * v_t.prize_split_bps[v_rank]) / 10000;
          if v_payout > v_threshold then
            raise exception 'PAYOUT_THRESHOLD_EXCEEDED_REVIEW';
          end if;
          if coalesce(v_median_score, 0) > 0 and v_res.score > (v_median_score * 3) then
            raise exception 'WINNER_SCORE_ANOMALY_REVIEW';
          end if;
        end loop;

        if v_rank = 0 then
          raise exception 'NO_VERIFIED_RESULTS_AT_SETTLEMENT';
        end if;

        v_rank := 0;
        for v_res in
          select r.user_id, r.score
          from public.paid_tournament_results r
          join public.paid_tournament_entries e
            on e.tournament_id = r.tournament_id and e.user_id = r.user_id and e.status = 'active'
          where r.tournament_id = v_t.id
          order by r.score desc, r.verified_at asc, r.user_id asc
          limit least(v_t.max_winners, coalesce(array_length(v_t.prize_split_bps, 1), 0))
        loop
          v_rank := v_rank + 1;
          v_payout := (v_t.prize_pool_cents * v_t.prize_split_bps[v_rank]) / 10000;
          if v_payout > 0 then
            perform public.paid_apply_ledger_entry(
              v_res.user_id,
              'tournament_prize_credit',
              v_payout,
              'tournament_payout',
              v_t.id::text,
              'payout:' || v_t.id::text || ':' || v_rank::text || ':' || v_res.user_id::text
            );
            insert into public.paid_tournament_payouts (tournament_id, user_id, rank, amount_cents)
            values (v_t.id, v_res.user_id, v_rank, v_payout)
            on conflict do nothing;
          end if;
        end loop;

        update public.paid_tournaments set status = 'completed' where id = v_t.id;
        v_processed := v_processed + 1;
      end if;
    exception when others then
      update public.paid_tournaments set status = 'needs_review', last_error = sqlerrm where id = v_t.id;
      insert into public.paid_audit_alerts (event_type, details)
      values ('TOURNAMENT_SETTLEMENT_REVIEW', jsonb_build_object('tournament_id', v_t.id, 'error', sqlerrm));
      v_flagged := v_flagged + 1;
    end;
  end loop;
  return jsonb_build_object('processed', v_processed, 'flaggedForReview', v_flagged);
end;
$$;

revoke execute on function public.paid_process_tournament_lifecycle(bigint) from public, anon, authenticated;
grant execute on function public.paid_process_tournament_lifecycle(bigint) to service_role;
