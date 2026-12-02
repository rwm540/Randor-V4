-- ============================================================================
-- Randor RTS Competitive Arena — Complete PostgreSQL Schema, RLS, Triggers & RPCs
-- DB-driven treasury receiving wallet (paid_treasury_config), exchange rate
-- (paid_exchange_rates), System Market fixed Vault-matched catalog & prices
-- (paid_system_catalog), Demo Vault burn flow, Donations (>= 10 POL),
-- Withdrawals, and Timed Tournaments (paid_tournaments).
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Player & Admin Accounts (USD Balance stored in integer cents)
create table if not exists public.paid_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  username text not null check (char_length(username) between 2 and 32),
  wallet_address text unique check (wallet_address is null or wallet_address ~ '^0x[a-f0-9]{40}$'),
  wallet_provider text check (wallet_provider is null or wallet_provider in ('metamask', 'trust_wallet', 'walletconnect')),
  role text not null default 'player' check (role in ('player', 'admin')),
  balance_cents bigint not null default 0 check (balance_cents >= 0),
  total_deposited_cents bigint not null default 0 check (total_deposited_cents >= 0),
  total_withdrawn_cents bigint not null default 0 check (total_withdrawn_cents >= 0),
  is_frozen boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Append-Only Immutable Wallet Ledger (USD Cents)
create table if not exists public.paid_wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.paid_accounts(user_id) on delete restrict,
  entry_type text not null check (entry_type in (
    'deposit_credit',
    'tournament_entry_debit',
    'tournament_reentry_debit',
    'tournament_refund_credit',
    'tournament_prize_credit',
    'system_market_buy_debit',
    'market_buy_debit',
    'market_sell_credit',
    'withdrawal_hold_debit',
    'withdrawal_reject_credit',
    'admin_adjustment'
  )),
  amount_cents bigint not null check (amount_cents <> 0),
  balance_after_cents bigint not null check (balance_after_cents >= 0),
  reference_type text not null,
  reference_id text not null,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

-- Ensure existing tables get updated entry_type constraint when re-running Query.sql
alter table public.paid_wallet_ledger drop constraint if exists paid_wallet_ledger_entry_type_check;
alter table public.paid_wallet_ledger add constraint paid_wallet_ledger_entry_type_check check (
  entry_type in (
    'deposit_credit',
    'tournament_entry_debit',
    'tournament_reentry_debit',
    'tournament_refund_credit',
    'tournament_prize_credit',
    'system_market_buy_debit',
    'market_buy_debit',
    'market_sell_credit',
    'withdrawal_hold_debit',
    'withdrawal_reject_credit',
    'admin_adjustment'
  )
);

create or replace function public.prevent_ledger_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'LEDGER_IMMUTABLE_APPEND_ONLY';
end;
$$;

drop trigger if exists trg_prevent_ledger_update on public.paid_wallet_ledger;
create trigger trg_prevent_ledger_update
before update or delete on public.paid_wallet_ledger
for each row execute function public.prevent_ledger_mutation();

-- 3. Database-Determined POL / USD Exchange Rate & Polygon Receiving Treasury Wallet
create table if not exists public.paid_treasury_config (
  id text primary key,
  chain_id int not null default 137 check (chain_id = 137),
  wallet_address text not null check (wallet_address ~ '^0x[a-f0-9]{40}$'),
  label text not null default 'Polygon Mainnet Receiving Wallet',
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
-- Note: Set your receiving Polygon wallet in DB with id = 'polygon_main', e.g.:
-- insert into public.paid_treasury_config (id, chain_id, wallet_address, label, is_active)
-- values ('polygon_main', 137, lower('<YOUR_POLYGON_WALLET_0x...>'), 'Polygon Mainnet Treasury', true)
-- on conflict (id) do update set wallet_address = excluded.wallet_address, is_active = true, updated_at = now();

create table if not exists public.paid_exchange_rates (
  id text primary key,
  price_usd numeric(18, 6) not null check (price_usd > 0 and price_usd <= 100000),
  source text not null default 'database',
  updated_at timestamptz not null default now()
);
-- Note: Set POL/USD in DB with id = 'pol_usd', e.g.:
-- insert into public.paid_exchange_rates (id, price_usd, source) values ('pol_usd', <PRICE_USD>, 'database');

-- 4. On-Chain Polygon Mainnet (Chain 137) Native POL Deposits -> USD Credits (Min $1)
create table if not exists public.paid_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.paid_accounts(user_id) on delete restrict,
  wallet_address text not null check (wallet_address ~ '^0x[a-f0-9]{40}$'),
  treasury_address text not null check (treasury_address ~ '^0x[a-f0-9]{40}$'),
  chain_id int not null check (chain_id = 137),
  chain_tx_hash text not null unique check (chain_tx_hash ~ '^0x[a-f0-9]{64}$'),
  pol_wei text not null,
  pol_price_usd numeric(18, 6) not null check (pol_price_usd > 0),
  amount_cents bigint not null check (amount_cents >= 100),
  block_number bigint not null check (block_number > 0),
  confirmations int not null check (confirmations >= 1),
  created_at timestamptz not null default now()
);

-- 5. Withdrawals (Min $5 = 500 cents, Max $2,000 = 200,000 cents)
create table if not exists public.paid_withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.paid_accounts(user_id) on delete restrict,
  destination_wallet text not null check (destination_wallet ~ '^0x[a-f0-9]{40}$'),
  amount_cents bigint not null check (amount_cents between 500 and 200000),
  chain_id int not null default 137 check (chain_id in (137, 80002)),
  idempotency_key text not null,
  status text not null default 'queued' check (status in ('queued', 'pending_manual_review', 'approved', 'settled', 'rejected')),
  review_required boolean not null default false,
  available_after timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

alter table public.paid_withdrawals drop constraint if exists paid_withdrawals_amount_cents_check;
alter table public.paid_withdrawals add constraint paid_withdrawals_amount_cents_check
  check (amount_cents between 500 and 200000);

