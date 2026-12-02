import crypto from 'node:crypto';
import express, { NextFunction, Request, Response } from 'express';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { recoverMessageAddress } from 'viem';
import {
  getSafePublicChainSummary,
  ServerSecurityConfig,
} from './config';
import { PaidItemType } from './paidEngine';
import {
  fetchDbPolPriceUsd,
  fetchDbPolygonTreasuryAddress,
  fetchPolygonTreasuryUsdCents,
  verifyPolDepositOnPolygon,
  verifyPolDonationOnPolygon,
} from './polygon';
import { DbRateLimiter, SlidingWindowRateLimiter } from './rateLimit';
import {
  assertNoDemoContamination,
  assertNoUnsafeKeysOrOperators,
  assertPlainObject,
  validateCommandLog,
  validateEvmSignature,
  validateIdempotencyKey,
  validateOptionalMatchId,
  validatePositiveInt,
  validateSafeTitle,
  validateTxHash,
  validateUuid,
  validateWalletAddress,
  validateWalletProvider,
  ValidationError,
  WalletProviderId,
} from './validation';

interface AuthedRequest extends Request {
  authUserId?: string;
  authWalletAddress?: string;
  authRole?: 'player' | 'admin';
  authAccessToken?: string;
}

interface NonceChallenge {
  nonce: string;
  walletAddress: string;
  provider: WalletProviderId;
  message: string;
  expiresAtMs: number;
}

