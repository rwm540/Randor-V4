import crypto from 'node:crypto';

let devEphemeralSessionSecret: string | null = null;
function getDevEphemeralSessionSecret(): string {
  if (!devEphemeralSessionSecret) {
    devEphemeralSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return devEphemeralSessionSecret;
}

export const DEFAULT_SUPABASE_URL = 'https://bbgjqcakprhurjagouar.supabase.co';
export const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_HfvollBPrJ93K9WCXTjRCw_39btRn5N';

export interface ServerSecurityConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  sessionHmacSecret: string;
  allowedOrigins: string[];
  cronSecret: string;
  adminUserIds: Set<string>;
  paidModeEnabled: boolean;
  prizeReviewThresholdCents: number;
  polygonChainId: 137;
  polygonRpcUrl: string;
  polygonTreasuryAddress: string;
  polygonPayoutSignerPrivateKey: string;
  depositMinCents: number;
  withdrawalMinCents: number;
  withdrawalDailyLimitCents: number;
  withdrawalReviewThresholdCents: number;
  withdrawalReviewDelayHours: number;
}

function parseCentsEnv(raw: string | undefined, fallbackUsd: number, minUsd: number, maxUsd: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < minUsd || num > maxUsd) {
    return Math.round(fallbackUsd * 100);
  }
  return Math.round(num * 100);
}

function parseIntCentsEnv(raw: string | undefined, fallbackCents: number, minCents: number, maxCents: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < minCents || num > maxCents) {
    return fallbackCents;
  }
  return Math.trunc(num);
}

export function loadServerSecurityConfig(env: NodeJS.ProcessEnv = process.env): ServerSecurityConfig {
  const polygonChainId: 137 = 137;
  const polygonRpcUrl = (env.POLYGON_RPC_URL || 'https://polygon-rpc.com').trim();

  const allowedOrigins = (env.ALLOWED_ORIGINS || env.APP_URL || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const adminUserIds = new Set(
    (env.ADMIN_USER_IDS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const rawTreasury = (env.POLYGON_TREASURY_ADDRESS || '').trim().toLowerCase();
  const polygonTreasuryAddress = /^0x[a-f0-9]{40}$/.test(rawTreasury) ? rawTreasury : '';

  const isProd = (env.NODE_ENV || '').trim() === 'production';
  const supabaseServiceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const rawSessionHmacSecret = (env.SESSION_HMAC_SECRET || '').trim();
  const cronSecret = (env.CRON_SECRET || '').trim();
  const paidModeEnabled = (env.PAID_MODE_ENABLED || 'true').trim().toLowerCase() !== 'false';
  const prizeReviewThresholdCents = parseIntCentsEnv(
    env.PRIZE_REVIEW_THRESHOLD_CENTS,
    50_000,
    100,
    100_000_000
  );

  if (isProd) {
    if (rawSessionHmacSecret.length < 32) {
      throw new Error('SESSION_HMAC_SECRET must be at least 32 characters in production.');
    }
    if (!supabaseServiceRoleKey) {
      throw new Error('SUPABASE_SERVICE_ROLE_KEY is required in production.');
    }
    if (cronSecret.length < 24) {
      throw new Error('CRON_SECRET must be at least 24 characters in production.');
    }
  }

  return {
    supabaseUrl: (env.SUPABASE_URL || env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim(),
    supabaseAnonKey: (env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY).trim(),
    supabaseServiceRoleKey,
    sessionHmacSecret: isProd ? rawSessionHmacSecret : rawSessionHmacSecret || getDevEphemeralSessionSecret(),
    allowedOrigins,
    cronSecret,
    adminUserIds,
    paidModeEnabled,
    prizeReviewThresholdCents,
    polygonChainId,
    polygonRpcUrl,
    polygonTreasuryAddress,
    polygonPayoutSignerPrivateKey: (env.POLYGON_PAYOUT_SIGNER_PRIVATE_KEY || '').trim(),
    depositMinCents: parseCentsEnv(env.DEPOSIT_MIN_USD, 1, 1, 1000),
    withdrawalMinCents: parseCentsEnv(env.WITHDRAWAL_MIN_USD, 5, 5, 100),
    withdrawalDailyLimitCents: parseCentsEnv(env.WITHDRAWAL_DAILY_LIMIT_USD, 2000, 100, 2000),
    withdrawalReviewThresholdCents: parseCentsEnv(env.WITHDRAWAL_REVIEW_THRESHOLD_USD, 1500, 100, 2000),
    withdrawalReviewDelayHours: Math.max(1, Math.min(48, Math.trunc(Number(env.WITHDRAWAL_REVIEW_DELAY_HOURS || '6')) || 6)),
  };
}

export function getSafePublicChainSummary(
  cfg: ServerSecurityConfig,
  dbTreasuryAddress?: string | null
): {
  chainId: 137;
  networkName: string;
  nativeCurrency: 'POL';
  isTestnet: false;
  treasuryAddress: string;
  treasuryConfigured: boolean;
  payoutSignerConfigured: boolean;
  supabaseConfigured: boolean;
  supabaseServiceRoleConfigured: boolean;
  depositMinUsd: number;
  withdrawalMinUsd: number;
  withdrawalDailyLimitUsd: number;
} {
  const candidate = (dbTreasuryAddress || cfg.polygonTreasuryAddress || '').trim().toLowerCase();
  const treasuryConfigured = /^0x[a-f0-9]{40}$/.test(candidate);
  return {
    chainId: 137,
    networkName: 'Polygon Mainnet',
    nativeCurrency: 'POL',
    isTestnet: false,
    treasuryAddress: treasuryConfigured ? candidate : '',
    treasuryConfigured,
    payoutSignerConfigured: /^0x[a-fA-F0-9]{64}$/.test(cfg.polygonPayoutSignerPrivateKey),
    supabaseConfigured: Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey),
    supabaseServiceRoleConfigured: Boolean(cfg.supabaseUrl && cfg.supabaseServiceRoleKey),
    depositMinUsd: cfg.depositMinCents / 100,
    withdrawalMinUsd: cfg.withdrawalMinCents / 100,
    withdrawalDailyLimitUsd: cfg.withdrawalDailyLimitCents / 100,
  };
}
