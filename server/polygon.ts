import type { SupabaseClient } from '@supabase/supabase-js';
import { ServerSecurityConfig } from './config';

export interface RpcTransaction {
  hash: string;
  from: string;
  to: string | null;
  value: string; // hex wei
  blockNumber: string | null;
}

export interface RpcReceipt {
  status: string;
  blockNumber: string;
  from?: string;
  to?: string | null;
}

export interface VerifiedPolygonDeposit {
  txHash: string;
  fromWallet: string;
  toTreasury: string;
  polWei: string;
  polAmount: number;
  polPriceUsd: number;
  amountCents: number;
  blockNumber: number;
  confirmations: number;
  chainId: 137;
}

export interface DbPolPriceQuote {
  priceUsd: number;
  updatedAtIso: string;
  source: string;
}

export function convertPolWeiToUsdCents(valueWei: bigint, polPriceUsd: number): number {
  if (valueWei <= 0n) return 0;
  if (!Number.isFinite(polPriceUsd) || polPriceUsd <= 0 || polPriceUsd > 100_000) {
    throw new Error('INVALID_POL_USD_PRICE');
  }
  const priceMicroUsd = BigInt(Math.round(polPriceUsd * 1_000_000));
  if (priceMicroUsd <= 0n) return 0;
  // 1 POL = 10^18 wei; 1 USD = 10^6 microUsd = 100 cents => divide by 10^(18 + 6 - 2) = 10^22
  const centsBigInt = (valueWei * priceMicroUsd) / 10_000_000_000_000_000_000_000n;
  if (centsBigInt <= 0n) return 0;
  if (centsBigInt > 100_000_000n) {
    throw new Error('DEPOSIT_AMOUNT_TOO_LARGE');
  }
  return Number(centsBigInt);
}

export function extractNativePolTransferWei(
  tx: RpcTransaction,
  receipt: RpcReceipt,
  expectedFromWallet: string,
  treasuryWallet: string
): bigint | null {
  if (receipt.status !== '0x1') return null;
  const fromNorm = (tx.from || receipt.from || '').trim().toLowerCase();
  const toNorm = (tx.to || receipt.to || '').trim().toLowerCase();
  if (fromNorm !== expectedFromWallet.trim().toLowerCase()) return null;
  if (toNorm !== treasuryWallet.trim().toLowerCase()) return null;
  if (!tx.value || !/^0x[a-fA-F0-9]+$/.test(tx.value)) return null;
  const wei = BigInt(tx.value);
  if (wei <= 0n) return null;
  return wei;
}

export const MIN_DONATION_POL = 10;
export const MIN_DONATION_WEI = 10n * 10n ** 18n;

export interface VerifiedPolygonDonation {
  txHash: string;
  fromWallet: string;
  toTreasury: string;
  polWei: string;
  polAmount: number;
  polPriceUsd: number | null;
  amountCents: number;
  blockNumber: number;
  confirmations: number;
  chainId: 137;
}

/**
 * Resolves the authoritative Polygon receiving wallet strictly from the database (`paid_treasury_config`).
 * Falls back to optional env override ONLY if configured and DB row is unavailable.
 */
export async function fetchDbPolygonTreasuryAddress(
  db: SupabaseClient | null,
  fallbackAddress = ''
): Promise<string | null> {
  if (db) {
    try {
      const { data, error } = await db
        .from('paid_treasury_config')
        .select('wallet_address, is_active')
        .eq('id', 'polygon_main')
        .eq('is_active', true)
        .maybeSingle();
      if (!error && data && typeof data.wallet_address === 'string') {
        const clean = data.wallet_address.trim().toLowerCase();
        if (/^0x[a-f0-9]{40}$/.test(clean)) {
          return clean;
        }
      }
    } catch {
      // fall through to optional fallback
    }
  }
  const cleanFallback = fallbackAddress.trim().toLowerCase();
  if (/^0x[a-f0-9]{40}$/.test(cleanFallback)) {
    return cleanFallback;
  }
  return null;
}

/**
 * Resolves the authoritative POL/USD price strictly from the database (`paid_exchange_rates`).
 * Returns null if the exchange rate has not been configured in PostgreSQL.
 */
