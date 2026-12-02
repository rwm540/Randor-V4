import express from 'express';
import { createPaidApiRouter } from './apiRouter';
import { loadServerSecurityConfig, ServerSecurityConfig } from './config';

export function buildSecurityHeaders(cfg: ServerSecurityConfig, isProd: boolean): Record<string, string> {
  const supabaseOrigin = (() => {
    try {
      return cfg.supabaseUrl ? new URL(cfg.supabaseUrl).origin : '';
    } catch {
      return '';
    }
  })();

  const scriptSrc = isProd ? "script-src 'self'" : "script-src 'self' 'unsafe-inline'";
  const connectSources = [
    "'self'",
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com',
    'https://polygon-rpc.com',
    'https://polygon-bor-rpc.publicnode.com',
    'https://api.coingecko.com',
    'https://api.coinbase.com',
    'wss://relay.walletconnect.com',
    'wss://relay.walletconnect.org',
    'https://explorer-api.walletconnect.com',
    'https://rpc.walletconnect.com',
    'https://rpc.walletconnect.org',
    'https://verify.walletconnect.com',
    'https://verify.walletconnect.org',
    'https://*.supabase.co',
    'wss://*.supabase.co',
  ];
  if (!isProd) {
    connectSources.push('ws://localhost:*', 'ws://127.0.0.1:*');
  }
  if (
    supabaseOrigin &&
    !supabaseOrigin.endsWith('.supabase.co') &&
    !connectSources.includes(supabaseOrigin)
  ) {
    connectSources.push(supabaseOrigin);
    connectSources.push(supabaseOrigin.replace(/^https:/, 'wss:'));
  }

  const cspHeader = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://explorer-api.walletconnect.com",
    "media-src 'self' data: blob:",
    `connect-src ${connectSources.join(' ')}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Content-Security-Policy': cspHeader,
  };
  if (isProd) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}

export function createApp(cfg: ServerSecurityConfig = loadServerSecurityConfig()): express.Express {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  const securityHeaders = buildSecurityHeaders(cfg, isProd);
  app.use((_req, res, next) => {
    for (const [header, value] of Object.entries(securityHeaders)) {
      res.setHeader(header, value);
    }
    next();
  });

  app.use('/api/paid', createPaidApiRouter(cfg));

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API_ROUTE_NOT_FOUND' });
  });

  return app;
}