interface SignedSessionPayload {
  sub: string;
  wallet: string;
  role: 'player' | 'admin';
  provider: WalletProviderId;
  iat: number;
  exp: number;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function signSessionToken(payload: SignedSessionPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token: string, secret: string): SignedSessionPayload | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const body = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!body || !sig || sig.includes('.')) return null;

  const expectedSig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  if (!timingSafeEqualStr(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedSessionPayload;
    if (
      !parsed ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.wallet !== 'string' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeSafeUsernameInput(raw: unknown, walletAddress: string): string {
  const fallback = `Cmd_${walletAddress.slice(2, 8).toUpperCase()}`;
  if (typeof raw !== 'string') return fallback;
  const clean = raw
    .trim()
    .replace(/[<>"'`&/\\;]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 24);
  if (clean.length < 2) return fallback;
  return clean;
}

function isAllowedItemType(raw: unknown): raw is PaidItemType {
  return raw === 'missile' || raw === 'tank' || raw === 'troops' || raw === 'token';
}

function isSchemaMissingError(err: { message?: string; code?: string } | null): boolean {
  if (!err) return false;
  const msg = `${err.code ?? ''} ${err.message ?? ''}`.toLowerCase();
  return (
    msg.includes('42p01') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('could not find the table') ||
    msg.includes('column')
  );
}

export function createPaidApiRouter(cfg: ServerSecurityConfig): express.Router {
  const router = express.Router();
  const limiter = new SlidingWindowRateLimiter();
  const dbLimiter = new DbRateLimiter();
  const nonces = new Map<string, NonceChallenge>();

  const dbPublic: SupabaseClient | null =
    cfg.supabaseUrl && cfg.supabaseAnonKey
      ? createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

  const dbAdmin: SupabaseClient | null =
    cfg.supabaseUrl && cfg.supabaseServiceRoleKey
      ? createClient(cfg.supabaseUrl, cfg.supabaseServiceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

  const getUserDbClient = (accessToken: string): SupabaseClient | null => {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
    return createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
  };

  // Strict CORS allowlist for paid API routes (never wildcard on authenticated routes)
  router.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      const host = req.headers.host;
      const isSameHost =
        Boolean(host) && (origin === `http://${host}` || origin === `https://${host}`);
      if (!cfg.allowedOrigins.includes(origin) && !isSameHost) {
        res.status(403).json({ error: 'ORIGIN_NOT_ALLOWED' });
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Idempotency-Key');
    }
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Global request body safety + strict Demo vs Paid isolation guard
  router.use((req, res, next) => {
    try {
      const ip = getClientIp(req);
      const ipLimit = limiter.check(`ip:${ip}`, 160, 60_000);
      if (!ipLimit.allowed) {
        res.setHeader('Retry-After', String(ipLimit.retryAfterSeconds));
        res.status(429).json({ error: 'RATE_LIMIT_EXCEEDED' });
        return;
      }

      const isolationHeader = req.headers['x-game-mode'];
      if (typeof isolationHeader === 'string' && isolationHeader.trim().toLowerCase() === 'demo') {
        res.status(403).json({ error: 'DEMO_PAID_ISOLATION_VIOLATION' });
        return;
      }

      if (req.body !== undefined && req.method !== 'GET' && req.method !== 'HEAD') {
        const isMatchSaveRoute = req.method === 'PUT' && /^\/tournaments\/[^/]+\/save$/.test(req.path);
        const isDemoSaveRoute = req.method === 'PUT' && req.path === '/demo/save';
        const isDemoVaultBridgeRoute =
          req.path === '/items/burn-to-demo' ||
          req.path === '/demo-vault/use' ||
          req.path === '/donations/verify';
        if (isMatchSaveRoute) {
          const obj = assertPlainObject(req.body);
          const ms = obj.matchState as { mode?: unknown } | undefined;
          if (!ms || typeof ms !== 'object' || ms.mode !== 'tournament') {
            throw new ValidationError(
              'DEMO_PAID_ISOLATION_VIOLATION',
              'Only tournament match snapshots can be saved.',
              403
            );
          }
          // Validate no prototype pollution / $ operators cleanly inside matchState
          assertNoUnsafeKeysOrOperators(obj, 0);
        } else if (isDemoSaveRoute) {
          const obj = assertPlainObject(req.body);
          const ms = obj.matchState as { mode?: unknown } | undefined;
          if (!ms || typeof ms !== 'object' || ms.mode !== 'demo') {
            throw new ValidationError(
              'INVALID_DEMO_SAVE_STATE',
              'Only demo match snapshots can be stored in Demo Save.',
              400
            );
          }
          assertNoUnsafeKeysOrOperators(obj, 0);
        } else if (isDemoVaultBridgeRoute) {
          assertNoUnsafeKeysOrOperators(req.body);
        } else {
          assertNoUnsafeKeysOrOperators(req.body);
          assertNoDemoContamination(req.body);
        }
      }
      assertNoDemoContamination(req.query);
      next();
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'INVALID_REQUEST' });
    }
  });

  const resolveBearerIdentity = async (
    req: AuthedRequest
  ): Promise<{ userId: string; walletAddress?: string; role: 'player' | 'admin'; token: string } | null> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token) return null;

    // 1. Check server-issued HMAC Web3 session token when admin client is present
    const hmacPayload = verifySessionToken(token, cfg.sessionHmacSecret);
    if (hmacPayload && dbAdmin) {
      return {
        userId: hmacPayload.sub,
        walletAddress: hmacPayload.wallet,
        role: hmacPayload.role,
        token,
      };
    }

    // 2. Verify Auth JWT against backend auth directly
    const authClient = dbAdmin ?? getUserDbClient(token);
    if (authClient) {
      const { data, error } = await authClient.auth.getUser(token);
      if (error || !data?.user?.id) return null;
      return {
        userId: data.user.id,
        role: cfg.adminUserIds.has(data.user.id) ? 'admin' : 'player',
        token,
      };
    }

    return null;
  };

  const optionalAuth = async (req: AuthedRequest, _res: Response, next: NextFunction) => {
    const id = await resolveBearerIdentity(req);
    if (id) {
      req.authUserId = id.userId;
      req.authWalletAddress = id.walletAddress;
      req.authRole = id.role;
      req.authAccessToken = id.token;
    }
    next();
  };

  const requireAuth = async (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!dbPublic && !dbAdmin) {
      res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
      return;
    }
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'MISSING_BEARER_TOKEN' });
      return;
    }
    const id = await resolveBearerIdentity(req);
    if (!id) {
      res.status(401).json({ error: 'INVALID_SESSION_TOKEN' });
      return;
    }

    const userRate = limiter.check(`user:${id.userId}:${req.path}`, 60, 60_000);
    if (!userRate.allowed) {
      res.setHeader('Retry-After', String(userRate.retryAfterSeconds));
      res.status(429).json({ error: 'USER_RATE_LIMIT_EXCEEDED' });
      return;
    }

    req.authUserId = id.userId;
    req.authWalletAddress = id.walletAddress;
    req.authRole = id.role;
    req.authAccessToken = id.token;
    next();
  };

  const requireServiceRole = (_req: Request, res: Response, next: NextFunction) => {
    if (!dbAdmin) {
      res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
      return;
    }
    next();
  };

  const requirePaidModeEnabled = (_req: Request, res: Response, next: NextFunction) => {
    if (!cfg.paidModeEnabled) {
      res.status(403).json({ error: 'PAID_MODE_DISABLED' });
      return;
    }
    next();
  };

  const enforceDbRateLimit = async (
    res: Response,
    key: string,
    maxRequests: number,
    windowSeconds: number,
    failMode: 'closed' | 'open',
    rateLimitErrorCode: string
  ): Promise<boolean> => {
    const decision = await dbLimiter.check(dbAdmin, key, maxRequests, windowSeconds, failMode);
    if (!decision.allowed) {
      if (decision.backendError) {
        res.status(503).json({ error: 'RATE_LIMIT_UNAVAILABLE' });
        return false;
      }
      res.setHeader('Retry-After', String(decision.retryAfterSeconds));
      res.status(429).json({ error: rateLimitErrorCode });
      return false;
    }
    return true;
  };

  const getAuthedDb = (req: AuthedRequest): SupabaseClient | null => {
    if (dbAdmin) return dbAdmin;
    if (req.authAccessToken) return getUserDbClient(req.authAccessToken);
    return null;
  };

  const requireAdmin = async (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUserId) {
      res.status(401).json({ error: 'UNAUTHORIZED' });
      return;
    }
    if (cfg.adminUserIds.has(req.authUserId) || req.authRole === 'admin') {
      next();
      return;
    }
    const db = getAuthedDb(req);
    if (db) {
      const { data } = await db
        .from('paid_accounts')
        .select('role')
        .eq('user_id', req.authUserId)
        .maybeSingle();
      if (data?.role === 'admin') {
        next();
        return;
      }
    }
    res.status(403).json({ error: 'FORBIDDEN_ADMIN_ONLY' });
  };

  const requireCronSecret = (req: Request, res: Response, next: NextFunction) => {
    if (!cfg.cronSecret || cfg.cronSecret.length < 24) {
      res.status(503).json({ error: 'CRON_SECRET_NOT_CONFIGURED' });
      return;
    }
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
      res.status(401).json({ error: 'UNAUTHORIZED_CRON' });
      return;
    }
    const provided = auth.slice(7).trim();
    if (!timingSafeEqualStr(provided, cfg.cronSecret)) {
      res.status(403).json({ error: 'INVALID_CRON_SECRET' });
      return;
    }
    next();
  };

  router.get('/health', async (_req, res) => {
    const reader = dbAdmin ?? dbPublic;
    const dbTreasury = await fetchDbPolygonTreasuryAddress(reader, cfg.polygonTreasuryAddress);
    res.json({
      ok: true,
      mode: 'server-authoritative',
      previewMode: false,
      chain: getSafePublicChainSummary(cfg, dbTreasury),
    });
  });

  // DB-Determined POL/USD Exchange Rate + DB-Configured Polygon Treasury Address
  router.get('/pol-price', async (_req, res) => {
    const reader = dbAdmin ?? dbPublic;
    const dbTreasury = await fetchDbPolygonTreasuryAddress(reader, cfg.polygonTreasuryAddress);
    const treasuryAddress = dbTreasury ?? '';
    const treasuryConfigured = Boolean(dbTreasury);
    try {
      const quote = await fetchDbPolPriceUsd(reader);
      if (!quote) {
        res.json({
          polUsdPrice: null,
          updatedAtIso: null,
          source: 'database',
          configured: false,
          treasuryAddress,
          treasuryConfigured,
          chainId: 137,
          nativeCurrency: 'POL',
        });
        return;
      }
      res.json({
        polUsdPrice: quote.priceUsd,
        updatedAtIso: quote.updatedAtIso,
        source: quote.source,
        configured: true,
        treasuryAddress,
        treasuryConfigured,
        chainId: 137,
        nativeCurrency: 'POL',
      });
    } catch {
      res.json({
        polUsdPrice: null,
        updatedAtIso: null,
        source: 'database',
        configured: false,
        treasuryAddress,
        treasuryConfigured,
        chainId: 137,
        nativeCurrency: 'POL',
      });
    }
  });

  // Admin: Update DB-Determined POL/USD Rate
  router.post('/admin/pol-price', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const priceUsd = Number(body.polUsdPrice);
      if (!Number.isFinite(priceUsd) || priceUsd <= 0 || priceUsd > 100_000) {
        res.status(400).json({ error: 'INVALID_POL_USD_PRICE' });
        return;
      }
      const rounded = Math.round(priceUsd * 1_000_000) / 1_000_000;
      const { data, error } = await dbAdmin
        .from('paid_exchange_rates')
        .upsert({
          id: 'pol_usd',
          price_usd: rounded,
          source: 'database',
          updated_at: new Date().toISOString(),
        })
        .select('price_usd, source, updated_at')
        .single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({
        ok: true,
        polUsdPrice: Number(data.price_usd),
        source: data.source,
        updatedAtIso: data.updated_at,
      });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'POL_PRICE_UPDATE_FAILED' });
    }
  });

  // Admin: Configure DB-Backed Polygon Receiving Treasury Wallet Address
  router.post('/admin/treasury-wallet', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const walletAddress = validateWalletAddress(body.walletAddress);
      const { data, error } = await dbAdmin
        .from('paid_treasury_config')
        .upsert({
          id: 'polygon_main',
          wallet_address: walletAddress,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .select('id, wallet_address, is_active, updated_at')
        .single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({
        ok: true,
        treasuryAddress: data.wallet_address,
        isActive: Boolean(data.is_active),
        updatedAtIso: data.updated_at,
      });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'TREASURY_WALLET_UPDATE_FAILED' });
    }
  });

  // --------------------------------------------------------------------------
  // Cryptographic Web3 Wallet Challenge & Linking (MetaMask / Trust Wallet / WalletConnect)
  // --------------------------------------------------------------------------

  router.post('/auth/nonce', async (req, res) => {
    try {
      const okRate = await enforceDbRateLimit(
        res,
        `nonce:${getClientIp(req)}`,
        20,
        60,
        'open',
        'NONCE_RATE_LIMIT_EXCEEDED'
      );
      if (!okRate) return;

      const body = assertPlainObject(req.body);
      const walletAddress = validateWalletAddress(body.walletAddress);
      const provider = validateWalletProvider(body.provider);

      const now = Date.now();
      for (const [k, ch] of nonces.entries()) {
        if (now > ch.expiresAtMs) nonces.delete(k);
      }

      const nonce = crypto.randomBytes(16).toString('hex');
      const message = [
        'Randor RTS Official Arena Verification',
        `Wallet: ${walletAddress}`,
        `Provider: ${provider}`,
        `ChainId: ${cfg.polygonChainId}`,
        `Nonce: ${nonce}`,
        `IssuedAt: ${new Date(now).toISOString()}`,
      ].join('\n');

      nonces.set(`${walletAddress}:${nonce}`, {
        nonce,
        walletAddress,
        provider,
        message,
        expiresAtMs: now + 5 * 60 * 1000,
      });

      res.json({ nonce, message, expiresAtMs: now + 5 * 60 * 1000 });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'NONCE_CREATION_FAILED' });
    }
  });

  // Link Web3 wallet to an already-signed-in account
  router.post('/auth/link-wallet', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const okRate = await enforceDbRateLimit(
        res,
        `link_wallet:${req.authUserId}`,
        10,
        60,
        'open',
        'LINK_WALLET_RATE_LIMIT_EXCEEDED'
      );
      if (!okRate) return;

      const body = assertPlainObject(req.body);
      const walletAddress = validateWalletAddress(body.walletAddress);
      const provider = validateWalletProvider(body.provider);
      const signature = validateEvmSignature(body.signature);
      const nonceRaw = typeof body.nonce === 'string' ? body.nonce.trim() : '';
      if (!/^[a-f0-9]{32}$/.test(nonceRaw)) {
        res.status(400).json({ error: 'INVALID_NONCE' });
        return;
      }

      const key = `${walletAddress}:${nonceRaw}`;
      const challenge = nonces.get(key);
      if (!challenge || challenge.provider !== provider || Date.now() > challenge.expiresAtMs) {
        res.status(401).json({ error: 'NONCE_EXPIRED_OR_NOT_FOUND' });
        return;
      }
      nonces.delete(key);

      const recovered = (
        await recoverMessageAddress({
          message: challenge.message,
          signature,
        })
      ).toLowerCase();

      if (recovered !== walletAddress) {
        res.status(401).json({ error: 'WALLET_SIGNATURE_MISMATCH' });
        return;
      }

      const userDb = req.authAccessToken ? getUserDbClient(req.authAccessToken) : null;
      if (!dbAdmin && !userDb) {
        res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
        return;
      }

      const providedUsername =
        typeof body.username === 'string'
          ? body.username
              .trim()
              .replace(/[<>"'`&/\\;]/g, '')
              .replace(/\s+/g, ' ')
              .slice(0, 24)
          : '';

      const isCustomHmacSession = Boolean(
        req.authAccessToken && verifySessionToken(req.authAccessToken, cfg.sessionHmacSecret)
      );

      if (isCustomHmacSession && dbAdmin) {
        const updatePayload: Record<string, string> = {
          wallet_address: walletAddress,
          wallet_provider: provider,
          updated_at: new Date().toISOString(),
        };
        if (providedUsername.length >= 2) {
          updatePayload.username = providedUsername;
        }
        const { data, error } = await dbAdmin
          .from('paid_accounts')
          .update(updatePayload)
          .eq('user_id', req.authUserId!)
          .select('user_id, wallet_address, username, role, balance_cents')
          .single();
        if (error) {
          res.status(409).json({ error: error.message });
          return;
        }
        res.json({ ok: true, account: data });
        return;
      }

      if (!userDb) {
        res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
        return;
      }

      const rpcArgs: Record<string, string> = {
        p_wallet_address: walletAddress,
        p_provider: provider,
      };
      if (providedUsername.length >= 2) {
        rpcArgs.p_username = providedUsername;
      }
      let { data, error } = await userDb.rpc('paid_link_wallet', rpcArgs);
      if (error && rpcArgs.p_username && /paid_link_wallet/i.test(error.message)) {
        const retry = await userDb.rpc('paid_link_wallet', {
          p_wallet_address: walletAddress,
          p_provider: provider,
        });
        data = retry.data;
        error = retry.error;
      }
      if (error) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.json({ ok: true, account: data });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'WALLET_LINK_FAILED' });
    }
  });

  // Direct Web3 wallet auth (requires server admin key to provision account)
  router.post('/auth/wallet', async (req, res) => {
    try {
      if (!dbAdmin) {
        res.status(400).json({
          error: 'WALLET_AUTH_SERVER_KEY_REQUIRED',
          message: 'WALLET_AUTH_SERVER_KEY_REQUIRED',
        });
        return;
      }

      const okRate = await enforceDbRateLimit(
        res,
        `wallet_auth:${getClientIp(req)}`,
        15,
        60,
        'open',
        'WALLET_AUTH_RATE_LIMIT_EXCEEDED'
      );
      if (!okRate) return;

      const body = assertPlainObject(req.body);
      const walletAddress = validateWalletAddress(body.walletAddress);
      const provider = validateWalletProvider(body.provider);
      const signature = validateEvmSignature(body.signature);
      const nonceRaw = typeof body.nonce === 'string' ? body.nonce.trim() : '';
      if (!/^[a-f0-9]{32}$/.test(nonceRaw)) {
        res.status(400).json({ error: 'INVALID_NONCE' });
        return;
      }

      const key = `${walletAddress}:${nonceRaw}`;
      const challenge = nonces.get(key);
      if (!challenge || challenge.provider !== provider || Date.now() > challenge.expiresAtMs) {
        res.status(401).json({ error: 'NONCE_EXPIRED_OR_NOT_FOUND' });
        return;
      }
      nonces.delete(key);

      const recovered = (
        await recoverMessageAddress({
          message: challenge.message,
          signature,
        })
      ).toLowerCase();

      if (recovered !== walletAddress) {
        res.status(401).json({ error: 'WALLET_SIGNATURE_MISMATCH' });
        return;
      }

      const safeUsername = sanitizeSafeUsernameInput(body.username, walletAddress);
      const { data: existingAcct, error: findErr } = await dbAdmin
        .from('paid_accounts')
        .select('user_id, username, role, balance_cents')
        .eq('wallet_address', walletAddress)
        .maybeSingle();

      if (findErr) {
        res.status(500).json({ error: 'ACCOUNT_LOOKUP_FAILED' });
        return;
      }

      let userId: string;
      let username = safeUsername;
      let role: 'player' | 'admin' = 'player';
      let balanceCents = 0;

      if (existingAcct) {
        userId = existingAcct.user_id;
        username = existingAcct.username;
        role = existingAcct.role === 'admin' ? 'admin' : 'player';
        balanceCents = Number(existingAcct.balance_cents || 0);
        if (typeof body.username === 'string' && safeUsername.length >= 2 && existingAcct.username !== safeUsername) {
          const { error: updErr } = await dbAdmin
            .from('paid_accounts')
            .update({ username: safeUsername, wallet_provider: provider, updated_at: new Date().toISOString() })
            .eq('user_id', userId);
          if (!updErr) {
            username = safeUsername;
          }
        }
      } else {
        const synthEmail = `${walletAddress}@wallet.randor.local`;
        const { data: createdAuth, error: createAuthErr } = await dbAdmin.auth.admin.createUser({
          email: synthEmail,
          email_confirm: true,
          user_metadata: { username: safeUsername, wallet_address: walletAddress, provider },
        });
        if (createAuthErr || !createdAuth?.user?.id) {
          res.status(500).json({ error: 'AUTH_PROVISION_FAILED' });
          return;
        }
        userId = createdAuth.user.id;
        const { error: upsertErr } = await dbAdmin.from('paid_accounts').upsert({
          user_id: userId,
          wallet_address: walletAddress,
          wallet_provider: provider,
          username: safeUsername,
          role: 'player',
          balance_cents: 0,
        });
        if (upsertErr) {
          res.status(500).json({ error: 'PAID_ACCOUNT_INSERT_FAILED' });
          return;
        }
      }

      const now = Date.now();
      const accessToken = signSessionToken(
        {
          sub: userId,
          wallet: walletAddress,
          role,
          provider,
          iat: now,
          exp: now + 12 * 60 * 60 * 1000,
        },
        cfg.sessionHmacSecret
      );

      res.json({
        accessToken,
        user: {
          userId,
          walletAddress,
          username,
          role,
          provider,
          balanceCents,
        },
      });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(401).json({ error: 'WALLET_AUTH_FAILED' });
    }
  });

  // --------------------------------------------------------------------------
  // Wallet USD Balance, Native Polygon POL Deposit Verification, Withdrawals & Ledger
  // --------------------------------------------------------------------------

  router.get('/wallet', requireAuth, async (req: AuthedRequest, res) => {
    const db = getAuthedDb(req);
    if (!db) {
      res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
      return;
    }
    const userId = req.authUserId!;
    const [{ data: account, error: acctErr }, { data: ledger, error: ledErr }] = await Promise.all([
      db
        .from('paid_accounts')
        .select('user_id, email, wallet_address, wallet_provider, username, role, balance_cents, is_frozen')
        .eq('user_id', userId)
        .maybeSingle(),
      db
        .from('paid_wallet_ledger')
        .select('id, entry_type, amount_cents, balance_after_cents, reference_type, reference_id, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);
    if (acctErr || ledErr) {
      res.status(500).json({ error: acctErr?.message || ledErr?.message || 'WALLET_FETCH_FAILED' });
      return;
    }
    res.json({ account, ledger: ledger ?? [] });
  });

  router.post('/deposits/verify', requirePaidModeEnabled, requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const okRate = await enforceDbRateLimit(
        res,
        `dep:${req.authUserId}`,
        10,
        60,
        'closed',
        'DEPOSIT_RATE_LIMIT_EXCEEDED'
      );
      if (!okRate) return;

      const body = assertPlainObject(req.body);
      const txHash = validateTxHash(body.txHash);
      const fromWallet = validateWalletAddress(body.walletAddress);

      // Verify on-chain Polygon Mainnet (137) native POL transfer strictly using DB POL/USD rate
      const verified = await verifyPolDepositOnPolygon(cfg, txHash, fromWallet, 5, dbAdmin);

      const { data, error } = await dbAdmin.rpc('paid_credit_verified_deposit', {
        p_user_id: req.authUserId!,
        p_wallet_address: verified.fromWallet,
        p_treasury_address: verified.toTreasury,
        p_chain_id: verified.chainId,
        p_chain_tx_hash: verified.txHash,
        p_pol_wei: verified.polWei,
        p_pol_price_usd: verified.polPriceUsd,
        p_amount_cents: verified.amountCents,
        p_block_number: verified.blockNumber,
        p_confirmations: verified.confirmations,
      });

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({
        ...((data as Record<string, unknown>) ?? {}),
        polAmount: verified.polAmount,
        polPriceUsd: verified.polPriceUsd,
      });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: err instanceof Error ? err.message : 'DEPOSIT_VERIFICATION_FAILED' });
    }
  });

  // Withdrawals: Min $5 (500 cents) and Max $2,000 (200,000 cents)
  router.post('/withdrawals', requirePaidModeEnabled, requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const okRate = await enforceDbRateLimit(
        res,
        `wd:${req.authUserId}`,
        8,
        60,
        'closed',
        'WITHDRAWAL_RATE_LIMIT_EXCEEDED'
      );
      if (!okRate) return;

      const body = assertPlainObject(req.body);
      const destinationWallet = validateWalletAddress(body.destinationWallet);
      const amountCents = validatePositiveInt(
        body.amountCents,
        cfg.withdrawalMinCents,
        cfg.withdrawalDailyLimitCents,
        'amountCents'
      );
      const idempotencyKey = validateIdempotencyKey(
        req.headers['idempotency-key'] ?? body.idempotencyKey
      );

      const { data, error } = await dbAdmin.rpc('paid_request_withdrawal', {
        p_user_id: req.authUserId!,
        p_destination_wallet: destinationWallet,
        p_amount_cents: amountCents,
        p_chain_id: cfg.polygonChainId,
        p_idempotency_key: idempotencyKey,
        p_review_threshold_cents: cfg.withdrawalReviewThresholdCents,
        p_review_delay_hours: cfg.withdrawalReviewDelayHours,
      });

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(201).json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'WITHDRAWAL_FAILED' });
    }
  });

  // Withdrawal request history (queued, pending review, sent, rejected)
  router.get('/withdrawals', requireAuth, async (req: AuthedRequest, res) => {
    const db = getAuthedDb(req);
    if (!db) {
      res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
      return;
    }
    const { data, error } = await db
      .from('paid_withdrawals')
      .select(
        'id, destination_wallet, amount_cents, chain_id, status, review_required, available_after, payout_tx_hash, created_at'
      )
      .eq('user_id', req.authUserId!)
      .order('created_at', { ascending: false })
      .limit(40);
    if (error) {
      if (isSchemaMissingError(error)) {
        res.json({ withdrawals: [] });
        return;
      }
      res.status(500).json({ error: error.message || 'WITHDRAWALS_FETCH_FAILED' });
      return;
    }
    res.json({ withdrawals: data ?? [] });
  });

  // --------------------------------------------------------------------------
  // Database-Driven System Market (Missiles, Troops, Tanks & Game Coins -> Vault)
  // --------------------------------------------------------------------------

  router.get('/system-market', optionalAuth, async (req: AuthedRequest, res) => {
    const db = (req.authAccessToken ? getUserDbClient(req.authAccessToken) : null) ?? dbAdmin ?? dbPublic;
    if (!db) {
      res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
      return;
    }

    const { data, error } = await db
      .from('paid_system_catalog')
      .select('id, slot_id, item_type, title, rarity, price_cents, metadata, is_active, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error) {
      if (isSchemaMissingError(error)) {
        res.json({ catalog: [] });
        return;
      }
      res.status(500).json({ error: error.message });
      return;
    }

    res.json({ catalog: data ?? [] });
  });

  // Admin: Upsert DB System Market Item & Price
  router.post('/admin/system-catalog', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      const slotId = typeof body.slotId === 'string' ? body.slotId.trim() : '';
      const itemType = body.itemType;
      const title = validateSafeTitle(body.title);
      const rarity =
        body.rarity === 'rare' || body.rarity === 'epic' || body.rarity === 'legendary'
          ? body.rarity
          : 'common';
      const priceCents = validatePositiveInt(body.priceCents, 100, 10_000_000, 'priceCents');
      const sortOrder = typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)
        ? Math.trunc(body.sortOrder)
        : 0;
      const isActive = body.isActive !== false;
      const metadata =
        body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
          ? (body.metadata as Record<string, string | number>)
          : {};

      if (!/^[a-zA-Z0-9_-]{3,64}$/.test(id) || !isAllowedItemType(itemType)) {
        res.status(400).json({ error: 'INVALID_CATALOG_ITEM' });
        return;
      }

      const { data, error } = await dbAdmin
        .from('paid_system_catalog')
        .upsert({
          id,
          slot_id: slotId,
          item_type: itemType,
          title,
          rarity,
          price_cents: priceCents,
          metadata,
          is_active: isActive,
          sort_order: sortOrder,
          updated_at: new Date().toISOString(),
        })
        .select('id, slot_id, item_type, title, rarity, price_cents, metadata, is_active, sort_order')
        .single();

      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(201).json({ item: data });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'SYSTEM_CATALOG_UPDATE_FAILED' });
    }
  });

  router.post('/system-market/buy', requirePaidModeEnabled, requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const catalogId = typeof body.catalogId === 'string' ? body.catalogId.trim() : '';
      if (!/^[a-zA-Z0-9_-]{3,64}$/.test(catalogId)) {
        res.status(400).json({ error: 'INVALID_CATALOG_ID' });
        return;
      }
      const idempotencyKey = validateIdempotencyKey(
        req.headers['idempotency-key'] ?? body.idempotencyKey
      );

      const { data, error } = await dbAdmin.rpc('paid_buy_system_item', {
        p_catalog_id: catalogId,
        p_idempotency_key: idempotencyKey,
        p_user_id: req.authUserId!,
      });
      if (error) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.status(201).json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'SYSTEM_MARKET_BUY_FAILED' });
    }
  });

  // --------------------------------------------------------------------------
  // Timed Competitive Tournaments (4h..Multi-day Registration & Play, Re-entry & Saves)
  // --------------------------------------------------------------------------

  router.get('/tournaments', optionalAuth, async (req: AuthedRequest, res) => {
    const db = (req.authAccessToken ? getUserDbClient(req.authAccessToken) : null) ?? dbAdmin ?? dbPublic;
    if (!db) {
      res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
      return;
    }

    const { data, error } = await db
      .from('paid_tournaments')
      .select(
        'id, panel_number, title, entry_fee_cents, reentry_fee_cents, registration_starts_at, registration_closes_at, starts_at, ends_at, min_participants, max_participants, max_winners, prize_split_bps, status, prize_pool_cents'
      )
      .neq('status', 'needs_review')
      .order('panel_number', { ascending: true, nullsFirst: false })
      .order('entry_fee_cents', { ascending: true });

    if (error) {
      if (isSchemaMissingError(error)) {
        res.json({ tournaments: [] });
        return;
      }
      res.json({ tournaments: [], backendNote: error.message });
      return;
    }

    const rows = data ?? [];
    const countsMap = new Map<string, number>();
    const userEntryMap = new Map<string, { outcome: string; free_reentry: boolean }>();
    const savedSet = new Set<string>();

    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const { data: entries } = await db
        .from('paid_tournament_entries')
        .select('tournament_id, user_id, outcome, free_reentry')
        .in('tournament_id', ids)
        .eq('status', 'active');
      if (entries) {
        for (const e of entries) {
          countsMap.set(e.tournament_id, (countsMap.get(e.tournament_id) ?? 0) + 1);
          if (req.authUserId && e.user_id === req.authUserId) {
            userEntryMap.set(e.tournament_id, {
              outcome: typeof e.outcome === 'string' ? e.outcome : 'pending',
              free_reentry: Boolean(e.free_reentry),
            });
          }
        }
      }

      if (req.authUserId) {
        const { data: saves } = await db
          .from('paid_tournament_saves')
          .select('tournament_id')
          .eq('user_id', req.authUserId)
          .in('tournament_id', ids);
        if (saves) {
          for (const s of saves) {
            savedSet.add(s.tournament_id);
          }
        }
      }
    }

    res.json({
      tournaments: rows.map((r) => {
        const uEntry = userEntryMap.get(r.id);
        return {
          ...r,
          reentry_fee_cents: Number(r.reentry_fee_cents ?? r.entry_fee_cents),
          registration_starts_at: r.registration_starts_at ?? r.starts_at,
          participants_count: countsMap.get(r.id) ?? 0,
          entered: Boolean(uEntry),
          user_outcome: uEntry?.outcome ?? null,
          free_reentry: uEntry?.free_reentry ?? false,
          has_saved_match: savedSet.has(r.id),
        };
      }),
    });
  });

  router.post('/tournaments', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const title = validateSafeTitle(body.title);
      const entryFeeCents = validatePositiveInt(body.entryFeeCents, 100, 500_000, 'entryFeeCents');
      const reentryFeeCents = validatePositiveInt(
        body.reentryFeeCents ?? entryFeeCents,
        100,
        500_000,
        'reentryFeeCents'
      );
      const minParticipants = validatePositiveInt(body.minParticipants, 2, 100_000, 'minParticipants');
      const maxParticipants = validatePositiveInt(body.maxParticipants, minParticipants, 100_000, 'maxParticipants');
      const maxWinners = validatePositiveInt(body.maxWinners, 1, 1000, 'maxWinners');
      const prizeSplitBps = Array.isArray(body.prizeSplitBps) ? body.prizeSplitBps : [];

      const { data, error } = await dbAdmin
        .from('paid_tournaments')
        .insert({
          panel_number: typeof body.panelNumber === 'number' ? body.panelNumber : null,
          title,
          entry_fee_cents: entryFeeCents,
          reentry_fee_cents: reentryFeeCents,
          registration_starts_at: body.registrationStartsAt || new Date().toISOString(),
          registration_closes_at: body.registrationClosesAt,
          starts_at: body.startsAt,
          ends_at: body.endsAt,
          min_participants: minParticipants,
          max_participants: maxParticipants,
          max_winners: maxWinners,
          prize_split_bps: prizeSplitBps,
          created_by: req.authUserId!,
        })
        .select('*')
        .single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(201).json({ tournament: data });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'TOURNAMENT_CREATE_FAILED' });
    }
  });

  router.patch('/tournaments/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const tournamentId = validateUuid(req.params.id, 'tournamentId');
      const body = assertPlainObject(req.body);

      const updatePatch: Record<string, unknown> = {};
      if (body.entryFeeCents !== undefined) {
        updatePatch.entry_fee_cents = validatePositiveInt(body.entryFeeCents, 100, 500_000, 'entryFeeCents');
      }
      if (body.reentryFeeCents !== undefined) {
        updatePatch.reentry_fee_cents = validatePositiveInt(body.reentryFeeCents, 100, 500_000, 'reentryFeeCents');
      }
      if (body.maxWinners !== undefined) {
        updatePatch.max_winners = validatePositiveInt(body.maxWinners, 1, 1000, 'maxWinners');
      }
      if (body.minParticipants !== undefined) {
        updatePatch.min_participants = validatePositiveInt(body.minParticipants, 2, 100_000, 'minParticipants');
      }
      if (body.prizeSplitBps !== undefined) updatePatch.prize_split_bps = body.prizeSplitBps;
      if (body.endsAt !== undefined) updatePatch.ends_at = body.endsAt;

      const { data, error } = await dbAdmin
        .from('paid_tournaments')
        .update(updatePatch)
        .eq('id', tournamentId)
        .select('*')
        .single();
      if (error) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.json({ tournament: data });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'TOURNAMENT_UPDATE_FAILED' });
    }
  });

  // First-time registration OR Replay (Free for Winner, Paid DB Re-entry Fee for Loser)
  router.post('/tournaments/:id/enter', requirePaidModeEnabled, requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const okRate = await enforceDbRateLimit(
        res,
        `t_enter:${req.authUserId}`,
        15,
        60,
        'open',
        'TOURNAMENT_ENTRY_RATE_LIMIT_EXCEEDED'
      );
      if (!okRate) return;

      const tournamentId = validateUuid(req.params.id, 'tournamentId');
      const body = req.body ? assertPlainObject(req.body) : {};
      const idempotencyKey =
        typeof body.idempotencyKey === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(body.idempotencyKey)
          ? body.idempotencyKey
          : `re_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;

      const { data, error } = await dbAdmin.rpc('paid_enter_or_replay_tournament', {
        p_tournament_id: tournamentId,
        p_idempotency_key: idempotencyKey,
        p_user_id: req.authUserId!,
      });
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'TOURNAMENT_ENTRY_FAILED' });
    }
  });

  // Auto-save & restore in-progress competitive match state on disconnect / exit
  router.get('/tournaments/:id/save', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = getAuthedDb(req);
      if (!db) {
        res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
        return;
      }
      const tournamentId = validateUuid(req.params.id, 'tournamentId');
      const { data, error } = await db
        .from('paid_tournament_saves')
        .select('match_state, updated_at')
        .eq('tournament_id', tournamentId)
        .eq('user_id', req.authUserId!)
        .maybeSingle();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({
        matchState: data?.match_state ?? null,
        updatedAt: data?.updated_at ?? null,
      });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'LOAD_SAVED_MATCH_FAILED' });
    }
  });

  router.put('/tournaments/:id/save', requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const tournamentId = validateUuid(req.params.id, 'tournamentId');
      const body = assertPlainObject(req.body);
      const matchState = body.matchState as Record<string, unknown> | undefined;
      if (!matchState || typeof matchState !== 'object' || matchState.mode !== 'tournament') {
        res.status(403).json({ error: 'DEMO_PAID_ISOLATION_VIOLATION' });
        return;
      }

      const { data, error } = await dbAdmin.rpc('paid_save_tournament_match', {
        p_tournament_id: tournamentId,
        p_match_state: matchState,
        p_user_id: req.authUserId!,
      });
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'SAVE_MATCH_FAILED' });
    }
  });

  // Finish tournament match -> Enforce active state, deduplicate by matchId, validate starting loadout + max gains,
  // lock surviving troops/tanks/missiles for 24h, never mint tradable coin tokens, and store commandLog (<= 200 KB)
  router.post('/tournaments/:id/finish-match', requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const tournamentId = validateUuid(req.params.id, 'tournamentId');
      const body = assertPlainObject(req.body);
      const outcome = body.outcome === 'won' ? 'won' : body.outcome === 'lost' ? 'lost' : null;
      if (!outcome) {
        res.status(400).json({ error: 'INVALID_OUTCOME' });
        return;
      }

      const matchId = validateOptionalMatchId(body.matchId);
      const commandLog = validateCommandLog(body.commandLog);

      const assets =
        body.remainingAssets && typeof body.remainingAssets === 'object'
          ? (body.remainingAssets as {
              units?: Array<{ unitKind?: string; count?: number; title?: string }>;
              missiles?: Array<{ missileKind?: string; count?: number; title?: string }>;
              coinsAmount?: number;
            })
          : {};

      const cleanUnits = Array.isArray(assets.units)
        ? assets.units
            .filter(
              (u) =>
                typeof u?.unitKind === 'string' &&
                Number.isFinite(Number(u.count)) &&
                Number(u.count) > 0
            )
            .map((u) => ({
              unitKind: String(u.unitKind),
              count: Math.max(0, Math.min(100_000, Math.trunc(Number(u.count)))),
              title: typeof u.title === 'string' ? u.title.slice(0, 64) : undefined,
            }))
        : [];

      const cleanMissiles = Array.isArray(assets.missiles)
        ? assets.missiles
            .filter(
              (m) =>
                typeof m?.missileKind === 'string' &&
                Number.isFinite(Number(m.count)) &&
                Number(m.count) > 0
            )
            .map((m) => ({
              missileKind: String(m.missileKind),
              count: Math.max(0, Math.min(100_000, Math.trunc(Number(m.count)))),
              title: typeof m.title === 'string' ? m.title.slice(0, 64) : undefined,
            }))
        : [];

      const coinsAmount = Math.max(0, Math.min(100_000_000, Math.trunc(Number(assets.coinsAmount || 0))));
      const score = Math.max(0, Math.min(10_000_000, Math.trunc(Number(body.score || 0))));

      const { data, error } = await dbAdmin.rpc('paid_record_match_outcome', {
        p_tournament_id: tournamentId,
        p_outcome: outcome,
        p_units: cleanUnits,
        p_missiles: cleanMissiles,
        p_coins_amount: coinsAmount,
        p_score: score,
        p_user_id: req.authUserId!,
        p_match_id: matchId,
        p_command_log: commandLog,
      });
      if (error) {
        if (error.message.includes('MATCH_RESULT_REJECTED')) {
          try {
            await dbAdmin.from('paid_audit_alerts').insert({
              event_type: 'MATCH_RESULT_REJECTED',
              details: {
                tournament_id: tournamentId,
                user_id: req.authUserId!,
                match_id: matchId,
                coins_amount: coinsAmount,
                units: cleanUnits,
                missiles: cleanMissiles,
              },
            });
          } catch {
            // Do not mask MATCH_RESULT_REJECTED response if alert persistence fails
          }
          res.status(400).json({ error: 'MATCH_RESULT_REJECTED' });
          return;
        }
        res.status(400).json({ error: error.message });
        return;
      }
      res.json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'FINISH_MATCH_FAILED' });
    }
  });

  // --------------------------------------------------------------------------
  // Competitive Vault (مخزن - 4 Fixed Types) & Player P2P Market
  // --------------------------------------------------------------------------

  router.get('/items', requireAuth, async (req: AuthedRequest, res) => {
    const db = getAuthedDb(req);
    if (!db) {
      res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
      return;
    }

    const { data, error } = await db
      .from('paid_items')
      .select('id, serial_code, item_type, title, rarity, status, available_after, metadata')
      .eq('owner_id', req.authUserId!)
      .not('status', 'in', '(burned,consumed)')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message || 'VAULT_FETCH_FAILED' });
      return;
    }

    const items = (data ?? []).filter((item) => isAllowedItemType(item.item_type));
    const listedIds = items.filter((i) => i.status === 'listed').map((i) => i.id);
    const listingByItem = new Map<string, { id: string; price_cents: number }>();
    if (listedIds.length > 0) {
      const { data: openListings } = await db
        .from('paid_market_listings')
        .select('id, item_id, price_cents')
        .in('item_id', listedIds)
        .eq('status', 'open');
      if (openListings) {
        for (const lst of openListings) {
          listingByItem.set(lst.item_id, { id: lst.id, price_cents: Number(lst.price_cents) });
        }
      }
    }

    res.json({
      items: items.map((item) => {
        const lst = listingByItem.get(item.id);
        return {
          ...item,
          listing_id: lst?.id ?? null,
          listing_price_cents: lst?.price_cents ?? null,
        };
      }),
    });
  });

  // Deploy / Consume an item from Player's Vault strictly inside a Competitive Tournament Match
  router.post('/items/use', requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const itemId = validateUuid(body.itemId, 'itemId');
      const tournamentId = validateUuid(body.tournamentId, 'tournamentId');

      const { data, error } = await dbAdmin.rpc('paid_consume_competitive_item', {
        p_item_id: itemId,
        p_tournament_id: tournamentId,
        p_user_id: req.authUserId!,
      });
      if (error) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'ITEM_DEPLOY_FAILED' });
    }
  });

  // --------------------------------------------------------------------------
  // Burn-to-Demo -> Demo Vault (مخزن دمو), Saved Demo Matches & Polygon Donations
  // --------------------------------------------------------------------------

  // Burn a Competitive Vault item to transfer it permanently into Demo Vault
  router.post('/items/burn-to-demo', requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const itemId = validateUuid(body.itemId, 'itemId');
      const slotId = typeof body.slotId === 'string' && /^[a-z0-9_]{2,32}$/.test(body.slotId.trim())
        ? body.slotId.trim()
        : null;

      const { data, error } = await dbAdmin.rpc('paid_burn_item_for_demo', {
        p_item_id: itemId,
        p_slot_id: slotId,
        p_user_id: req.authUserId!,
      });
      if (error) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'BURN_TO_DEMO_FAILED' });
    }
  });

  // Fetch player's ready items inside Demo Vault (received via burning Competitive Vault items)
  router.get('/demo-vault', requireAuth, async (req: AuthedRequest, res) => {
    const db = getAuthedDb(req);
    if (!db) {
      res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
      return;
    }
    const { data, error } = await db
      .from('paid_demo_vault_items')
      .select('id, source_item_id, serial_code, item_type, slot_id, title, rarity, metadata, status, created_at')
      .eq('user_id', req.authUserId!)
      .eq('status', 'ready')
      .order('created_at', { ascending: false });
    if (error) {
      if (isSchemaMissingError(error)) {
        res.json({ items: [] });
        return;
      }
      res.status(500).json({ error: error.message || 'DEMO_VAULT_FETCH_FAILED' });
      return;
    }
    res.json({ items: data ?? [] });
  });

  // Deploy/consume an item from Demo Vault inside an active Demo battle
  router.post('/demo-vault/use', requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const demoItemId = validateUuid(body.demoItemId, 'demoItemId');

      const { data, error } = await dbAdmin.rpc('paid_consume_demo_vault_item', {
        p_demo_item_id: demoItemId,
        p_user_id: req.authUserId!,
      });
      if (error) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'DEMO_VAULT_USE_FAILED' });
    }
  });

  // Cloud save/load/clear for Demo Battle progress
  router.get('/demo/save', requireAuth, async (req: AuthedRequest, res) => {
    const db = getAuthedDb(req);
    if (!db) {
      res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
      return;
    }
    const { data, error } = await db
      .from('paid_demo_saves')
      .select('match_state, updated_at')
      .eq('user_id', req.authUserId!)
      .maybeSingle();
    if (error) {
      if (isSchemaMissingError(error)) {
        res.json({ matchState: null, updatedAt: null });
        return;
      }
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({
      matchState: data?.match_state ?? null,
      updatedAt: data?.updated_at ?? null,
    });
  });

  router.put('/demo/save', requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const matchState = body.matchState as Record<string, unknown> | undefined;
      if (!matchState || typeof matchState !== 'object' || matchState.mode !== 'demo') {
        res.status(400).json({ error: 'INVALID_DEMO_SAVE_STATE' });
        return;
      }
      const nowIso = new Date().toISOString();
      const { error } = await dbAdmin.from('paid_demo_saves').upsert({
        user_id: req.authUserId!,
        match_state: matchState,
        updated_at: nowIso,
      });
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({ ok: true, updatedAt: nowIso });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'DEMO_SAVE_FAILED' });
    }
  });

  router.delete('/demo/save', requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    if (!dbAdmin) {
      res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
      return;
    }
    const { error } = await dbAdmin.from('paid_demo_saves').delete().eq('user_id', req.authUserId!);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  // Public donations feed + DB Polygon receiving wallet
  router.get('/donations', optionalAuth, async (_req, res) => {
    const reader = dbAdmin ?? dbPublic;
    const dbTreasury = await fetchDbPolygonTreasuryAddress(reader, cfg.polygonTreasuryAddress);
    if (!reader) {
      res.json({ donations: [], treasuryAddress: dbTreasury ?? '', treasuryConfigured: Boolean(dbTreasury) });
      return;
    }
    const { data, error } = await reader
      .from('paid_donations')
      .select('id, wallet_address, pol_amount, amount_cents, note, created_at')
      .order('created_at', { ascending: false })
      .limit(25);
    if (error) {
      if (isSchemaMissingError(error)) {
        res.json({ donations: [], treasuryAddress: dbTreasury ?? '', treasuryConfigured: Boolean(dbTreasury) });
        return;
      }
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({
      donations: data ?? [],
      treasuryAddress: dbTreasury ?? '',
      treasuryConfigured: Boolean(dbTreasury),
    });
  });

  // Verify on-chain Polygon donation (>= 10 POL) sent to DB-configured treasury wallet
  router.post('/donations/verify', requireServiceRole, optionalAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const okRate = await enforceDbRateLimit(
        res,
        `donate:${req.authUserId ?? getClientIp(req)}`,
        15,
        60,
        'closed',
        'DONATION_RATE_LIMIT_EXCEEDED'
      );
      if (!okRate) return;

      const body = assertPlainObject(req.body);
      const txHash = validateTxHash(body.txHash);
      const fromWallet = validateWalletAddress(body.walletAddress);
      const rawNote = typeof body.note === 'string'
        ? body.note.trim().replace(/[<>"'`&/\\;]/g, '').replace(/\s+/g, ' ').slice(0, 160)
        : '';

      const verified = await verifyPolDonationOnPolygon(cfg, txHash, fromWallet, 1, dbAdmin);
      const polAmountNum = Math.round(Number(verified.polAmount) * 1_000_000) / 1_000_000;

      const { data, error } = await dbAdmin.rpc('paid_record_verified_donation', {
        p_wallet_address: verified.fromWallet,
        p_treasury_address: verified.toTreasury,
        p_chain_id: verified.chainId,
        p_chain_tx_hash: verified.txHash,
        p_pol_wei: verified.polWei,
        p_pol_amount: polAmountNum,
        p_pol_price_usd: verified.polPriceUsd,
        p_amount_cents: verified.amountCents,
        p_block_number: verified.blockNumber,
        p_confirmations: verified.confirmations,
        p_note: rawNote || null,
        p_user_id: req.authUserId ?? null,
      });
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(201).json({
        ...((data as Record<string, unknown>) ?? {}),
        polAmount: verified.polAmount,
        amountCents: verified.amountCents,
        treasuryAddress: verified.toTreasury,
      });
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: err instanceof Error ? err.message : 'DONATION_VERIFICATION_FAILED' });
    }
  });

  router.get('/market/listings', optionalAuth, async (req: AuthedRequest, res) => {
    const db = (req.authAccessToken ? getUserDbClient(req.authAccessToken) : null) ?? dbAdmin ?? dbPublic;
    if (!db) {
      res.status(503).json({ error: 'DATABASE_NOT_CONFIGURED' });
      return;
    }

    const { data, error } = await db
      .from('paid_market_listings')
      .select(
        'id, item_id, seller_id, price_cents, status, created_at, paid_items(serial_code, item_type, title, rarity, metadata), paid_accounts!paid_market_listings_seller_id_fkey(username, role)'
      )
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) {
      res.json({ listings: [], backendNote: error.message });
      return;
    }

    const rows = (data ?? [])
      .filter((row: Record<string, unknown>) => {
        const acct = row.paid_accounts as { role?: string } | null;
        const item = row.paid_items as { item_type?: unknown } | null;
        return (!acct || acct.role === 'player') && isAllowedItemType(item?.item_type);
      })
      .map((row: Record<string, unknown>) => {
        const item = (row.paid_items as {
          serial_code?: string;
          item_type?: PaidItemType;
          title?: string;
          rarity?: 'common' | 'rare' | 'epic' | 'legendary';
          metadata?: Record<string, string | number>;
        } | null) ?? {};
        const seller = (row.paid_accounts as { username?: string } | null) ?? {};
        return {
          id: row.id,
          item_id: row.item_id,
          seller_id: row.seller_id,
          seller_username: seller.username ?? 'Commander',
          price_cents: Number(row.price_cents),
          status: row.status,
          serial_code: item.serial_code ?? '',
          item_type: item.item_type ?? 'token',
          title: item.title || item.serial_code || 'Item',
          rarity: item.rarity ?? 'common',
          metadata: item.metadata ?? {},
        };
      });

    res.json({ listings: rows });
  });

  router.post('/market/list', requirePaidModeEnabled, requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const itemId = validateUuid(body.itemId, 'itemId');
      const priceCents = validatePositiveInt(body.priceCents, 100, 10_000_000, 'priceCents');

      const { data, error } = await dbAdmin.rpc('paid_create_market_listing', {
        p_item_id: itemId,
        p_seller_id: req.authUserId!,
        p_price_cents: priceCents,
      });
      if (error) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.status(201).json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'MARKET_LIST_FAILED' });
    }
  });

  router.post('/market/cancel', requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = assertPlainObject(req.body);
      const listingId = validateUuid(body.listingId, 'listingId');

      const { data, error } = await dbAdmin.rpc('paid_cancel_market_listing', {
        p_listing_id: listingId,
        p_seller_id: req.authUserId!,
      });
      if (error) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'MARKET_CANCEL_FAILED' });
    }
  });

  router.post('/market/buy', requirePaidModeEnabled, requireServiceRole, requireAuth, async (req: AuthedRequest, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const okRate = await enforceDbRateLimit(
        res,
        `mkt_buy:${req.authUserId}`,
        20,
        60,
        'open',
        'MARKET_BUY_RATE_LIMIT_EXCEEDED'
      );
      if (!okRate) return;

      const body = assertPlainObject(req.body);
      const listingId = validateUuid(body.listingId, 'listingId');
      const idempotencyKey = validateIdempotencyKey(
        req.headers['idempotency-key'] ?? body.idempotencyKey
      );

      const { data, error } = await dbAdmin.rpc('paid_buy_market_listing', {
        p_listing_id: listingId,
        p_buyer_id: req.authUserId!,
        p_idempotency_key: idempotencyKey,
      });
      if (error) {
        res.status(409).json({ error: error.message });
        return;
      }
      res.json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: 'MARKET_BUY_FAILED' });
    }
  });

  router.post('/internal/cron/tick', requireCronSecret, async (_req, res) => {
    if (!dbAdmin) {
      res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
      return;
    }
    const { data, error } = await dbAdmin.rpc('paid_process_tournament_lifecycle', {
      p_prize_review_threshold_cents: cfg.prizeReviewThresholdCents,
    });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json(data);
  });

  router.post('/internal/reconcile', requireCronSecret, async (req, res) => {
    try {
      if (!dbAdmin) {
        res.status(503).json({ error: 'SERVER_ADMIN_KEY_REQUIRED' });
        return;
      }
      const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : {};
      const actualTreasuryCents =
        body.actualTreasuryCents !== undefined
          ? validatePositiveInt(body.actualTreasuryCents, 0, 10_000_000_000, 'actualTreasuryCents')
          : await fetchPolygonTreasuryUsdCents(cfg, dbAdmin);
      const { data, error } = await dbAdmin.rpc('paid_reconcile_treasury', {
        p_actual_treasury_cents: actualTreasuryCents,
      });
      if (error) {
        res.status(500).json({ error: error.message });
        return;
      }
      res.json(data);
    } catch (err) {
      if (err instanceof ValidationError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(400).json({ error: err instanceof Error ? err.message : 'RECONCILE_FAILED' });
    }
  });

  return router;
}