export async function fetchDbPolPriceUsd(
  db: SupabaseClient | null
): Promise<DbPolPriceQuote | null> {
  if (!db) return null;
  try {
    const { data, error } = await db
      .from('paid_exchange_rates')
      .select('price_usd, source, updated_at')
      .eq('id', 'pol_usd')
      .maybeSingle();
    if (!error && data && data.price_usd !== undefined) {
      const parsed = Number(data.price_usd);
      if (Number.isFinite(parsed) && parsed > 0 && parsed <= 100_000) {
        return {
          priceUsd: parsed,
          updatedAtIso: typeof data.updated_at === 'string' ? data.updated_at : new Date().toISOString(),
          source: typeof data.source === 'string' && data.source ? data.source : 'database',
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function jsonRpcCall<T>(rpcUrl: string, method: string, params: unknown[]): Promise<T> {
  const parsed = new URL(rpcUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('INVALID_POLYGON_RPC_URL');
  }
  const resp = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!resp.ok) {
    throw new Error(`POLYGON_RPC_HTTP_${resp.status}`);
  }
  const payload = (await resp.json()) as { result?: T; error?: { message?: string } };
  if (payload.error) {
    throw new Error(payload.error.message || 'POLYGON_RPC_ERROR');
  }
  if (payload.result === undefined || payload.result === null) {
    throw new Error('POLYGON_RPC_EMPTY_RESULT');
  }
  return payload.result;
}

export async function verifyPolDepositOnPolygon(
  cfg: ServerSecurityConfig,
  txHash: string,
  expectedFromWallet: string,
  minConfirmations = 5,
  dbClient: SupabaseClient | null = null,
  overrideDbPriceUsd?: number
): Promise<VerifiedPolygonDeposit> {
  const activeTreasury = await fetchDbPolygonTreasuryAddress(dbClient, cfg.polygonTreasuryAddress);
  if (!cfg.polygonRpcUrl || !activeTreasury) {
    throw new Error('TREASURY_WALLET_NOT_CONFIGURED');
  }

  const priceQuote =
    overrideDbPriceUsd && Number.isFinite(overrideDbPriceUsd) && overrideDbPriceUsd > 0
      ? {
          priceUsd: overrideDbPriceUsd,
          updatedAtIso: new Date().toISOString(),
          source: 'database',
        }
      : await fetchDbPolPriceUsd(dbClient);

  if (!priceQuote || !Number.isFinite(priceQuote.priceUsd) || priceQuote.priceUsd <= 0) {
    throw new Error('POL_PRICE_NOT_CONFIGURED');
  }

  const [tx, receipt, latestBlockHex] = await Promise.all([
    jsonRpcCall<RpcTransaction>(cfg.polygonRpcUrl, 'eth_getTransactionByHash', [txHash]),
    jsonRpcCall<RpcReceipt>(cfg.polygonRpcUrl, 'eth_getTransactionReceipt', [txHash]),
    jsonRpcCall<string>(cfg.polygonRpcUrl, 'eth_blockNumber', []),
  ]);

  if (receipt.status !== '0x1') {
    throw new Error('POLYGON_TX_FAILED_ON_CHAIN');
  }

  const txBlock = Number.parseInt(receipt.blockNumber, 16);
  const latestBlock = Number.parseInt(latestBlockHex, 16);
  if (!Number.isFinite(txBlock) || !Number.isFinite(latestBlock) || txBlock <= 0) {
    throw new Error('INVALID_BLOCK_NUMBER');
  }

  const confirmations = Math.max(0, latestBlock - txBlock + 1);
  if (confirmations < minConfirmations) {
    throw new Error('INSUFFICIENT_CONFIRMATIONS');
  }

  const wei = extractNativePolTransferWei(
    tx,
    receipt,
    expectedFromWallet,
    activeTreasury
  );
  if (wei === null) {
    throw new Error('INVALID_POL_TRANSFER_OR_RECIPIENT');
  }

  const amountCents = convertPolWeiToUsdCents(wei, priceQuote.priceUsd);
  if (amountCents < cfg.depositMinCents) {
    throw new Error('DEPOSIT_BELOW_MINIMUM');
  }

  const polAmount = Number(wei) / 1e18;

  return {
    txHash: txHash.toLowerCase(),
    fromWallet: expectedFromWallet.toLowerCase(),
    toTreasury: activeTreasury,
    polWei: wei.toString(),
    polAmount,
    polPriceUsd: priceQuote.priceUsd,
    amountCents,
    blockNumber: txBlock,
    confirmations,
    chainId: 137,
  };
}

export async function verifyPolDonationOnPolygon(
  cfg: ServerSecurityConfig,
  txHash: string,
  expectedFromWallet: string,
  minConfirmations = 1,
  dbClient: SupabaseClient | null = null
): Promise<VerifiedPolygonDonation> {
  const activeTreasury = await fetchDbPolygonTreasuryAddress(dbClient, cfg.polygonTreasuryAddress);
  if (!cfg.polygonRpcUrl || !activeTreasury) {
    throw new Error('TREASURY_WALLET_NOT_CONFIGURED');
  }

  const [tx, receipt, latestBlockHex, priceQuote] = await Promise.all([
    jsonRpcCall<RpcTransaction>(cfg.polygonRpcUrl, 'eth_getTransactionByHash', [txHash]),
    jsonRpcCall<RpcReceipt>(cfg.polygonRpcUrl, 'eth_getTransactionReceipt', [txHash]),
    jsonRpcCall<string>(cfg.polygonRpcUrl, 'eth_blockNumber', []),
    fetchDbPolPriceUsd(dbClient),
  ]);

  if (receipt.status !== '0x1') {
    throw new Error('POLYGON_TX_FAILED_ON_CHAIN');
  }

  const txBlock = Number.parseInt(receipt.blockNumber, 16);
  const latestBlock = Number.parseInt(latestBlockHex, 16);
  if (!Number.isFinite(txBlock) || !Number.isFinite(latestBlock) || txBlock <= 0) {
    throw new Error('INVALID_BLOCK_NUMBER');
  }

  const confirmations = Math.max(0, latestBlock - txBlock + 1);
  if (confirmations < minConfirmations) {
    throw new Error('INSUFFICIENT_CONFIRMATIONS');
  }

  const wei = extractNativePolTransferWei(tx, receipt, expectedFromWallet, activeTreasury);
  if (wei === null) {
    throw new Error('INVALID_POL_TRANSFER_OR_RECIPIENT');
  }

  if (wei < MIN_DONATION_WEI) {
    throw new Error('DONATION_BELOW_MINIMUM_10_POL');
  }

  const polAmount = Number(wei) / 1e18;
  const polPriceUsd = priceQuote?.priceUsd ?? null;
  const amountCents = polPriceUsd ? convertPolWeiToUsdCents(wei, polPriceUsd) : 0;

  return {
    txHash: txHash.toLowerCase(),
    fromWallet: expectedFromWallet.toLowerCase(),
    toTreasury: activeTreasury,
    polWei: wei.toString(),
    polAmount,
    polPriceUsd,
    amountCents,
    blockNumber: txBlock,
    confirmations,
    chainId: 137,
  };
}

export async function fetchPolygonTreasuryUsdCents(
  cfg: ServerSecurityConfig,
  dbClient: SupabaseClient | null
): Promise<number> {
  const activeTreasury = await fetchDbPolygonTreasuryAddress(dbClient, cfg.polygonTreasuryAddress);
  if (!cfg.polygonRpcUrl || !activeTreasury) {
    throw new Error('POLYGON_TREASURY_NOT_CONFIGURED');
  }
  const priceQuote = await fetchDbPolPriceUsd(dbClient);
  if (!priceQuote || !Number.isFinite(priceQuote.priceUsd) || priceQuote.priceUsd <= 0) {
    throw new Error('POL_PRICE_NOT_CONFIGURED');
  }
  const balanceHex = await jsonRpcCall<string>(cfg.polygonRpcUrl, 'eth_getBalance', [
    activeTreasury,
    'latest',
  ]);
  if (!/^0x[a-fA-F0-9]+$/.test(balanceHex)) {
    throw new Error('INVALID_TREASURY_BALANCE_HEX');
  }
  const wei = BigInt(balanceHex);
  if (wei <= 0n) return 0;
  const priceMicroUsd = BigInt(Math.round(priceQuote.priceUsd * 1_000_000));
  const centsBigInt = (wei * priceMicroUsd) / 10_000_000_000_000_000_000_000n;
  if (centsBigInt > 10_000_000_000n) {
    return 10_000_000_000;
  }
  return Number(centsBigInt);
}