-- 6. Competitive Vault Items (مخزن — Strictly Competitive Categories, Saved for Both Winners & Losers)
-- Types: missile | tank | troops | token (Strictly NOT usable in Demo mode)
create table if not exists public.paid_items (
  id uuid primary key default gen_random_uuid(),
  serial_code text not null unique check (serial_code ~ '^[A-Z0-9-]{8,48}$'),
  item_type text not null check (item_type in ('missile', 'tank', 'troops', 'token')),
  title text not null check (char_length(title) between 2 and 80),
  rarity text not null default 'common' check (rarity in ('common', 'rare', 'epic', 'legendary')),
  owner_id uuid not null references public.paid_accounts(user_id) on delete restrict,
  status text not null default 'inventory' check (status in ('inventory', 'listed', 'locked', 'consumed', 'burned')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_paid_wallet_ledger_user_created
  on public.paid_wallet_ledger (user_id, created_at desc);

create index if not exists idx_paid_items_owner_status
  on public.paid_items (owner_id, status);

-- 7. Database-Priced System Market Catalog (بازار سیستم — Missiles, Troops, Tanks & Game Coins)
-- No default items or prices in code; insert active items & USD-cent prices directly in DB.
create table if not exists public.paid_system_catalog (
  id text primary key,
  slot_id text not null check (slot_id in (
    'missile_1', 'missile_2', 'missile_3',
    'tank',
    'rifle_scout', 'rifle_square', 'rifle_diamond', 'rifle_elite', 'flag_bearer', 'bomber',
    'token'
  )),
  item_type text not null check (item_type in ('missile', 'tank', 'troops', 'token')),
  title text not null check (char_length(title) between 2 and 80),
  rarity text not null default 'common' check (rarity in ('common', 'rare', 'epic', 'legendary')),
  price_cents bigint not null check (price_cents between 100 and 10000000),
  metadata jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_paid_system_catalog_active_sort
  on public.paid_system_catalog (is_active, sort_order);

-- 8. Strictly Player-Only P2P Marketplace Listings (مارکت بازیکنان P2P — USD Pricing in DB)
create table if not exists public.paid_market_listings (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.paid_items(id) on delete restrict,
  seller_id uuid not null references public.paid_accounts(user_id) on delete restrict,
  buyer_id uuid references public.paid_accounts(user_id) on delete restrict,
  price_cents bigint not null check (price_cents between 100 and 10000000),
  status text not null default 'open' check (status in ('open', 'sold', 'cancelled')),
  created_at timestamptz not null default now(),
  sold_at timestamptz
);

create unique index if not exists idx_paid_market_one_open_per_item
  on public.paid_market_listings (item_id)
  where status = 'open';

-- 9. Timed Tournaments (4 Hours to Several Days Registration + Play Windows, DB Re-entry Fees)
-- No default tournaments are inserted; create tournaments strictly in the database.
create table if not exists public.paid_tournaments (
  id uuid primary key default gen_random_uuid(),
  panel_number int,
  title text not null check (char_length(title) between 3 and 80),
  entry_fee_cents bigint not null check (entry_fee_cents between 100 and 500000),
  reentry_fee_cents bigint not null check (reentry_fee_cents between 100 and 500000),
  registration_starts_at timestamptz not null default now(),
  registration_closes_at timestamptz not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  min_participants int not null check (min_participants between 2 and 100000),
  max_participants int not null check (max_participants >= min_participants and max_participants <= 100000),
  max_winners int not null check (max_winners between 1 and 1000),
  prize_split_bps int[] not null,
  status text not null default 'registration_open' check (status in (
    'registration_open', 'registration_closed', 'active', 'settling', 'completed',
    'cancelled_refunding', 'cancelled_refunded', 'needs_review'
  )),
  prize_pool_cents bigint not null default 0 check (prize_pool_cents >= 0),
  created_by uuid references public.paid_accounts(user_id) on delete set null,
  last_error text,
  created_at timestamptz not null default now()
);

alter table public.paid_tournaments add column if not exists registration_starts_at timestamptz not null default now();
alter table public.paid_tournaments add column if not exists reentry_fee_cents bigint;
alter table public.paid_tournaments drop constraint if exists paid_tournaments_reentry_fee_check;
alter table public.paid_tournaments add constraint paid_tournaments_reentry_fee_check
  check (reentry_fee_cents between 100 and 500000);
alter table public.paid_tournaments drop constraint if exists paid_tournaments_timed_window_check;
alter table public.paid_tournaments add constraint paid_tournaments_timed_window_check
  check (
    registration_closes_at >= registration_starts_at + interval '4 hours'
    and starts_at >= registration_closes_at
    and ends_at >= starts_at + interval '4 hours'
    and ends_at <= starts_at + interval '30 days'
  );

create index if not exists idx_paid_tournaments_status_dates
  on public.paid_tournaments (status, ends_at);

create table if not exists public.paid_tournament_entries (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.paid_tournaments(id) on delete cascade,
  user_id uuid not null references public.paid_accounts(user_id) on delete restrict,
  fee_paid_cents bigint not null check (fee_paid_cents > 0),
  status text not null default 'active' check (status in ('active', 'refunded')),
  outcome text not null default 'pending' check (outcome in ('pending', 'won', 'lost')),
  free_reentry boolean not null default false,
  matches_played int not null default 0,
  last_finished_at timestamptz,
  created_at timestamptz not null default now(),
  unique (tournament_id, user_id)
);

alter table public.paid_tournament_entries add column if not exists outcome text not null default 'pending';
alter table public.paid_tournament_entries add column if not exists free_reentry boolean not null default false;
alter table public.paid_tournament_entries add column if not exists matches_played int not null default 0;
alter table public.paid_tournament_entries add column if not exists last_finished_at timestamptz;

-- Auto-Saved In-Progress Competitive Matches (Restored identically on disconnect / exit)
create table if not exists public.paid_tournament_saves (
  tournament_id uuid not null references public.paid_tournaments(id) on delete cascade,
  user_id uuid not null references public.paid_accounts(user_id) on delete cascade,
  match_state jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);

create table if not exists public.paid_tournament_results (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.paid_tournaments(id) on delete cascade,
  user_id uuid not null references public.paid_accounts(user_id) on delete restrict,
  score bigint not null default 0,
  verified_at timestamptz not null default now(),
  unique (tournament_id, user_id)
);

create table if not exists public.paid_tournament_payouts (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.paid_tournaments(id) on delete cascade,
  user_id uuid not null references public.paid_accounts(user_id) on delete restrict,
  rank int not null check (rank >= 1),
  amount_cents bigint not null check (amount_cents > 0),
  created_at timestamptz not null default now(),
  unique (tournament_id, rank)
);

create table if not exists public.paid_audit_alerts (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.paid_accounts enable row level security;
alter table public.paid_wallet_ledger enable row level security;
alter table public.paid_exchange_rates enable row level security;
alter table public.paid_deposits enable row level security;
alter table public.paid_withdrawals enable row level security;
alter table public.paid_items enable row level security;
alter table public.paid_system_catalog enable row level security;
alter table public.paid_market_listings enable row level security;
alter table public.paid_tournaments enable row level security;
alter table public.paid_tournament_entries enable row level security;
alter table public.paid_tournament_saves enable row level security;
alter table public.paid_tournament_results enable row level security;
alter table public.paid_tournament_payouts enable row level security;
alter table public.paid_audit_alerts enable row level security;

drop policy if exists "public_read_exchange_rates" on public.paid_exchange_rates;
create policy "public_read_exchange_rates" on public.paid_exchange_rates
  for select using (true);

drop policy if exists "public_read_system_catalog" on public.paid_system_catalog;
create policy "public_read_system_catalog" on public.paid_system_catalog
  for select using (is_active = true);

drop policy if exists "public_read_tournaments" on public.paid_tournaments;
create policy "public_read_tournaments" on public.paid_tournaments
  for select using (status <> 'needs_review');

drop policy if exists "public_read_tournament_entries" on public.paid_tournament_entries;
create policy "public_read_tournament_entries" on public.paid_tournament_entries
  for select using (status = 'active');

drop policy if exists "manage_own_tournament_saves" on public.paid_tournament_saves;
create policy "manage_own_tournament_saves" on public.paid_tournament_saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "public_read_open_listings" on public.paid_market_listings;
create policy "public_read_open_listings" on public.paid_market_listings
  for select using (status = 'open');

drop policy if exists "public_read_listed_items" on public.paid_items;
create policy "public_read_listed_items" on public.paid_items
  for select using (status = 'listed' or auth.uid() = owner_id);

drop policy if exists "read_own_or_seller_accounts" on public.paid_accounts;
create policy "read_own_or_seller_accounts" on public.paid_accounts
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.paid_market_listings l
      where l.seller_id = paid_accounts.user_id and l.status = 'open'
    )
  );

drop policy if exists "read_own_ledger" on public.paid_wallet_ledger;
create policy "read_own_ledger" on public.paid_wallet_ledger
  for select using (auth.uid() = user_id);

drop policy if exists "read_own_deposits" on public.paid_deposits;
create policy "read_own_deposits" on public.paid_deposits
  for select using (auth.uid() = user_id);

drop policy if exists "read_own_withdrawals" on public.paid_withdrawals;
create policy "read_own_withdrawals" on public.paid_withdrawals
  for select using (auth.uid() = user_id);

-- ============================================================================
-- Trigger: Automatically create paid_accounts row (balance = 0, 0 items) on Sign Up
-- ============================================================================
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
begin
  v_username := coalesce(
    nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'username', ''), '[<>"''`&/\\;]', '', 'g'), ''),
    'Cmd_' || upper(left(replace(new.id::text, '-', ''), 6))
  );
  insert into public.paid_accounts (user_id, email, username, role, balance_cents)
  values (new.id, new.email, left(v_username, 32), 'player', 0)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_paid on auth.users;
