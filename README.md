# Randor 2D RTS

## Free-tier deployment

Run Randor on **Vercel Hobby** (static SPA + single Node serverless function `/api/[...path]`) and **Supabase Free** + **GitHub Actions** (cron & backups).

### 1. One-time Supabase setup
1. Open **Supabase Dashboard -> Database -> Extensions** and enable `pg_cron`.
2. Run the full schema in `supabase/schema.sql` (or apply `supabase/migrations/001_lock_down_paid_functions.sql`, `002_harden_finish_match.sql`, and `003_serverless_rate_limits_and_cron.sql` in order) in the SQL Editor.
3. This configures row-level security, `service_role`-only money RPCs, serverless rate-limiting (`paid_rate_limits`), and the 5-minute `pg_cron` job for `paid_process_tournament_lifecycle()` and `paid_rate_limits` cleanup.

### 2. Vercel Hobby environment variables
Configure these in **Vercel Project -> Settings -> Environment Variables**:
- `NODE_ENV=production`
- `APP_URL` & `ALLOWED_ORIGINS` (your production `https://...` URL)
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_POLYGON_CHAIN_ID=137`, `VITE_POLYGON_TREASURY_ADDRESS`, `VITE_WALLETCONNECT_PROJECT_ID`
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `SESSION_HMAC_SECRET` (32+ random chars)
- `CRON_SECRET` (24+ random chars)
- `ADMIN_USER_IDS`
- `POLYGON_CHAIN_ID=137`, `POLYGON_RPC_URL`, `POLYGON_TREASURY_ADDRESS`, `POLYGON_PAYOUT_SIGNER_PRIVATE_KEY`
- `PAID_MODE_ENABLED=true` (set to `false` for emergency kill switch; blocks new deposits, withdrawals, tournament entries, and market trades while keeping free demo & read-only routes online)
- `PRIZE_REVIEW_THRESHOLD_CENTS=50000`
- `WITHDRAWAL_DAILY_LIMIT_USD`, `WITHDRAWAL_MIN_USD`, `WITHDRAWAL_REVIEW_THRESHOLD_USD`, `WITHDRAWAL_REVIEW_DELAY_HOURS`, `DEPOSIT_MIN_USD`

### 3. GitHub Actions secrets
Configure these in **GitHub Repository -> Settings -> Secrets and variables -> Actions**:
- `APP_URL` — your Vercel deployment base URL (without trailing slash)
- `CRON_SECRET` — matching the Vercel `CRON_SECRET` env var (used by `.github/workflows/reconcile.yml`)
- `SUPABASE_DB_URL` — Supabase direct/pooler PostgreSQL connection string for weekly `pg_dump` in `.github/workflows/backup.yml`