create trigger on_auth_user_created_paid
after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- ============================================================================
-- Atomic RPC Functions
-- ============================================================================

create or replace function public.paid_ensure_account(p_username text default null)
returns public.paid_accounts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_clean text;
  v_row public.paid_accounts;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  select email into v_email from auth.users where id = v_uid;
  v_clean := coalesce(
    nullif(regexp_replace(coalesce(p_username, ''), '[<>"''`&/\\;]', '', 'g'), ''),
    'Cmd_' || upper(left(replace(v_uid::text, '-', ''), 6))
  );
  insert into public.paid_accounts (user_id, email, username, role, balance_cents)
  values (v_uid, v_email, left(v_clean, 32), 'player', 0)
  on conflict (user_id) do update
    set email = coalesce(public.paid_accounts.email, excluded.email),
        username = case
          when nullif(regexp_replace(coalesce(p_username, ''), '[<>"''`&/\\;]', '', 'g'), '') is not null
               and char_length(regexp_replace(coalesce(p_username, ''), '[<>"''`&/\\;]', '', 'g')) >= 2
          then left(regexp_replace(coalesce(p_username, ''), '[<>"''`&/\\;]', '', 'g'), 32)
          else public.paid_accounts.username
        end,
        updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.paid_link_wallet(
  p_wallet_address text,
  p_provider text,
  p_username text default null
)
returns public.paid_accounts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_wallet text := lower(trim(p_wallet_address));
  v_clean_username text;
  v_row public.paid_accounts;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if v_wallet !~ '^0x[a-f0-9]{40}$' then
    raise exception 'INVALID_WALLET_ADDRESS';
  end if;
  if p_provider not in ('metamask', 'trust_wallet', 'walletconnect') then
    raise exception 'INVALID_WALLET_PROVIDER';
  end if;

  v_clean_username := nullif(trim(regexp_replace(coalesce(p_username, ''), '[<>"''`&/\\;]', '', 'g')), '');

  update public.paid_accounts
  set wallet_address = v_wallet,
      wallet_provider = p_provider,
      username = case
        when v_clean_username is not null and char_length(v_clean_username) >= 2
        then left(v_clean_username, 32)
        else username
      end,
      updated_at = now()
  where user_id = v_uid
  returning * into v_row;

  if not found then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;
  return v_row;
end;
$$;

create or replace function public.paid_apply_ledger_entry(
  p_user_id uuid,
  p_entry_type text,
  p_amount_cents bigint,
  p_reference_type text,
  p_reference_id text,
  p_idempotency_key text
)
returns public.paid_wallet_ledger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.paid_wallet_ledger;
  v_acct public.paid_accounts;
  v_next_balance bigint;
  v_row public.paid_wallet_ledger;
begin
  if p_amount_cents = 0 then
    raise exception 'INVALID_LEDGER_AMOUNT';
  end if;
  select * into v_existing from public.paid_wallet_ledger where idempotency_key = p_idempotency_key;
  if found then
    return v_existing;
  end if;

  select * into v_acct from public.paid_accounts where user_id = p_user_id for update;
  if not found then
    raise exception 'ACCOUNT_NOT_FOUND';
  end if;
  if v_acct.is_frozen and p_amount_cents < 0 then
    raise exception 'ACCOUNT_FROZEN';
  end if;

  v_next_balance := v_acct.balance_cents + p_amount_cents;
  if v_next_balance < 0 then
    raise exception 'INSUFFICIENT_BALANCE';
  end if;

  update public.paid_accounts
  set balance_cents = v_next_balance,
      updated_at = now()
  where user_id = p_user_id;

  insert into public.paid_wallet_ledger (
    user_id, entry_type, amount_cents, balance_after_cents, reference_type, reference_id, idempotency_key
  ) values (
    p_user_id, p_entry_type, p_amount_cents, v_next_balance, p_reference_type, p_reference_id, p_idempotency_key
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- Server-only: Credit USD after verifying native POL transfer on Polygon Mainnet (137) using DB POL/USD price
create or replace function public.paid_credit_verified_deposit(
  p_user_id uuid,
  p_wallet_address text,
  p_treasury_address text,
  p_chain_id int,
  p_chain_tx_hash text,
  p_pol_wei text,
  p_pol_price_usd numeric,
  p_amount_cents bigint,
  p_block_number bigint,
  p_confirmations int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text := lower(trim(p_chain_tx_hash));
  v_wallet text := lower(trim(p_wallet_address));
  v_treasury text := lower(trim(p_treasury_address));
  v_db_treasury text;
  v_ledger public.paid_wallet_ledger;
begin
  if p_chain_id <> 137 then
    raise exception 'POLYGON_MAINNET_ONLY';
  end if;
  select lower(trim(wallet_address)) into v_db_treasury
  from public.paid_treasury_config
  where id = 'polygon_main' and is_active = true;
  if v_db_treasury is null then
    raise exception 'TREASURY_WALLET_NOT_CONFIGURED';
  end if;
  if v_treasury <> v_db_treasury then
    raise exception 'INVALID_TREASURY_ADDRESS';
  end if;
  if p_amount_cents < 100 then
    raise exception 'DEPOSIT_BELOW_MINIMUM';
  end if;
  if exists (select 1 from public.paid_deposits where chain_tx_hash = v_hash) then
    select * into v_ledger from public.paid_wallet_ledger where idempotency_key = 'deposit:' || v_hash;
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'balanceCents', coalesce(v_ledger.balance_after_cents, 0),
      'txHash', v_hash
    );
  end if;

  insert into public.paid_deposits (
    user_id, wallet_address, treasury_address, chain_id, chain_tx_hash,
    pol_wei, pol_price_usd, amount_cents, block_number, confirmations
  ) values (
    p_user_id, v_wallet, v_treasury, p_chain_id, v_hash,
    p_pol_wei, p_pol_price_usd, p_amount_cents, p_block_number, p_confirmations
  );

  v_ledger := public.paid_apply_ledger_entry(
    p_user_id,
    'deposit_credit',
    p_amount_cents,
    'polygon_pol_deposit',
    v_hash,
    'deposit:' || v_hash
  );

  update public.paid_accounts
  set total_deposited_cents = total_deposited_cents + p_amount_cents,
      updated_at = now()
  where user_id = p_user_id;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'balanceCents', v_ledger.balance_after_cents,
    'creditedCents', p_amount_cents,
    'txHash', v_hash
  );
end;
$$;

revoke all on function public.paid_credit_verified_deposit(uuid, text, text, int, text, text, numeric, bigint, bigint, int) from public, anon, authenticated;
grant execute on function public.paid_credit_verified_deposit(uuid, text, text, int, text, text, numeric, bigint, bigint, int) to service_role;

-- Withdrawals: Minimum $5 (500 cents) and Maximum $2,000 (200,000 cents)
create or replace function public.paid_request_withdrawal(
  p_destination_wallet text,
  p_amount_cents bigint,
  p_chain_id int,
  p_idempotency_key text,
  p_review_threshold_cents bigint default 150000,
  p_review_delay_hours int default 6,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_user_id);
  v_wallet text := lower(trim(p_destination_wallet));
  v_existing public.paid_withdrawals;
  v_daily_used bigint;
  v_review boolean;
  v_wd_id uuid := gen_random_uuid();
  v_ledger public.paid_wallet_ledger;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;
  if v_wallet !~ '^0x[a-f0-9]{40}$' then
    raise exception 'INVALID_WALLET_ADDRESS';
  end if;
  if p_amount_cents < 500 or p_amount_cents > 200000 then
    raise exception 'INVALID_WITHDRAWAL_RANGE';
  end if;

  select * into v_existing from public.paid_withdrawals
  where user_id = v_uid and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object(
      'idempotent', true,
      'withdrawalId', v_existing.id,
      'status', v_existing.status,
      'reviewRequired', v_existing.review_required,
      'availableAfter', v_existing.available_after
    );
  end if;

  select coalesce(sum(amount_cents), 0) into v_daily_used
  from public.paid_withdrawals
  where user_id = v_uid and status <> 'rejected' and created_at >= now() - interval '24 hours';

  if v_daily_used + p_amount_cents > 200000 then
    raise exception 'DAILY_WITHDRAWAL_LIMIT_EXCEEDED';
  end if;

  v_review := (p_amount_cents >= p_review_threshold_cents) or ((v_daily_used + p_amount_cents) >= 160000);

  v_ledger := public.paid_apply_ledger_entry(
    v_uid,
    'withdrawal_hold_debit',
    -p_amount_cents,
    'withdrawal',
    v_wd_id::text,
    'withdrawal:' || v_uid::text || ':' || p_idempotency_key
  );

  insert into public.paid_withdrawals (
    id, user_id, destination_wallet, amount_cents, chain_id, idempotency_key,
    status, review_required, available_after
  ) values (
    v_wd_id, v_uid, v_wallet, p_amount_cents, p_chain_id, p_idempotency_key,
    case when v_review then 'pending_manual_review' else 'queued' end,
    v_review,
    case when v_review then now() + make_interval(hours => p_review_delay_hours) else now() end
  );

  return jsonb_build_object(
    'idempotent', false,
    'withdrawalId', v_wd_id,
    'status', case when v_review then 'pending_manual_review' else 'queued' end,
    'reviewRequired', v_review,
    'availableAfter', case when v_review then now() + make_interval(hours => p_review_delay_hours) else now() end,
    'balanceCents', v_ledger.balance_after_cents
  );
end;
$$;

-- System Market Purchase -> Saved Directly into Player Vault (paid_items)
create or replace function public.paid_buy_system_item(
  p_catalog_id text,
  p_idempotency_key text,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_user_id);
  v_cat public.paid_system_catalog;
  v_ledger public.paid_wallet_ledger;
  v_item_id uuid := gen_random_uuid();
  v_serial text;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_cat from public.paid_system_catalog where id = p_catalog_id and is_active = true;
  if not found then
    raise exception 'SYSTEM_CATALOG_ITEM_NOT_FOUND';
  end if;

  v_ledger := public.paid_apply_ledger_entry(
    v_uid,
    'system_market_buy_debit',
    -v_cat.price_cents,
    'system_catalog',
    v_cat.id,
    'sys_buy:' || v_cat.id || ':' || v_uid::text || ':' || p_idempotency_key
  );

  v_serial := 'SYS-' || upper(substr(replace(v_item_id::text, '-', ''), 1, 12));

  insert into public.paid_items (
    id, serial_code, item_type, title, rarity, owner_id, status, metadata
  ) values (
    v_item_id, v_serial, v_cat.item_type, v_cat.title, v_cat.rarity, v_uid, 'inventory', v_cat.metadata
  );

  return jsonb_build_object(
    'ok', true,
    'itemId', v_item_id,
    'serialCode', v_serial,
    'itemType', v_cat.item_type,
    'title', v_cat.title,
    'balanceCents', v_ledger.balance_after_cents
  );
end;
$$;

-- Tournament First-Time Entry or Replay (Free for Winner, Paid DB Re-entry Fee for Loser)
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

    insert into public.paid_tournament_entries (tournament_id, user_id, fee_paid_cents, status, outcome, free_reentry)
    values (p_tournament_id, v_uid, v_t.entry_fee_cents, 'active', 'pending', false);

    update public.paid_tournaments
    set prize_pool_cents = prize_pool_cents + v_t.entry_fee_cents
    where id = p_tournament_id;

    return jsonb_build_object(
      'ok', true,
      'idempotent', false,
      'chargedCents', v_t.entry_fee_cents,
      'freeReentry', false,
      'balanceCents', v_ledger.balance_after_cents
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
      'balanceCents', coalesce(v_bal, 0)
    );
  end if;

  if now() < v_t.starts_at or now() >= v_t.ends_at then
    raise exception 'TOURNAMENT_PLAY_WINDOW_CLOSED';
  end if;

  if v_entry.free_reentry then
    -- Winner replays free without charging wallet again
    update public.paid_tournament_entries
    set outcome = 'pending',
        matches_played = matches_played + 1
    where id = v_entry.id;

    select balance_cents into v_bal from public.paid_accounts where user_id = v_uid;
    return jsonb_build_object(
      'ok', true,
      'idempotent', false,
      'chargedCents', 0,
      'freeReentry', true,
      'balanceCents', coalesce(v_bal, 0)
    );
  end if;

  -- Loser must pay DB-determined reentry_fee_cents to play again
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
      matches_played = matches_played + 1
  where id = v_entry.id;

  update public.paid_tournaments
  set prize_pool_cents = prize_pool_cents + v_t.reentry_fee_cents
  where id = p_tournament_id;

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'chargedCents', v_t.reentry_fee_cents,
    'freeReentry', false,
    'balanceCents', v_ledger.balance_after_cents
  );
end;
$$;

-- Legacy alias kept compatible with existing callers
create or replace function public.paid_enter_tournament(
  p_tournament_id uuid,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return public.paid_enter_or_replay_tournament(p_tournament_id, null, p_user_id);
end;
$$;

-- Save Surviving Match Assets to Vault for BOTH Winners & Losers + Set Winner Free Reentry
create or replace function public.paid_record_match_outcome(
  p_tournament_id uuid,
  p_outcome text,
  p_units jsonb default '[]'::jsonb,
  p_missiles jsonb default '[]'::jsonb,
  p_coins_amount bigint default 0,
  p_score bigint default 0,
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
  v_u jsonb;
  v_m jsonb;
  v_qty int;
  v_i int;
  v_kind text;
  v_item_id uuid;
  v_serial text;
  v_saved_count int := 0;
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

  select * into v_t from public.paid_tournaments where id = p_tournament_id;
  if not found then
    raise exception 'TOURNAMENT_NOT_FOUND';
  end if;

  select * into v_entry
  from public.paid_tournament_entries
  where tournament_id = p_tournament_id and user_id = v_uid and status = 'active'
  for update;
  if not found then
    raise exception 'NOT_REGISTERED_IN_TOURNAMENT';
  end if;

  -- Save remaining troops & tanks into Vault
  for v_u in select * from jsonb_array_elements(coalesce(p_units, '[]'::jsonb))
  loop
    v_kind := v_u->>'unitKind';
    v_qty := greatest(0, least(100, coalesce((v_u->>'count')::int, 1)));
    if v_kind in ('tank', 'rifle_scout', 'rifle_square', 'rifle_diamond', 'rifle_elite', 'flag_bearer', 'bomber') then
      for v_i in 1..v_qty loop
        v_item_id := gen_random_uuid();
        v_serial := 'RET-' || upper(substr(replace(v_item_id::text, '-', ''), 1, 12));
        insert into public.paid_items (id, serial_code, item_type, title, rarity, owner_id, status, metadata)
        values (
          v_item_id,
          v_serial,
          case when v_kind = 'tank' then 'tank' else 'troops' end,
          coalesce(nullif(v_u->>'title', ''), v_kind),
          case when v_kind = 'tank' then 'epic' else 'rare' end,
          v_uid,
          'inventory',
          jsonb_build_object('unitKind', v_kind, 'sourceTournamentId', p_tournament_id)
        );
        v_saved_count := v_saved_count + 1;
      end loop;
    end if;
  end loop;

  -- Save remaining placed missiles into Vault
  for v_m in select * from jsonb_array_elements(coalesce(p_missiles, '[]'::jsonb))
  loop
    v_kind := v_m->>'missileKind';
    v_qty := greatest(0, least(50, coalesce((v_m->>'count')::int, 1)));
    if v_kind in ('missile_1', 'missile_2', 'missile_3') then
      for v_i in 1..v_qty loop
        v_item_id := gen_random_uuid();
        v_serial := 'MSL-' || upper(substr(replace(v_item_id::text, '-', ''), 1, 12));
        insert into public.paid_items (id, serial_code, item_type, title, rarity, owner_id, status, metadata)
        values (
          v_item_id,
          v_serial,
          'missile',
          coalesce(nullif(v_m->>'title', ''), v_kind),
          case when v_kind = 'missile_3' then 'legendary' when v_kind = 'missile_2' then 'epic' else 'rare' end,
          v_uid,
          'inventory',
          jsonb_build_object('missileKind', v_kind, 'sourceTournamentId', p_tournament_id)
        );
        v_saved_count := v_saved_count + 1;
      end loop;
    end if;
  end loop;

  -- Save remaining game coins into Vault as a Coin Token item
  if coalesce(p_coins_amount, 0) > 0 then
    v_item_id := gen_random_uuid();
    v_serial := 'TOK-' || upper(substr(replace(v_item_id::text, '-', ''), 1, 12));
    insert into public.paid_items (id, serial_code, item_type, title, rarity, owner_id, status, metadata)
    values (
      v_item_id,
      v_serial,
      'token',
      'کوین ذخیره‌شده (' || p_coins_amount::text || '$)',
      case when p_coins_amount >= 100000 then 'legendary' when p_coins_amount >= 25000 then 'epic' else 'rare' end,
      v_uid,
      'inventory',
      jsonb_build_object('coinsAmount', p_coins_amount, 'sourceTournamentId', p_tournament_id)
    );
    v_saved_count := v_saved_count + 1;
  end if;

  update public.paid_tournament_entries
  set outcome = p_outcome,
      free_reentry = (p_outcome = 'won'),
      last_finished_at = now()
  where id = v_entry.id;

  insert into public.paid_tournament_results (tournament_id, user_id, score, verified_at)
  values (p_tournament_id, v_uid, greatest(0, p_score), now())
  on conflict (tournament_id, user_id) do update
    set score = greatest(public.paid_tournament_results.score, excluded.score),
        verified_at = now();

  delete from public.paid_tournament_saves
  where tournament_id = p_tournament_id and user_id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'outcome', p_outcome,
    'savedItemsCount', v_saved_count,
    'freeReentry', (p_outcome = 'won'),
    'reentryFeeCents', v_t.reentry_fee_cents
  );
end;
$$;

create or replace function public.paid_save_tournament_match(
  p_tournament_id uuid,
  p_match_state jsonb,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_user_id);
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;
  if not exists (
    select 1 from public.paid_tournament_entries
    where tournament_id = p_tournament_id and user_id = v_uid and status = 'active'
  ) then
    raise exception 'NOT_REGISTERED_IN_TOURNAMENT';
  end if;

  insert into public.paid_tournament_saves (tournament_id, user_id, match_state, updated_at)
  values (p_tournament_id, v_uid, p_match_state, now())
  on conflict (tournament_id, user_id) do update
    set match_state = excluded.match_state,
        updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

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
  if v_item.status <> 'inventory' then
    raise exception 'ITEM_NOT_LISTABLE';
  end if;

  update public.paid_items set status = 'listed' where id = p_item_id;
  insert into public.paid_market_listings (id, item_id, seller_id, price_cents, status)
  values (v_listing_id, p_item_id, v_uid, p_price_cents, 'open');

  return jsonb_build_object('ok', true, 'listingId', v_listing_id, 'itemId', p_item_id, 'priceCents', p_price_cents);
end;
$$;

create or replace function public.paid_cancel_market_listing(
  p_listing_id uuid,
  p_seller_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_seller_id);
  v_listing public.paid_market_listings;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_listing from public.paid_market_listings where id = p_listing_id for update;
  if not found or v_listing.status <> 'open' then
    raise exception 'LISTING_NOT_OPEN';
  end if;
  if v_listing.seller_id <> v_uid then
    raise exception 'ITEM_OWNERSHIP_INVALID';
  end if;

  update public.paid_market_listings set status = 'cancelled' where id = p_listing_id;
  update public.paid_items set status = 'inventory' where id = v_listing.item_id and owner_id = v_uid;

  return jsonb_build_object('ok', true, 'listingId', p_listing_id, 'itemId', v_listing.item_id);
end;
$$;

create or replace function public.paid_buy_market_listing(
  p_listing_id uuid,
  p_idempotency_key text,
  p_buyer_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_buyer_id);
  v_listing public.paid_market_listings;
  v_item public.paid_items;
  v_seller public.paid_accounts;
  v_buyer public.paid_accounts;
  v_buyer_ledger public.paid_wallet_ledger;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_listing from public.paid_market_listings where id = p_listing_id for update;
  if not found or v_listing.status <> 'open' then
    raise exception 'LISTING_NOT_OPEN';
  end if;
  if v_listing.seller_id = v_uid then
    raise exception 'CANNOT_BUY_OWN_LISTING';
  end if;

  select * into v_seller from public.paid_accounts where user_id = v_listing.seller_id;
  select * into v_buyer from public.paid_accounts where user_id = v_uid;
  if not found or v_seller.role <> 'player' or v_buyer.role <> 'player' then
    raise exception 'P2P_PLAYERS_ONLY';
  end if;

  select * into v_item from public.paid_items where id = v_listing.item_id for update;
  if not found or v_item.owner_id <> v_listing.seller_id or v_item.status <> 'listed' then
    raise exception 'ITEM_OWNERSHIP_INVALID';
  end if;

  v_buyer_ledger := public.paid_apply_ledger_entry(
    v_uid,
    'market_buy_debit',
    -v_listing.price_cents,
    'market_listing',
    v_listing.id::text,
    'mkt_buy:' || v_listing.id::text || ':' || p_idempotency_key
  );

  perform public.paid_apply_ledger_entry(
    v_listing.seller_id,
    'market_sell_credit',
    v_listing.price_cents,
    'market_listing',
    v_listing.id::text,
    'mkt_sell:' || v_listing.id::text || ':' || p_idempotency_key
  );

  update public.paid_items set owner_id = v_uid, status = 'inventory' where id = v_item.id;
  update public.paid_market_listings set status = 'sold', buyer_id = v_uid, sold_at = now() where id = v_listing.id;

  return jsonb_build_object(
    'ok', true,
    'listingId', v_listing.id,
    'itemId', v_item.id,
    'buyerBalanceCents', v_buyer_ledger.balance_after_cents
  );
end;
$$;

-- Consume & Deploy a Vault item strictly inside a Competitive Tournament Match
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
  if not found or v_item.owner_id <> v_uid or v_item.status <> 'inventory' then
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

create or replace function public.paid_process_tournament_lifecycle()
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
        if v_rank = 0 then
          raise exception 'NO_VERIFIED_RESULTS_AT_SETTLEMENT';
        end if;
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

revoke all on function public.paid_process_tournament_lifecycle() from public, anon, authenticated;
grant execute on function public.paid_process_tournament_lifecycle() to service_role;

create or replace function public.paid_reconcile_treasury(p_actual_treasury_cents bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_bal bigint;
  v_pools bigint;
  v_liabilities bigint;
  v_delta bigint;
  v_alert boolean;
begin
  select coalesce(sum(balance_cents), 0) into v_user_bal from public.paid_accounts;
  select coalesce(sum(prize_pool_cents), 0) into v_pools
  from public.paid_tournaments
  where status in ('registration_open', 'registration_closed', 'active', 'settling', 'cancelled_refunding', 'needs_review');
  v_liabilities := v_user_bal + v_pools;
  v_delta := p_actual_treasury_cents - v_liabilities;
  v_alert := v_liabilities > p_actual_treasury_cents;
  if v_alert then
    insert into public.paid_audit_alerts (event_type, details)
    values ('TREASURY_RECONCILIATION_DEFICIT', jsonb_build_object(
      'userBalancesCents', v_user_bal,
      'reservedPoolsCents', v_pools,
      'totalLiabilitiesCents', v_liabilities,
      'actualTreasuryCents', p_actual_treasury_cents
    ));
  end if;
  return jsonb_build_object(
    'userBalancesCents', v_user_bal,
    'reservedPoolsCents', v_pools,
    'totalLiabilitiesCents', v_liabilities,
    'actualTreasuryCents', p_actual_treasury_cents,
    'deltaCents', v_delta,
    'alertTriggered', v_alert
  );
end;
$$;

revoke all on function public.paid_reconcile_treasury(bigint) from public, anon, authenticated;
grant execute on function public.paid_reconcile_treasury(bigint) to service_role;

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

-- ============================================================================
-- Migration 004: DB-Driven Treasury Wallet, Fixed 11-Slot System Market Sync,
-- Burn-to-Demo -> Demo Vault, Demo Match Saves, Donations (>= 10 POL) &
-- Withdrawal History
-- ============================================================================

alter table public.paid_treasury_config enable row level security;

drop policy if exists "public_read_treasury_config" on public.paid_treasury_config;
create policy "public_read_treasury_config" on public.paid_treasury_config
  for select using (is_active = true);

create index if not exists idx_paid_withdrawals_user_created
  on public.paid_withdrawals (user_id, created_at desc);

-- 1. Seed all 11 fixed Vault items into System Market (prices adjustable anytime in DB)
insert into public.paid_system_catalog (
  id, slot_id, item_type, title, rarity, price_cents, metadata, is_active, sort_order
) values
  ('sys_missile_1', 'missile_1', 'missile', 'Tactical Missile I', 'rare', 1500, '{"missileKind":"missile_1","quantity":1}'::jsonb, true, 1),
  ('sys_missile_2', 'missile_2', 'missile', 'Ballistic Missile II', 'epic', 3500, '{"missileKind":"missile_2","quantity":1}'::jsonb, true, 2),
  ('sys_missile_3', 'missile_3', 'missile', 'Strategic ICBM III', 'legendary', 7500, '{"missileKind":"missile_3","quantity":1}'::jsonb, true, 3),
  ('sys_tank', 'tank', 'tank', 'Heavy Tank', 'epic', 1200, '{"unitKind":"tank","quantity":1}'::jsonb, true, 4),
  ('sys_rifle_scout', 'rifle_scout', 'troops', 'Scout Rifleman', 'common', 200, '{"unitKind":"rifle_scout","quantity":1}'::jsonb, true, 5),
  ('sys_rifle_square', 'rifle_square', 'troops', 'Line Rifleman', 'common', 300, '{"unitKind":"rifle_square","quantity":1}'::jsonb, true, 6),
  ('sys_rifle_diamond', 'rifle_diamond', 'troops', 'Diamond Ranger', 'rare', 450, '{"unitKind":"rifle_diamond","quantity":1}'::jsonb, true, 7),
  ('sys_rifle_elite', 'rifle_elite', 'troops', 'Vanguard Guard', 'epic', 650, '{"unitKind":"rifle_elite","quantity":1}'::jsonb, true, 8),
  ('sys_flag_bearer', 'flag_bearer', 'troops', 'Flag Bearer', 'rare', 800, '{"unitKind":"flag_bearer","quantity":1}'::jsonb, true, 9),
  ('sys_bomber', 'bomber', 'troops', 'Heavy Bomber', 'epic', 950, '{"unitKind":"bomber","quantity":1}'::jsonb, true, 10),
  ('sys_token', 'token', 'token', 'War Chest Coins ($50,000)', 'rare', 500, '{"coinsAmount":50000}'::jsonb, true, 11)
on conflict (id) do nothing;

-- 2. Demo Vault (مخزن دمو): receives items burned from Competitive Vault for use in Demo battles
create table if not exists public.paid_demo_vault_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.paid_accounts(user_id) on delete cascade,
  source_item_id uuid unique references public.paid_items(id) on delete set null,
  serial_code text not null,
  item_type text not null check (item_type in ('missile', 'tank', 'troops', 'token')),
  slot_id text not null check (slot_id in (
    'missile_1', 'missile_2', 'missile_3',
    'tank',
    'rifle_scout', 'rifle_square', 'rifle_diamond', 'rifle_elite', 'flag_bearer', 'bomber',
    'token'
  )),
  title text not null,
  rarity text not null default 'common',
  metadata jsonb not null default '{}'::jsonb,
  status text not null default 'ready' check (status in ('ready', 'used')),
  created_at timestamptz not null default now(),
  used_at timestamptz
);

create index if not exists idx_paid_demo_vault_user_status
  on public.paid_demo_vault_items (user_id, status, created_at desc);

alter table public.paid_demo_vault_items enable row level security;

drop policy if exists "read_own_demo_vault_items" on public.paid_demo_vault_items;
create policy "read_own_demo_vault_items" on public.paid_demo_vault_items
  for select using (auth.uid() = user_id);

-- Burn a Competitive Vault item -> marks paid_items.status = 'burned' & moves it into Demo Vault (ready)
create or replace function public.paid_burn_item_for_demo(
  p_item_id uuid,
  p_slot_id text default null,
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
  v_demo_id uuid := gen_random_uuid();
  v_slot text;
  v_raw text;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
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
    raise exception 'ITEM_NOT_BURNABLE';
  end if;

  v_raw := lower(
    coalesce(v_item.metadata->>'missileKind', '') || ' ' ||
    coalesce(v_item.metadata->>'unitKind', '') || ' ' ||
    coalesce(v_item.title, '') || ' ' ||
    coalesce(v_item.serial_code, '')
  );

  if p_slot_id in (
    'missile_1', 'missile_2', 'missile_3',
    'tank',
    'rifle_scout', 'rifle_square', 'rifle_diamond', 'rifle_elite', 'flag_bearer', 'bomber',
    'token'
  ) then
    v_slot := p_slot_id;
  elsif v_item.item_type = 'tank' then
    v_slot := 'tank';
  elsif v_item.item_type = 'token' then
    v_slot := 'token';
  elsif v_item.item_type = 'missile' then
    if v_raw like '%missile_3%' or v_raw like '%icbm%' or v_raw like '%iii%' then
      v_slot := 'missile_3';
    elsif v_raw like '%missile_2%' or v_raw like '%ballistic%' or v_raw like '%ii%' then
      v_slot := 'missile_2';
    else
      v_slot := 'missile_1';
    end if;
  else
    if v_raw like '%bomber%' then
      v_slot := 'bomber';
    elsif v_raw like '%flag%' then
      v_slot := 'flag_bearer';
    elsif v_raw like '%diamond%' or v_raw like '%ranger%' then
      v_slot := 'rifle_diamond';
    elsif v_raw like '%scout%' then
      v_slot := 'rifle_scout';
    elsif v_raw like '%elite%' or v_raw like '%guard%' then
      v_slot := 'rifle_elite';
    else
      v_slot := 'rifle_square';
    end if;
  end if;

  update public.paid_items set status = 'burned' where id = p_item_id;

  insert into public.paid_demo_vault_items (
    id, user_id, source_item_id, serial_code, item_type, slot_id, title, rarity, metadata, status
  ) values (
    v_demo_id, v_uid, v_item.id, 'DEMO-' || v_item.serial_code, v_item.item_type, v_slot, v_item.title, v_item.rarity, v_item.metadata, 'ready'
  );

  return jsonb_build_object(
    'ok', true,
    'demoItemId', v_demo_id,
    'itemId', v_item.id,
    'serialCode', 'DEMO-' || v_item.serial_code,
    'itemType', v_item.item_type,
    'slotId', v_slot,
    'title', v_item.title,
    'rarity', v_item.rarity,
    'metadata', v_item.metadata
  );
end;
$$;

revoke all on function public.paid_burn_item_for_demo(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.paid_burn_item_for_demo(uuid, text, uuid) to service_role;

-- Deploy/consume a burned item from Demo Vault strictly inside a Demo match
create or replace function public.paid_consume_demo_vault_item(
  p_demo_item_id uuid,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := coalesce(auth.uid(), p_user_id);
  v_demo public.paid_demo_vault_items;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if auth.uid() is not null and v_uid <> auth.uid() then
    raise exception 'FORBIDDEN';
  end if;

  select * into v_demo from public.paid_demo_vault_items where id = p_demo_item_id for update;
  if not found or v_demo.user_id <> v_uid or v_demo.status <> 'ready' then
    raise exception 'DEMO_VAULT_ITEM_NOT_AVAILABLE';
  end if;

  update public.paid_demo_vault_items
  set status = 'used',
      used_at = now()
  where id = p_demo_item_id;

  return jsonb_build_object(
    'ok', true,
    'demoItemId', v_demo.id,
    'itemType', v_demo.item_type,
    'slotId', v_demo.slot_id,
    'title', v_demo.title,
    'metadata', v_demo.metadata
  );
end;
$$;

revoke all on function public.paid_consume_demo_vault_item(uuid, uuid) from public, anon, authenticated;
grant execute on function public.paid_consume_demo_vault_item(uuid, uuid) to service_role;

-- 3. Saved Demo Matches (cloud backup when signed in, paired with local offline Demo storage)
create table if not exists public.paid_demo_saves (
  user_id uuid primary key references public.paid_accounts(user_id) on delete cascade,
  match_state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.paid_demo_saves enable row level security;

drop policy if exists "manage_own_demo_saves" on public.paid_demo_saves;
create policy "manage_own_demo_saves" on public.paid_demo_saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. Verified Polygon Mainnet Donations (>= 10 POL to DB-configured Treasury Wallet)
create table if not exists public.paid_donations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.paid_accounts(user_id) on delete set null,
  wallet_address text not null check (wallet_address ~ '^0x[a-f0-9]{40}$'),
  treasury_address text not null check (treasury_address ~ '^0x[a-f0-9]{40}$'),
  chain_id int not null check (chain_id = 137),
  chain_tx_hash text not null unique check (chain_tx_hash ~ '^0x[a-f0-9]{64}$'),
  pol_wei text not null,
  pol_amount numeric(24, 6) not null check (pol_amount >= 10),
  pol_price_usd numeric(18, 6),
  amount_cents bigint not null default 0 check (amount_cents >= 0),
  block_number bigint not null check (block_number > 0),
  confirmations int not null check (confirmations >= 1),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_paid_donations_created
  on public.paid_donations (created_at desc);

alter table public.paid_donations enable row level security;

drop policy if exists "public_read_donations" on public.paid_donations;
create policy "public_read_donations" on public.paid_donations
  for select using (true);

create or replace function public.paid_record_verified_donation(
  p_wallet_address text,
  p_treasury_address text,
  p_chain_id int,
  p_chain_tx_hash text,
  p_pol_wei text,
  p_pol_amount numeric,
  p_pol_price_usd numeric default null,
  p_amount_cents bigint default 0,
  p_block_number bigint default 1,
  p_confirmations int default 1,
  p_note text default null,
  p_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text := lower(trim(p_chain_tx_hash));
  v_wallet text := lower(trim(p_wallet_address));
  v_treasury text := lower(trim(p_treasury_address));
  v_db_treasury text;
  v_existing public.paid_donations;
  v_id uuid := gen_random_uuid();
  v_clean_note text := nullif(left(trim(regexp_replace(coalesce(p_note, ''), '[<>"''`&/\\;]', '', 'g')), 160), '');
begin
  if p_chain_id <> 137 then
    raise exception 'POLYGON_MAINNET_ONLY';
  end if;
  select lower(trim(wallet_address)) into v_db_treasury
  from public.paid_treasury_config
  where id = 'polygon_main' and is_active = true;
  if v_db_treasury is null then
    raise exception 'TREASURY_WALLET_NOT_CONFIGURED';
  end if;
  if v_treasury <> v_db_treasury then
    raise exception 'INVALID_TREASURY_ADDRESS';
  end if;
  if p_pol_amount < 10 or (p_pol_wei::numeric < 10000000000000000000::numeric) then
    raise exception 'DONATION_BELOW_MINIMUM_10_POL';
  end if;

  select * into v_existing from public.paid_donations where chain_tx_hash = v_hash;
  if found then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'donationId', v_existing.id,
      'txHash', v_existing.chain_tx_hash,
      'polAmount', v_existing.pol_amount
    );
  end if;

  insert into public.paid_donations (
    id, user_id, wallet_address, treasury_address, chain_id, chain_tx_hash,
    pol_wei, pol_amount, pol_price_usd, amount_cents, block_number, confirmations, note
  ) values (
    v_id, p_user_id, v_wallet, v_treasury, p_chain_id, v_hash,
    p_pol_wei, p_pol_amount, p_pol_price_usd, greatest(0, coalesce(p_amount_cents, 0)), p_block_number, p_confirmations, v_clean_note
  );

  return jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'donationId', v_id,
    'txHash', v_hash,
    'polAmount', p_pol_amount
  );
end;
$$;

revoke all on function public.paid_record_verified_donation(text, text, int, text, text, numeric, numeric, bigint, bigint, int, text, uuid) from public, anon, authenticated;
grant execute on function public.paid_record_verified_donation(text, text, int, text, text, numeric, numeric, bigint, bigint, int, text, uuid) to service_role;
