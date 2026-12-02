import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import express from 'express';
import { createInitialMatchState, stepSimulation } from '../src/game/rtsEngine';
import { createApp, buildSecurityHeaders } from './app';
import { createPaidApiRouter } from './apiRouter';
import {
  getSafePublicChainSummary,
  loadServerSecurityConfig,
} from './config';
import { PaidDomainService } from './paidEngine';
import { convertPolWeiToUsdCents, extractNativePolTransferWei, MIN_DONATION_WEI } from './polygon';
import { DbRateLimiter, SlidingWindowRateLimiter } from './rateLimit';
import {
  assertNoDemoContamination,
  assertNoUnsafeKeysOrOperators,
  MAX_COMMAND_LOG_BYTES,
  ValidationError,
} from './validation';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const USER_A = '22222222-2222-4222-8222-222222222222';
const USER_B = '33333333-3333-4333-8333-333333333333';
const WALLET_A = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const WALLET_B = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const TEST_TREASURY_ADDRESS = '0x1111111111111111111111111111111111111111';
const TEST_TREASURY_CHECKSUM = '0x1111111111111111111111111111111111111111';

test('append-only ledger blocks modification, prevents overdraft, and is idempotent', () => {
  const svc = new PaidDomainService();
  svc.registerAccount(USER_A, WALLET_A, 'PlayerA');

  // Below $1 minimum deposit rejected
  assert.throws(
    () => svc.creditVerifiedDeposit(USER_A, `0x${'1'.repeat(64)}`, 99),
    (e: unknown) => e instanceof ValidationError && e.code === 'INVALID_INTEGER_RANGE'
  );

  // Valid $50 deposit credited once even if retried with same txHash
  const txHash = `0x${'a'.repeat(64)}`;
  svc.creditVerifiedDeposit(USER_A, txHash, 5000);
  svc.creditVerifiedDeposit(USER_A, txHash, 5000);
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, 5000);
  assert.equal(svc.getLedgerSnapshot().length, 1);

  // Overdraft blocked
  assert.throws(
    () => svc.applyLedgerEntry(USER_A, 'market_buy_debit', -5001, 'test', '1', 'overdraft-1'),
    (e: unknown) => e instanceof ValidationError && e.code === 'INSUFFICIENT_BALANCE'
  );

  // Ledger row cannot be mutated or deleted
  assert.throws(
    () => svc.mutateLedgerForbidden(),
    (e: unknown) => e instanceof ValidationError && e.code === 'LEDGER_IMMUTABLE_APPEND_ONLY'
  );
  const row = svc.getLedgerSnapshot()[0];
  assert.equal(Object.isFrozen(row), true);
});

test('treasury reconciliation raises critical alert when user liabilities exceed treasury balance', () => {
  const svc = new PaidDomainService();
  svc.registerAccount(USER_A, WALLET_A, 'PlayerA');
  svc.registerAccount(USER_B, WALLET_B, 'PlayerB');

  svc.creditVerifiedDeposit(USER_A, `0x${'1'.repeat(64)}`, 10000);
  svc.creditVerifiedDeposit(USER_B, `0x${'2'.repeat(64)}`, 5000);

  const healthy = svc.reconcileTreasury(15000);
  assert.equal(healthy.alertTriggered, false);
  assert.equal(healthy.deltaCents, 0);

  const deficit = svc.reconcileTreasury(14000);
  assert.equal(deficit.alertTriggered, true);
  assert.equal(deficit.deltaCents, -1000);
  assert.equal(svc.auditAlerts.length, 1);
  assert.equal(svc.auditAlerts[0].eventType, 'TREASURY_RECONCILIATION_DEFICIT');
});

test('withdrawals enforce $5 min, $2000 daily cap, near-limit manual review + 6h delay, and idempotency', () => {
  const svc = new PaidDomainService();
  svc.registerAccount(USER_A, WALLET_A, 'PlayerA');
  svc.creditVerifiedDeposit(USER_A, `0x${'3'.repeat(64)}`, 500_000); // $5,000

  const t0 = Date.UTC(2026, 10, 30, 12, 0, 0);

  // < $5 rejected
  assert.throws(
    () => svc.requestWithdrawal(USER_A, WALLET_A, 499, 137, 'wd-too-small', t0),
    (e: unknown) => e instanceof ValidationError && e.code === 'INVALID_INTEGER_RANGE'
  );

  // Exactly $5 succeeds
  const wMin = svc.requestWithdrawal(USER_A, WALLET_A, 500, 137, 'wd-min-500', t0);
  assert.equal(wMin.status, 'queued');

  // $200 normal withdrawal queues immediately
  const w1 = svc.requestWithdrawal(USER_A, WALLET_A, 20_000, 137, 'wd-key-0001', t0 + 10);
  assert.equal(w1.status, 'queued');
  assert.equal(w1.reviewRequired, false);

  // Duplicate concurrent request with same idempotency key returns same withdrawal without double debit
  const w1Dup = svc.requestWithdrawal(USER_A, WALLET_A, 20_000, 137, 'wd-key-0001', t0 + 100);
  assert.equal(w1Dup.id, w1.id);
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, 479_500);

  // Near daily limit ($1,650 -> total $1,855/2000) triggers manual review + 6h delay
  const w2 = svc.requestWithdrawal(USER_A, WALLET_A, 165_000, 137, 'wd-key-0002', t0 + 1000);
  assert.equal(w2.status, 'pending_manual_review');
  assert.equal(w2.reviewRequired, true);
  assert.equal(w2.availableAfterMs, t0 + 1000 + 6 * 60 * 60 * 1000);

  // Exceeding $2,000 daily limit ($200 -> total $2,055) is blocked server-side
  assert.throws(
    () => svc.requestWithdrawal(USER_A, WALLET_A, 20_000, 137, 'wd-key-0003', t0 + 2000),
    (e: unknown) => e instanceof ValidationError && e.code === 'DAILY_WITHDRAWAL_LIMIT_EXCEEDED'
  );
});

test('dynamic tournaments validate DB bounds, block post-start edits, refund once on shortage, settle idempotently, and flag errors for review', () => {
  const svc = new PaidDomainService();
  svc.registerAccount(ADMIN_ID, '0xdddddddddddddddddddddddddddddddddddddddd', 'Admin', 'admin');
  svc.registerAccount(USER_A, WALLET_A, 'PlayerA');
  svc.registerAccount(USER_B, WALLET_B, 'PlayerB');

  svc.creditVerifiedDeposit(USER_A, `0x${'4'.repeat(64)}`, 10_000);
  svc.creditVerifiedDeposit(USER_B, `0x${'5'.repeat(64)}`, 10_000);

  const base = Date.UTC(2026, 10, 30, 12, 0, 0);
  const hour = 60 * 60 * 1000;

  // Reject invalid entry fee (> $5,000), duration < 4h, and duration > 30 days
  assert.throws(() =>
    svc.createTournament(ADMIN_ID, {
      title: 'Overpriced Cup',
      entryFeeCents: 500_100,
      registrationStartsAtMs: base - 4 * hour,
      registrationClosesAtMs: base + hour,
      startsAtMs: base + hour,
      endsAtMs: base + 5 * hour,
      minParticipants: 2,
      maxParticipants: 100,
      maxWinners: 2,
      prizeSplitBps: [7000, 3000],
    })
  );
  assert.throws(() =>
    svc.createTournament(ADMIN_ID, {
      title: 'Too Short Cup',
      entryFeeCents: 1000,
      registrationStartsAtMs: base,
      registrationClosesAtMs: base + 4 * hour,
      startsAtMs: base + 4 * hour,
      endsAtMs: base + 6 * hour,
      minParticipants: 2,
      maxParticipants: 100,
      maxWinners: 2,
      prizeSplitBps: [7000, 3000],
    })
  );
  assert.throws(() =>
    svc.createTournament(ADMIN_ID, {
      title: '31 Day Marathon',
      entryFeeCents: 1000,
      registrationStartsAtMs: base - 4 * hour,
      registrationClosesAtMs: base + hour,
      startsAtMs: base + hour,
      endsAtMs: base + hour + 31 * 24 * hour,
      minParticipants: 2,
      maxParticipants: 100,
      maxWinners: 2,
      prizeSplitBps: [7000, 3000],
    })
  );

  // Case 1: Under-subscribed tournament automatically refunds exactly once
  const tRefund = svc.createTournament(ADMIN_ID, {
    title: 'Small Skirmish',
    entryFeeCents: 1000,
    registrationStartsAtMs: base - 4 * hour,
    registrationClosesAtMs: base + hour,
    startsAtMs: base + hour,
    endsAtMs: base + 6 * hour,
    minParticipants: 2,
    maxParticipants: 16,
    maxWinners: 1,
    prizeSplitBps: [10000],
  });
  svc.enterTournament(tRefund.id, USER_A, base + 1000);
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, 9000);

  // Scheduler ticks twice past registrationClosesAtMs -> refunded exactly once
  svc.processTournamentLifecycle(base + hour + 1);
  svc.processTournamentLifecycle(base + hour + 2);
  assert.equal(svc.tournaments.get(tRefund.id)!.status, 'cancelled_refunded');
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, 10000);

  // Case 2: Successful tournament locks parameters after start and settles idempotently
  const tMain = svc.createTournament(ADMIN_ID, {
    title: 'Grand Arena',
    entryFeeCents: 2000,
    registrationStartsAtMs: base - 4 * hour,
    registrationClosesAtMs: base + hour,
    startsAtMs: base + hour,
    endsAtMs: base + 6 * hour,
    minParticipants: 2,
    maxParticipants: 16,
    maxWinners: 2,
    prizeSplitBps: [7000, 3000],
  });

  // Pre-start admin update succeeds; non-admin fails
  assert.throws(
    () => svc.updateTournamentParameters(USER_A, tMain.id, { entryFeeCents: 2500 }, base + 500),
    (e: unknown) => e instanceof ValidationError && e.code === 'FORBIDDEN_ADMIN_ONLY'
  );
  svc.updateTournamentParameters(ADMIN_ID, tMain.id, { entryFeeCents: 2500 }, base + 500);

  svc.enterTournament(tMain.id, USER_A, base + 1000);
  svc.enterTournament(tMain.id, USER_B, base + 1200);

  // After startsAt, even admin cannot edit rules
  svc.processTournamentLifecycle(base + hour + 10);
  assert.equal(svc.tournaments.get(tMain.id)!.status, 'active');
  assert.throws(
    () => svc.updateTournamentParameters(ADMIN_ID, tMain.id, { entryFeeCents: 3000 }, base + hour + 20),
    (e: unknown) => e instanceof ValidationError && e.code === 'TOURNAMENT_PARAMETERS_LOCKED_AFTER_START'
  );

  svc.recordServerVerifiedResult(tMain.id, USER_A, 950, base + 2 * hour);
  svc.recordServerVerifiedResult(tMain.id, USER_B, 720, base + 2 * hour);

  // Run settlement twice -> payouts happen once ($50 pool -> 70% = $35, 30% = $15)
  svc.processTournamentLifecycle(base + 6 * hour + 1);
  svc.processTournamentLifecycle(base + 6 * hour + 2);
  assert.equal(svc.tournaments.get(tMain.id)!.status, 'completed');
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, 7500 + 3500);
  assert.equal(svc.accounts.get(USER_B)!.balanceCents, 7500 + 1500);

  // Case 3: Missing verified results at settlement moves to needs_review + alert with zero partial payouts
  const tErr = svc.createTournament(ADMIN_ID, {
    title: 'Faulty Cup',
    entryFeeCents: 1000,
    registrationStartsAtMs: base,
    registrationClosesAtMs: base + 10 * hour,
    startsAtMs: base + 10 * hour,
    endsAtMs: base + 15 * hour,
    minParticipants: 2,
    maxParticipants: 10,
    maxWinners: 1,
    prizeSplitBps: [10000],
  });
  svc.enterTournament(tErr.id, USER_A, base + 1000);
  svc.enterTournament(tErr.id, USER_B, base + 1200);
  svc.processTournamentLifecycle(base + 10 * hour + 1);
  const resErr = svc.processTournamentLifecycle(base + 15 * hour + 1);
  assert.equal(resErr.flaggedForReview, 1);
  assert.equal(svc.tournaments.get(tErr.id)!.status, 'needs_review');
  assert.equal(svc.tournamentAlerts.length, 1);
});

test('competitive vault starts at 0 items and P2P market prevents double-selling', () => {
  const svc = new PaidDomainService();
  svc.registerAccount(ADMIN_ID, '0xdddddddddddddddddddddddddddddddddddddddd', 'Admin', 'admin');
  svc.registerAccount(USER_A, WALLET_A, 'Seller');
  svc.registerAccount(USER_B, WALLET_B, 'Buyer1');
  const USER_C = '44444444-4444-4444-8444-444444444444';
  svc.registerAccount(USER_C, '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee', 'Buyer2');

  // New accounts start strictly with 0 vault items and $0 USD
  assert.equal(svc.getUserItems(USER_A).length, 0);
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, 0);

  svc.creditVerifiedDeposit(USER_B, `0x${'6'.repeat(64)}`, 5000);
  svc.creditVerifiedDeposit(USER_C, `0x${'7'.repeat(64)}`, 5000);

  const item = svc.mintPaidItem(ADMIN_ID, USER_A, 'RANDOR-MISSILE-01', 'missile', 'legendary', 'Competitive Missile');
  const tankItem = svc.mintPaidItem(ADMIN_ID, USER_A, 'RANDOR-TANK-01', 'tank', 'epic', 'Competitive Tank');
  assert.ok(tankItem.itemType === 'tank');

  assert.throws(() => svc.mintPaidItem(USER_A, USER_A, 'FAKE-ITEM-001', 'troops', 'epic'));
  assert.throws(() => svc.mintPaidItem(ADMIN_ID, USER_A, 'RANDOR-MISSILE-01', 'missile', 'legendary'));

  // Non-player admin cannot list on player-only P2P market
  const adminItem = svc.mintPaidItem(ADMIN_ID, ADMIN_ID, 'ADMIN-TOKEN-01', 'token', 'legendary', 'Admin Token');
  assert.throws(
    () => svc.createMarketListing(ADMIN_ID, adminItem.id, 1500),
    (e: unknown) => e instanceof ValidationError && e.code === 'P2P_PLAYERS_ONLY'
  );

  const listing = svc.createMarketListing(USER_A, item.id, 1500);
  // Cannot list same item twice
  assert.throws(() => svc.createMarketListing(USER_A, item.id, 1800));

  // Buyer1 succeeds; Buyer2 is blocked from double-buying
  svc.buyMarketListing(listing.id, USER_B, 'buy-key-1111');
  assert.throws(
    () => svc.buyMarketListing(listing.id, USER_C, 'buy-key-2222'),
    (e: unknown) => e instanceof ValidationError && e.code === 'LISTING_NOT_OPEN'
  );
  assert.equal(svc.items.get(item.id)!.ownerId, USER_B);
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, 1500);
  assert.equal(svc.accounts.get(USER_B)!.balanceCents, 3500);
  assert.equal(svc.accounts.get(USER_C)!.balanceCents, 5000);
});

test('Polygon native POL transfer verifier targets DB/configured treasury strictly and converts live POL to USD cents', () => {
  // 50 POL transferred directly from WALLET_A to configured treasury
  const fiftyPolWeiHex = `0x${(50n * 10n ** 18n).toString(16)}`;
  const validWei = extractNativePolTransferWei(
    {
      hash: `0x${'a'.repeat(64)}`,
      from: WALLET_A,
      to: TEST_TREASURY_CHECKSUM,
      value: fiftyPolWeiHex,
      blockNumber: '0x1234',
    },
    { status: '0x1', blockNumber: '0x1234' },
    WALLET_A,
    TEST_TREASURY_ADDRESS
  );
  assert.equal(validWei, 50n * 10n ** 18n);

  // Wrong destination treasury returns null
  const wrongDest = extractNativePolTransferWei(
    {
      hash: `0x${'b'.repeat(64)}`,
      from: WALLET_A,
      to: WALLET_B,
      value: fiftyPolWeiHex,
      blockNumber: '0x1234',
    },
    { status: '0x1', blockNumber: '0x1234' },
    WALLET_A,
    TEST_TREASURY_ADDRESS
  );
  assert.equal(wrongDest, null);

  // 50 POL at $0.42/POL = $21.00 = 2100 cents
  assert.equal(convertPolWeiToUsdCents(50n * 10n ** 18n, 0.42), 2100);
  assert.equal(MIN_DONATION_WEI, 10n * 10n ** 18n);

  // Unconfigured default has NO hardcoded treasury address
  const emptyCfg = loadServerSecurityConfig({});
  const emptySummary = getSafePublicChainSummary(emptyCfg);
  assert.equal(emptySummary.treasuryAddress, '');
  assert.equal(emptySummary.treasuryConfigured, false);

  const secretKey = `0x${'f'.repeat(64)}`;
  const cfg = loadServerSecurityConfig({
    POLYGON_PAYOUT_SIGNER_PRIVATE_KEY: secretKey,
  });
  const summary = getSafePublicChainSummary(cfg, TEST_TREASURY_CHECKSUM);
  assert.equal(summary.chainId, 137);
  assert.equal(summary.nativeCurrency, 'POL');
  assert.equal(summary.isTestnet, false);
  assert.equal(summary.treasuryAddress, TEST_TREASURY_CHECKSUM);
  assert.equal(summary.treasuryConfigured, true);
  assert.equal(summary.payoutSignerConfigured, true);
  assert.equal(JSON.stringify(summary).includes(secretKey), false);
});

test('Demo vs Paid Isolation & Live HTTP API enforce Polygon Mainnet (137), zero preview mode, and strict auth', async () => {
  // 1. Tamper client-side Demo simulation state wildly
  const demoMatch = createInitialMatchState('playing', 'demo', 'TamperUser', 3);
  demoMatch.factionDollars.player = 999_999_999;
  demoMatch.factionResources.player = { water: 999999, wheat: 999999, wood: 999999, stone: 999999 };
  stepSimulation(demoMatch, 0.05);

  const svc = new PaidDomainService();
  svc.registerAccount(USER_A, WALLET_A, 'RealPaidUser');
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, 0);

  // 2. Direct validator rejects any demo fields or client-side balances/scores
  assert.throws(
    () => assertNoDemoContamination({ mode: 'demo', gameDollars: demoMatch.factionDollars.player }),
    (e: unknown) => e instanceof ValidationError && e.code === 'DEMO_PAID_ISOLATION_VIOLATION'
  );
  assert.throws(
    () => assertNoDemoContamination({ itemId: 'demo_tank_skin', clientScore: 99999 }),
    (e: unknown) => e instanceof ValidationError && e.code === 'DEMO_PAID_ISOLATION_VIOLATION'
  );
  assert.throws(
    () => assertNoUnsafeKeysOrOperators({ walletAddress: { $gt: '' } }),
    (e: unknown) => e instanceof ValidationError && e.code === 'FORBIDDEN_KEY_OR_OPERATOR'
  );

  // 3. HTTP Express Router integration check (CORS, Rate Limit, Demo Isolation, Secret Redaction, Zero Preview Faucet)
  const app = express();
  app.use(express.json());
  const cfg = loadServerSecurityConfig({
    ALLOWED_ORIGINS: 'https://randor.example',
    POLYGON_PAYOUT_SIGNER_PRIVATE_KEY: `0x${'9'.repeat(64)}`,
  });
  app.use('/api/paid', createPaidApiRouter(cfg));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Blocked disallowed origin CORS
    const badOriginRes = await fetch(`${baseUrl}/api/paid/health`, {
      headers: { Origin: 'https://evil-attacker.example' },
    });
    assert.equal(badOriginRes.status, 403);

    // Demo payload rejected at API boundary even before auth
    const demoInjectRes = await fetch(`${baseUrl}/api/paid/withdrawals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-game-mode': 'demo' },
      body: JSON.stringify({ gameDollars: 999999 }),
    });
    assert.equal(demoInjectRes.status, 403);

    // Health endpoint never exposes secrets and runs with previewMode: false on Polygon Mainnet 137
    const healthRes = await fetch(`${baseUrl}/api/paid/health`, {
      headers: { Origin: 'https://randor.example' },
    });
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as {
      previewMode: boolean;
      chain: { chainId: number; nativeCurrency: string; treasuryAddress: string; treasuryConfigured: boolean };
    };
    assert.equal(healthJson.previewMode, false);
    assert.equal(healthJson.chain.chainId, 137);
    assert.equal(healthJson.chain.nativeCurrency, 'POL');
    assert.equal(healthJson.chain.treasuryAddress, '');
    assert.equal(healthJson.chain.treasuryConfigured, false);
    assert.equal(JSON.stringify(healthJson).includes('999999'), false);

    // Preview faucet route is completely gone (404)
    const faucetGone = await fetch(`${baseUrl}/api/paid/preview/faucet`, {
      method: 'POST',
      headers: { Origin: 'https://randor.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountCents: 10000 }),
    });
    assert.equal(faucetGone.status, 404);

    // Protected endpoints enforce 401 without bearer token
    const walletUnauthed = await fetch(`${baseUrl}/api/paid/wallet`, {
      headers: { Origin: 'https://randor.example' },
    });
    assert.equal(walletUnauthed.status, 401);

    const itemsUnauthed = await fetch(`${baseUrl}/api/paid/items`, {
      headers: { Origin: 'https://randor.example' },
    });
    assert.equal(itemsUnauthed.status, 401);

  // Public endpoints start strictly empty/unconfigured when DB has no rows (zero defaults)
    const emptyTournRes = await fetch(`${baseUrl}/api/paid/tournaments`, {
      headers: { Origin: 'https://randor.example' },
    });
    assert.equal(emptyTournRes.status, 200);
    const emptyTournJson = (await emptyTournRes.json()) as { tournaments: unknown[] };
    assert.equal(emptyTournJson.tournaments.length, 0);

    const emptyCatalogRes = await fetch(`${baseUrl}/api/paid/system-market`, {
      headers: { Origin: 'https://randor.example' },
    });
    assert.equal(emptyCatalogRes.status, 200);
    const emptyCatalogJson = (await emptyCatalogRes.json()) as { catalog: unknown[] };
    assert.equal(emptyCatalogJson.catalog.length, 0);

    const emptyPolRes = await fetch(`${baseUrl}/api/paid/pol-price`, {
      headers: { Origin: 'https://randor.example' },
    });
    assert.equal(emptyPolRes.status, 200);
    const emptyPolJson = (await emptyPolRes.json()) as { polUsdPrice: number | null; configured?: boolean };
    assert.equal(emptyPolJson.polUsdPrice, null);
    assert.equal(emptyPolJson.configured, false);

    // Rate limiter blocks burst above limit
    const rl = new SlidingWindowRateLimiter();
    for (let i = 0; i < 5; i++) {
      assert.equal(rl.check('u1', 5, 60_000, 1000).allowed, true);
    }
    assert.equal(rl.check('u1', 5, 60_000, 1001).allowed, false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Query.sql defines DB treasury, fixed 11-slot System Market sync, Demo Vault, Demo Saves, Donations (>=10 POL), and zero hardcoded treasury', () => {
  const rawSql = fs.readFileSync(path.resolve(process.cwd(), 'Query.sql'), 'utf8');
  const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'supabase/schema.sql'), 'utf8');
  assert.equal(rawSql, schemaSql);
  const sqlNoComments = rawSql.replace(/--.*$/gm, '').toLowerCase();
  assert.equal(sqlNoComments.includes('insert into public.paid_tournaments'), false);
  assert.equal(sqlNoComments.includes('insert into public.paid_exchange_rates'), false);
  // Ensure old hardcoded wallet address is completely removed from SQL
  assert.equal(sqlNoComments.includes('0x4ac20e65782c90ec'), false);
  // Required tables & RPCs
  assert.equal(sqlNoComments.includes('create table if not exists public.paid_treasury_config'), true);
  assert.equal(sqlNoComments.includes('create table if not exists public.paid_system_catalog'), true);
  assert.equal(sqlNoComments.includes('create table if not exists public.paid_tournaments'), true);
  assert.equal(sqlNoComments.includes('create table if not exists public.paid_demo_vault_items'), true);
  assert.equal(sqlNoComments.includes('create table if not exists public.paid_demo_saves'), true);
  assert.equal(sqlNoComments.includes('create table if not exists public.paid_donations'), true);
  assert.equal(sqlNoComments.includes('paid_burn_item_for_demo'), true);
  assert.equal(sqlNoComments.includes('paid_consume_demo_vault_item'), true);
  assert.equal(sqlNoComments.includes('paid_record_verified_donation'), true);
  // All 11 fixed Vault slots exist in paid_system_catalog seed
  const fixedSlots = [
    'missile_1', 'missile_2', 'missile_3', 'tank',
    'rifle_scout', 'rifle_square', 'rifle_diamond', 'rifle_elite',
    'flag_bearer', 'bomber', 'token',
  ];
  for (const slot of fixedSlots) {
    assert.equal(sqlNoComments.includes(`'${slot}'`), true, `Expected fixed slot ${slot} in Query.sql`);
  }
});

test('DB POL/USD rate, System Market purchases to Vault, winner-free vs loser-paid re-entry, Vault deployment, and match save/restore', () => {
  const svc = new PaidDomainService();
  svc.registerAccount(ADMIN_ID, '0xdddddddddddddddddddddddddddddddddddddddd', 'Admin', 'admin');
  svc.registerAccount(USER_A, WALLET_A, 'WinnerPlayer');
  svc.registerAccount(USER_B, WALLET_B, 'LoserPlayer');

  svc.creditVerifiedDeposit(USER_A, `0x${'c'.repeat(64)}`, 10_000); // $100
  svc.creditVerifiedDeposit(USER_B, `0x${'d'.repeat(64)}`, 10_000); // $100

  // 0. Zero default POL rate, System Market items, or tournaments initially
  assert.equal(svc.getPolRateQuote(), null);
  assert.equal(svc.getSystemCatalog().length, 0);
  assert.equal(svc.tournaments.size, 0);

  // 1. DB POL/USD pricing controlled by admin
  assert.throws(() => svc.setPolUsdPrice(USER_A, 0.75));
  svc.setPolUsdPrice(ADMIN_ID, 0.85, 1_700_000_000_000);
  const quote = svc.getPolRateQuote();
  assert.ok(quote);
  assert.equal(quote.priceUsd, 0.85);
  assert.equal(quote.source, 'database');

  // 2. DB-configured System Market item purchase deducts wallet & puts item directly in player Vault
  assert.throws(() => svc.upsertSystemCatalogItem(USER_A, {
    id: 'sys_tank',
    slotId: 'tank',
    itemType: 'tank',
    title: 'Heavy Tank',
    rarity: 'epic',
    priceCents: 1200,
    metadata: { unitKind: 'tank', quantity: 1 },
    isActive: true,
    sortOrder: 1,
  }));
  svc.upsertSystemCatalogItem(ADMIN_ID, {
    id: 'sys_tank',
    slotId: 'tank',
    itemType: 'tank',
    title: 'Heavy Tank',
    rarity: 'epic',
    priceCents: 1200,
    metadata: { unitKind: 'tank', quantity: 1 },
    isActive: true,
    sortOrder: 1,
  });
  const tankBought = svc.buySystemItem(USER_A, 'sys_tank', 'sys-buy-tank-1');
  assert.equal(tankBought.item.itemType, 'tank');
  assert.equal(tankBought.balanceCents, 10_000 - 1200);
  assert.equal(svc.getUserItems(USER_A).length, 1);

  // 3. Timed tournament with DB re-entry fee
  const base = Date.UTC(2026, 10, 30, 12, 0, 0);
  const hour = 60 * 60 * 1000;
  const cup = svc.createTournament(ADMIN_ID, {
    title: 'Timed Vault Cup',
    entryFeeCents: 1000,
    reentryFeeCents: 750,
    registrationStartsAtMs: base,
    registrationClosesAtMs: base + 4 * hour,
    startsAtMs: base + 4 * hour,
    endsAtMs: base + 12 * hour,
    minParticipants: 2,
    maxParticipants: 100,
    maxWinners: 2,
    prizeSplitBps: [7000, 3000],
  });

  svc.enterOrReplayTournament(cup.id, USER_A, 'entry-win-0001', base + 1000);
  svc.enterOrReplayTournament(cup.id, USER_B, 'entry-lose-0001', base + 1200);
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, 8800 - 1000);
  assert.equal(svc.accounts.get(USER_B)!.balanceCents, 9000);

  // 4. Auto-save & restore unfinished match state on disconnect
  svc.saveTournamentMatch(cup.id, USER_A, { elapsed: 120, factionDollars: { player: 4500 } }, base + 5 * hour);
  const loaded = svc.loadTournamentMatch(cup.id, USER_A);
  assert.ok(loaded);
  assert.equal((loaded.matchState.factionDollars as { player: number }).player, 4500);

  // 5. Consume Vault tank inside active tournament match
  const consumed = svc.consumeVaultItemForTournament(USER_A, tankBought.item.id, cup.id);
  assert.equal(consumed.itemType, 'tank');
  assert.equal(svc.getUserItems(USER_A).length, 0);

  // 6. Match outcome: BOTH winner & loser keep units/tanks/missiles/coins in Vault
  const winRes = svc.recordMatchOutcome(
    cup.id,
    USER_A,
    'won',
    {
      units: [{ unitKind: 'tank', count: 1 }, { unitKind: 'rifle_elite', count: 2 }],
      missiles: [{ missileKind: 'missile_1', count: 1 }],
      coinsAmount: 15000,
    },
    1800,
    base + 6 * hour
  );
  assert.equal(winRes.freeReentry, true);
  assert.equal(winRes.savedItemsCount, 5); // 1 tank + 2 troops + 1 missile + 1 coin token
  assert.equal(svc.getUserItems(USER_A).length, 5);

  const loseRes = svc.recordMatchOutcome(
    cup.id,
    USER_B,
    'lost',
    {
      units: [{ unitKind: 'rifle_square', count: 1 }],
      missiles: [{ missileKind: 'missile_2', count: 1 }],
      coinsAmount: 3200,
    },
    450,
    base + 6 * hour
  );
  assert.equal(loseRes.freeReentry, false);
  assert.equal(loseRes.savedItemsCount, 3); // 1 troop + 1 missile + 1 coin token
  assert.equal(svc.getUserItems(USER_B).length, 3);

  // 7. Winner replays for FREE ($0); Loser must pay DB reentryFeeCents (750)
  const winnerBalanceBefore = svc.accounts.get(USER_A)!.balanceCents;
  const winnerReplay = svc.enterOrReplayTournament(cup.id, USER_A, 'replay-win-0001', base + 6 * hour + 1000);
  assert.equal(winnerReplay.freeReentry, true);
  assert.equal(winnerReplay.chargedCents, 0);
  assert.equal(svc.accounts.get(USER_A)!.balanceCents, winnerBalanceBefore);

  const loserBalanceBefore = svc.accounts.get(USER_B)!.balanceCents;
  const loserReplay = svc.enterOrReplayTournament(cup.id, USER_B, 'replay-lose-0001', base + 6 * hour + 1000);
  assert.equal(loserReplay.freeReentry, false);
  assert.equal(loserReplay.chargedCents, 750);
  assert.equal(svc.accounts.get(USER_B)!.balanceCents, loserBalanceBefore - 750);
});

test('production config refuses startup without mandatory SESSION_HMAC_SECRET, SUPABASE_SERVICE_ROLE_KEY, and CRON_SECRET', () => {
  const validProdEnv: NodeJS.ProcessEnv = {
    NODE_ENV: 'production',
    SESSION_HMAC_SECRET: 's'.repeat(32),
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-secret-value',
    CRON_SECRET: 'c'.repeat(24),
  };

  const okCfg = loadServerSecurityConfig(validProdEnv);
  assert.equal(okCfg.sessionHmacSecret, 's'.repeat(32));
  assert.equal(okCfg.supabaseServiceRoleKey, 'service-role-secret-value');
  assert.equal(okCfg.cronSecret, 'c'.repeat(24));

  // Missing or short SESSION_HMAC_SECRET (< 32 chars)
  assert.throws(() =>
    loadServerSecurityConfig({ ...validProdEnv, SESSION_HMAC_SECRET: '' })
  );
  assert.throws(() =>
    loadServerSecurityConfig({ ...validProdEnv, SESSION_HMAC_SECRET: 'short-secret-31-chars-123456789' })
  );

  // Missing SUPABASE_SERVICE_ROLE_KEY
  assert.throws(() =>
    loadServerSecurityConfig({ ...validProdEnv, SUPABASE_SERVICE_ROLE_KEY: '' })
  );

  // Missing or short CRON_SECRET (< 24 chars)
  assert.throws(() =>
    loadServerSecurityConfig({ ...validProdEnv, CRON_SECRET: '' })
  );
  assert.throws(() =>
    loadServerSecurityConfig({ ...validProdEnv, CRON_SECRET: 'short-cron-secret-23ch!' })
  );
});

test('money/item routes return 503 when SUPABASE_SERVICE_ROLE_KEY is missing and never fall back to anon/user client', async () => {
  const app = express();
  app.use(express.json());
  const cfgNoServiceRole = loadServerSecurityConfig({
    NODE_ENV: 'test',
    ALLOWED_ORIGINS: 'https://randor.example',
    SUPABASE_SERVICE_ROLE_KEY: '',
  });
  app.use('/api/paid', createPaidApiRouter(cfgNoServiceRole));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    const tId = '55555555-5555-4555-8555-555555555555';
    const itemId = '66666666-6666-4666-8666-666666666666';

    const moneyRoutes: Array<{ method: string; path: string; body: Record<string, unknown> }> = [
      { method: 'POST', path: '/api/paid/deposits/verify', body: { txHash: `0x${'a'.repeat(64)}`, walletAddress: WALLET_A } },
      { method: 'POST', path: '/api/paid/withdrawals', body: { destinationWallet: WALLET_A, amountCents: 1000, idempotencyKey: 'wd-missing-srk-1' } },
      { method: 'POST', path: '/api/paid/system-market/buy', body: { catalogId: 'sys_tank', idempotencyKey: 'sys-missing-srk-1' } },
      { method: 'POST', path: `/api/paid/tournaments/${tId}/enter`, body: { idempotencyKey: 'ent-missing-srk-1' } },
      { method: 'PUT', path: `/api/paid/tournaments/${tId}/save`, body: { matchState: { mode: 'tournament', elapsed: 10 } } },
      { method: 'POST', path: `/api/paid/tournaments/${tId}/finish-match`, body: { outcome: 'won', score: 100 } },
      { method: 'POST', path: '/api/paid/items/use', body: { itemId, tournamentId: tId } },
      { method: 'POST', path: '/api/paid/market/list', body: { itemId, priceCents: 1000 } },
      { method: 'POST', path: '/api/paid/market/cancel', body: { listingId: itemId } },
      { method: 'POST', path: '/api/paid/market/buy', body: { listingId: itemId, idempotencyKey: 'buy-missing-srk-1' } },
    ];

    for (const r of moneyRoutes) {
      const res = await fetch(`${baseUrl}${r.path}`, {
        method: r.method,
        headers: {
          Origin: 'https://randor.example',
          Authorization: 'Bearer dummy-user-jwt',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(r.body),
      });
      assert.equal(res.status, 503, `Expected 503 on ${r.method} ${r.path} without service role key, got ${res.status}`);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('money/item RPCs execute via dbAdmin service-role client ONLY and ignore client-supplied user IDs', async () => {
  const SERVICE_ROLE_SECRET = 'test-service-role-key-0123456789';
  const ANON_KEY = 'test-anon-key-0123456789';
  const USER_JWT = 'user-jwt-for-a';
  const VICTIM_ID = '99999999-9999-4999-8999-999999999999';

  const recordedRpcs: Array<{
    fnName: string;
    authHeader: string | undefined;
    apiKeyHeader: string | undefined;
    body: Record<string, unknown>;
  }> = [];

  // Local stub simulating Supabase Auth (/auth/v1/user) and PostgREST RPC (/rest/v1/rpc/*)
  const stubServer = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const url = new URL(req.url || '/', 'http://127.0.0.1');

      if (url.pathname === '/auth/v1/user') {
        if (req.headers.authorization === `Bearer ${USER_JWT}`) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ id: USER_A, email: 'playera@example.com' }));
        } else {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'invalid_jwt' }));
        }
        return;
      }

      if (url.pathname.startsWith('/rest/v1/rpc/')) {
        const fnName = url.pathname.replace('/rest/v1/rpc/', '');
        const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        if (fnName === 'paid_rate_limit_check') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(true));
          return;
        }
        recordedRpcs.push({
          fnName,
          authHeader: req.headers.authorization,
          apiKeyHeader: typeof req.headers.apikey === 'string' ? req.headers.apikey : undefined,
          body: parsed,
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not_found' }));
    });
  });

  await new Promise<void>((resolve) => stubServer.listen(0, '127.0.0.1', resolve));
  const stubAddr = stubServer.address() as { port: number };
  const stubUrl = `http://127.0.0.1:${stubAddr.port}`;

  const app = express();
  app.use(express.json());
  const cfg = loadServerSecurityConfig({
    NODE_ENV: 'test',
    ALLOWED_ORIGINS: 'https://randor.example',
    SUPABASE_URL: stubUrl,
    SUPABASE_ANON_KEY: ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_ROLE_SECRET,
  });
  app.use('/api/paid', createPaidApiRouter(cfg));

  const apiServer = http.createServer(app);
  await new Promise<void>((resolve) => apiServer.listen(0, '127.0.0.1', resolve));

  try {
    const apiAddr = apiServer.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${apiAddr.port}`;
    const tId = '55555555-5555-4555-8555-555555555555';
    const itemId = '66666666-6666-4666-8666-666666666666';

    // Attacker attempts to spoof VICTIM_ID via body and query string on money/item routes
    const spoofingCalls: Array<{
      method: string;
      path: string;
      body: Record<string, unknown>;
      expectedRpc: string;
      userField: 'p_user_id' | 'p_seller_id' | 'p_buyer_id';
    }> = [
      {
        method: 'POST',
        path: `/api/paid/withdrawals?userId=${VICTIM_ID}&p_user_id=${VICTIM_ID}`,
        body: { destinationWallet: WALLET_A, amountCents: 1000, idempotencyKey: 'wd-spoof-0001', userId: VICTIM_ID, p_user_id: VICTIM_ID },
        expectedRpc: 'paid_request_withdrawal',
        userField: 'p_user_id',
      },
      {
        method: 'POST',
        path: `/api/paid/system-market/buy?userId=${VICTIM_ID}`,
        body: { catalogId: 'sys_tank', idempotencyKey: 'sys-spoof-0001', userId: VICTIM_ID, p_user_id: VICTIM_ID },
        expectedRpc: 'paid_buy_system_item',
        userField: 'p_user_id',
      },
      {
        method: 'POST',
        path: `/api/paid/tournaments/${tId}/enter?userId=${VICTIM_ID}`,
        body: { idempotencyKey: 'ent-spoof-0001', userId: VICTIM_ID, p_user_id: VICTIM_ID },
        expectedRpc: 'paid_enter_or_replay_tournament',
        userField: 'p_user_id',
      },
      {
        method: 'PUT',
        path: `/api/paid/tournaments/${tId}/save?userId=${VICTIM_ID}`,
        body: { matchState: { mode: 'tournament', elapsed: 15 }, userId: VICTIM_ID, p_user_id: VICTIM_ID },
        expectedRpc: 'paid_save_tournament_match',
        userField: 'p_user_id',
      },
      {
        method: 'POST',
        path: `/api/paid/tournaments/${tId}/finish-match?userId=${VICTIM_ID}`,
        body: { outcome: 'won', score: 500, userId: VICTIM_ID, p_user_id: VICTIM_ID },
        expectedRpc: 'paid_record_match_outcome',
        userField: 'p_user_id',
      },
      {
        method: 'POST',
        path: `/api/paid/items/use?userId=${VICTIM_ID}`,
        body: { itemId, tournamentId: tId, userId: VICTIM_ID, p_user_id: VICTIM_ID },
        expectedRpc: 'paid_consume_competitive_item',
        userField: 'p_user_id',
      },
      {
        method: 'POST',
        path: `/api/paid/market/list?sellerId=${VICTIM_ID}`,
        body: { itemId, priceCents: 1200, sellerId: VICTIM_ID, p_seller_id: VICTIM_ID },
        expectedRpc: 'paid_create_market_listing',
        userField: 'p_seller_id',
      },
      {
        method: 'POST',
        path: `/api/paid/market/cancel?sellerId=${VICTIM_ID}`,
        body: { listingId: itemId, sellerId: VICTIM_ID, p_seller_id: VICTIM_ID },
        expectedRpc: 'paid_cancel_market_listing',
        userField: 'p_seller_id',
      },
      {
        method: 'POST',
        path: `/api/paid/market/buy?buyerId=${VICTIM_ID}`,
        body: { listingId: itemId, idempotencyKey: 'buy-spoof-0001', buyerId: VICTIM_ID, p_buyer_id: VICTIM_ID },
        expectedRpc: 'paid_buy_market_listing',
        userField: 'p_buyer_id',
      },
    ];

    for (const call of spoofingCalls) {
      const prevLen = recordedRpcs.length;
      const res = await fetch(`${baseUrl}${call.path}`, {
        method: call.method,
        headers: {
          Origin: 'https://randor.example',
          Authorization: `Bearer ${USER_JWT}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(call.body),
      });
      assert.ok(res.status >= 200 && res.status < 300, `Expected 2xx on ${call.method} ${call.path}, got ${res.status}`);
      assert.equal(recordedRpcs.length, prevLen + 1);

      const rpc = recordedRpcs[recordedRpcs.length - 1];
      assert.equal(rpc.fnName, call.expectedRpc);
      assert.equal(rpc.authHeader, `Bearer ${SERVICE_ROLE_SECRET}`, `${call.expectedRpc} must use service-role client`);
      assert.equal(rpc.apiKeyHeader, SERVICE_ROLE_SECRET);
      assert.equal(rpc.body[call.userField], USER_A, `${call.expectedRpc} must use JWT-verified USER_A, not client-supplied ID`);
      assert.notEqual(rpc.body[call.userField], VICTIM_ID);
    }
  } finally {
    await new Promise<void>((resolve) => apiServer.close(() => resolve()));
    await new Promise<void>((resolve) => stubServer.close(() => resolve()));
  }
});

test('hardened finish-match validates commandLog (<= 200 KB) & matchId and persists MATCH_RESULT_REJECTED audit alert', async () => {
  const SERVICE_ROLE_SECRET = 'test-service-role-key-0123456789';
  const ANON_KEY = 'test-anon-key-0123456789';
  const USER_JWT = 'user-jwt-finish-match';
  const T_ID = '55555555-5555-4555-8555-555555555555';

  const insertedAlerts: Array<Record<string, unknown>> = [];
  const rpcCalls: Array<{ fnName: string; body: Record<string, unknown> }> = [];
  let rejectNextMatchOutcome = false;

  const stubServer = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const url = new URL(req.url || '/', 'http://127.0.0.1');

      if (url.pathname === '/auth/v1/user') {
        if (req.headers.authorization === `Bearer ${USER_JWT}`) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ id: USER_A, email: 'playera@example.com' }));
        } else {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'invalid_jwt' }));
        }
        return;
      }

      if (url.pathname === '/rest/v1/paid_audit_alerts' && req.method === 'POST') {
        const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        insertedAlerts.push(parsed);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(parsed));
        return;
      }

      if (url.pathname.startsWith('/rest/v1/rpc/')) {
        const fnName = url.pathname.replace('/rest/v1/rpc/', '');
        const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        rpcCalls.push({ fnName, body: parsed });

        if (fnName === 'paid_record_match_outcome' && rejectNextMatchOutcome) {
          rejectNextMatchOutcome = false;
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ message: 'MATCH_RESULT_REJECTED', code: 'P0001' }));
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, outcome: 'won', savedItemsCount: 2 }));
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not_found' }));
    });
  });

  await new Promise<void>((resolve) => stubServer.listen(0, '127.0.0.1', resolve));
  const stubAddr = stubServer.address() as { port: number };
  const cfg = loadServerSecurityConfig({
    NODE_ENV: 'test',
    ALLOWED_ORIGINS: 'https://randor.example',
    SUPABASE_URL: `http://127.0.0.1:${stubAddr.port}`,
    SUPABASE_ANON_KEY: ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_ROLE_SECRET,
  });
  const app = createApp(cfg);
  const apiServer = http.createServer(app);
  await new Promise<void>((resolve) => apiServer.listen(0, '127.0.0.1', resolve));

  try {
    const addr = apiServer.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    const headers = {
      Origin: 'https://randor.example',
      Authorization: `Bearer ${USER_JWT}`,
      'Content-Type': 'application/json',
    };

    // 1. Reject oversized commandLog (> 200 KB)
    const oversizedCmds = Array.from({ length: 4500 }, (_, i) => ({
      tick: i,
      action: 'move_unit_command_payload_padding_0123456789',
      x: i % 100,
      y: i % 100,
    }));
    assert.ok(Buffer.byteLength(JSON.stringify(oversizedCmds), 'utf8') > MAX_COMMAND_LOG_BYTES);
    const bigRes = await fetch(`${baseUrl}/api/paid/tournaments/${T_ID}/finish-match`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        outcome: 'won',
        score: 1000,
        matchId: 'match_0001',
        commandLog: oversizedCmds,
      }),
    });
    assert.equal(bigRes.status, 400);
    const bigJson = (await bigRes.json()) as { error: string };
    assert.equal(bigJson.error, 'COMMAND_LOG_TOO_LARGE');

    // 2. Reject invalid commandLog entries without tick number
    const badCmdRes = await fetch(`${baseUrl}/api/paid/tournaments/${T_ID}/finish-match`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        outcome: 'won',
        score: 1000,
        matchId: 'match_0002',
        commandLog: [{ action: 'spawn' }],
      }),
    });
    assert.equal(badCmdRes.status, 400);
    const badCmdJson = (await badCmdRes.json()) as { error: string };
    assert.equal(badCmdJson.error, 'INVALID_COMMAND_LOG');

    // 3. Valid commandLog + matchId reaches paid_record_match_outcome with exact fields
    const okRes = await fetch(`${baseUrl}/api/paid/tournaments/${T_ID}/finish-match`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        outcome: 'won',
        score: 1200,
        matchId: 'match_valid_001',
        commandLog: [{ tick: 10, cmd: 'deploy' }, { tick: 45, cmd: 'attack' }],
        remainingAssets: { units: [{ unitKind: 'rifle_square', count: 3 }], missiles: [], coinsAmount: 6000 },
      }),
    });
    assert.equal(okRes.status, 200);
    const lastRpc = rpcCalls[rpcCalls.length - 1];
    assert.equal(lastRpc.fnName, 'paid_record_match_outcome');
    assert.equal(lastRpc.body.p_match_id, 'match_valid_001');
    assert.deepEqual(lastRpc.body.p_command_log, [{ tick: 10, cmd: 'deploy' }, { tick: 45, cmd: 'attack' }]);

    // 4. MATCH_RESULT_REJECTED persists audit alert row and returns 400
    rejectNextMatchOutcome = true;
    const rejRes = await fetch(`${baseUrl}/api/paid/tournaments/${T_ID}/finish-match`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        outcome: 'won',
        score: 5000,
        matchId: 'match_cheat_001',
        remainingAssets: { units: [{ unitKind: 'tank', count: 999 }], missiles: [], coinsAmount: 9999999 },
      }),
    });
    assert.equal(rejRes.status, 400);
    const rejJson = (await rejRes.json()) as { error: string };
    assert.equal(rejJson.error, 'MATCH_RESULT_REJECTED');
    assert.equal(insertedAlerts.length, 1);
    assert.equal(insertedAlerts[0].event_type, 'MATCH_RESULT_REJECTED');
  } finally {
    await new Promise<void>((resolve) => apiServer.close(() => resolve()));
    await new Promise<void>((resolve) => stubServer.close(() => resolve()));
  }
});

test('DbRateLimiter enforces fail-closed on deposits/withdrawals and fail-open on other sensitive routes', async () => {
  const dbLimiter = new DbRateLimiter();

  // Null client: fail-closed rejects, fail-open allows
  const nullClosed = await dbLimiter.check(null, 'k1', 5, 60, 'closed');
  assert.equal(nullClosed.allowed, false);
  assert.equal(nullClosed.backendError, true);

  const nullOpen = await dbLimiter.check(null, 'k2', 5, 60, 'open');
  assert.equal(nullOpen.allowed, true);

  // HTTP integration: DB RPC failing (500) -> /withdrawals rejects 503 (fail-closed) while /auth/nonce allows 200 (fail-open)
  let rpcReturnError = true;
  let rpcReturnAllow = true;
  const stubServer = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (url.pathname === '/auth/v1/user') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: USER_A }));
        return;
      }
      if (url.pathname === '/rest/v1/rpc/paid_rate_limit_check') {
        if (rpcReturnError) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ message: 'db down' }));
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(rpcReturnAllow));
        }
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
  });

  await new Promise<void>((resolve) => stubServer.listen(0, '127.0.0.1', resolve));
  const stubAddr = stubServer.address() as { port: number };
  const cfg = loadServerSecurityConfig({
    NODE_ENV: 'test',
    ALLOWED_ORIGINS: 'https://randor.example',
    SUPABASE_URL: `http://127.0.0.1:${stubAddr.port}`,
    SUPABASE_ANON_KEY: 'anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-key',
  });
  const app = createApp(cfg);
  const apiServer = http.createServer(app);
  await new Promise<void>((resolve) => apiServer.listen(0, '127.0.0.1', resolve));

  try {
    const addr = apiServer.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. DB error: /withdrawals fails closed (503), /auth/nonce fails open (200)
    const wdDbDown = await fetch(`${baseUrl}/api/paid/withdrawals`, {
      method: 'POST',
      headers: {
        Origin: 'https://randor.example',
        Authorization: 'Bearer u-jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ destinationWallet: WALLET_A, amountCents: 1000, idempotencyKey: 'wd-failclosed-1' }),
    });
    assert.equal(wdDbDown.status, 503);

    const nonceDbDown = await fetch(`${baseUrl}/api/paid/auth/nonce`, {
      method: 'POST',
      headers: { Origin: 'https://randor.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ walletAddress: WALLET_A, provider: 'metamask' }),
    });
    assert.equal(nonceDbDown.status, 200);

    // 2. DB limit exceeded (returns false): both return 429
    rpcReturnError = false;
    rpcReturnAllow = false;

    const wdBlocked = await fetch(`${baseUrl}/api/paid/withdrawals`, {
      method: 'POST',
      headers: {
        Origin: 'https://randor.example',
        Authorization: 'Bearer u-jwt',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ destinationWallet: WALLET_A, amountCents: 1000, idempotencyKey: 'wd-limit-1' }),
    });
    assert.equal(wdBlocked.status, 429);

    const nonceBlocked = await fetch(`${baseUrl}/api/paid/auth/nonce`, {
      method: 'POST',
      headers: { Origin: 'https://randor.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ walletAddress: WALLET_A, provider: 'metamask' }),
    });
    assert.equal(nonceBlocked.status, 429);
  } finally {
    await new Promise<void>((resolve) => apiServer.close(() => resolve()));
    await new Promise<void>((resolve) => stubServer.close(() => resolve()));
  }
});

test('PAID_MODE_ENABLED=false kill switch returns 403 PAID_MODE_DISABLED while read-only routes keep working', async () => {
  const cfg = loadServerSecurityConfig({
    NODE_ENV: 'test',
    PAID_MODE_ENABLED: 'false',
    ALLOWED_ORIGINS: 'https://randor.example',
    SUPABASE_SERVICE_ROLE_KEY: 'dummy-srk',
  });
  assert.equal(cfg.paidModeEnabled, false);

  const app = createApp(cfg);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    const tId = '55555555-5555-4555-8555-555555555555';

    const blockedPaths = [
      { path: '/api/paid/deposits/verify', body: { txHash: `0x${'a'.repeat(64)}`, walletAddress: WALLET_A } },
      { path: '/api/paid/withdrawals', body: { destinationWallet: WALLET_A, amountCents: 1000, idempotencyKey: 'kill-12345' } },
      { path: `/api/paid/tournaments/${tId}/enter`, body: { idempotencyKey: 'kill-12345' } },
      { path: '/api/paid/market/buy', body: { listingId: tId, idempotencyKey: 'kill-12345' } },
      { path: '/api/paid/market/list', body: { itemId: tId, priceCents: 1000 } },
      { path: '/api/paid/system-market/buy', body: { catalogId: 'sys_tank', idempotencyKey: 'kill-12345' } },
    ];

    for (const r of blockedPaths) {
      const res = await fetch(`${baseUrl}${r.path}`, {
        method: 'POST',
        headers: {
          Origin: 'https://randor.example',
          Authorization: 'Bearer dummy',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(r.body),
      });
      assert.equal(res.status, 403, `Expected 403 on ${r.path} when PAID_MODE_ENABLED=false`);
      const json = (await res.json()) as { error: string };
      assert.equal(json.error, 'PAID_MODE_DISABLED');
    }

    // Read-only routes keep working
    const healthRes = await fetch(`${baseUrl}/api/paid/health`, {
      headers: { Origin: 'https://randor.example' },
    });
    assert.equal(healthRes.status, 200);
    assert.ok(healthRes.headers.get('content-security-policy'));
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');

    const unknownApi = await fetch(`${baseUrl}/api/nonexistent`, {
      headers: { Origin: 'https://randor.example' },
    });
    assert.equal(unknownApi.status, 404);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('SQL migrations 002/003 and vercel.json match hardening and free-tier deployment requirements', () => {
  const m002 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/002_harden_finish_match.sql'), 'utf8');
  const m003 = fs.readFileSync(path.resolve(process.cwd(), 'supabase/migrations/003_serverless_rate_limits_and_cron.sql'), 'utf8');
  const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'supabase/schema.sql'), 'utf8');
  const querySql = fs.readFileSync(path.resolve(process.cwd(), 'Query.sql'), 'utf8');
  assert.equal(querySql, schemaSql);

  // Part A assertions in migration 002
  assert.equal(m002.includes('starting_loadout'), true);
  assert.equal(m002.includes('available_after'), true);
  assert.equal(m002.includes('paid_tournament_match_submissions'), true);
  assert.equal(m002.includes('MATCH_RESULT_REJECTED'), true);
  assert.equal(m002.includes('paid_audit_alerts'), true);
  assert.equal(m002.includes("interval '24 hours'"), true);
  assert.equal(m002.includes("'locked'"), true);
  assert.equal(m002.includes('TOK-'), false); // never convert coinsAmount to tradable token item
  assert.equal(m002.includes('octet_length(v_cmd_log::text) > 204800'), true);
  assert.equal(m002.includes('percentile_cont(0.5)'), true);
  assert.equal(m002.includes('v_median_score * 3'), true);
  assert.equal(m002.includes('p_prize_review_threshold_cents'), true);
  assert.equal(m002.includes("'needs_review'"), true);
  assert.equal(m002.includes('revoke execute on function public.paid_record_match_outcome'), true);
  assert.equal(m002.includes('revoke execute on function public.paid_process_tournament_lifecycle'), true);

  // Part B assertions in migration 003
  assert.equal(m003.includes('paid_rate_limits'), true);
  assert.equal(m003.includes('paid_rate_limit_check'), true);
  assert.equal(m003.includes('revoke execute on function public.paid_rate_limit_check(text, int, int) from public, anon, authenticated'), true);
  assert.equal(m003.includes('cron.schedule'), true);
  assert.equal(m003.includes("interval '1 day'"), true);

  // Vercel config & CSP sync check
  const vercelCfg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
    functions: Record<string, { maxDuration: number }>;
    rewrites: Array<{ source: string; destination: string }>;
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };
  assert.equal(vercelCfg.functions['api/[...path].ts'].maxDuration, 10);
  assert.equal(vercelCfg.rewrites.some((r) => r.destination === '/index.html'), true);

  const prodHeaders = buildSecurityHeaders(loadServerSecurityConfig({ NODE_ENV: 'test' }), true);
  const vercelHeaderMap = Object.fromEntries(vercelCfg.headers[0].headers.map((h) => [h.key, h.value]));
  assert.equal(vercelHeaderMap['Content-Security-Policy'], prodHeaders['Content-Security-Policy']);
  assert.equal(vercelHeaderMap['X-Content-Type-Options'], prodHeaders['X-Content-Type-Options']);
  assert.equal(vercelHeaderMap['X-Frame-Options'], prodHeaders['X-Frame-Options']);
  assert.equal(vercelHeaderMap['Referrer-Policy'], prodHeaders['Referrer-Policy']);
  assert.equal(vercelHeaderMap['Permissions-Policy'], prodHeaders['Permissions-Policy']);
  assert.equal(vercelHeaderMap['Strict-Transport-Security'], prodHeaders['Strict-Transport-Security']);
});

test('Burn-to-Demo -> Demo Vault deployment, >=10 POL donations to DB treasury, and withdrawal history work end-to-end', () => {
  const svc = new PaidDomainService();
  svc.registerAccount(ADMIN_ID, '0xdddddddddddddddddddddddddddddddddddddddd', 'Admin', 'admin');
  svc.registerAccount(USER_A, WALLET_A, 'PlayerA');
  svc.setTreasuryWalletAddress(ADMIN_ID, TEST_TREASURY_ADDRESS);
  assert.equal(svc.treasuryWalletAddress, TEST_TREASURY_ADDRESS);

  svc.creditVerifiedDeposit(USER_A, `0x${'e'.repeat(64)}`, 20_000);
  svc.upsertSystemCatalogItem(ADMIN_ID, {
    id: 'sys_missile_1',
    slotId: 'missile_1',
    itemType: 'missile',
    title: 'Tactical Missile I',
    rarity: 'rare',
    priceCents: 1500,
    metadata: { missileKind: 'missile_1', quantity: 1 },
    isActive: true,
    sortOrder: 1,
  });

  // 1. Buy System item into Vault, then Burn to Demo Vault
  const bought = svc.buySystemItem(USER_A, 'sys_missile_1', 'sys-buy-burn-1');
  const burned = svc.burnItemForDemo(USER_A, bought.item.id, 'missile_1');
  assert.equal(svc.items.get(bought.item.id)!.status, 'burned');
  assert.equal(svc.getUserItems(USER_A).length, 0);
  assert.equal(svc.getUserDemoVaultItems(USER_A).length, 1);
  assert.equal(burned.slotId, 'missile_1');

  // Cannot burn again or list burned item
  assert.throws(
    () => svc.burnItemForDemo(USER_A, bought.item.id),
    (e: unknown) => e instanceof ValidationError && e.code === 'ITEM_NOT_BURNABLE'
  );

  // Consume inside Demo battle once
  const used = svc.consumeDemoVaultItem(USER_A, burned.id);
  assert.equal(used.status, 'used');
  assert.equal(svc.getUserDemoVaultItems(USER_A).length, 0);
  assert.throws(
    () => svc.consumeDemoVaultItem(USER_A, burned.id),
    (e: unknown) => e instanceof ValidationError && e.code === 'DEMO_VAULT_ITEM_NOT_AVAILABLE'
  );

  // 2. Donations strictly require >= 10 POL and DB-configured treasury match
  assert.throws(
    () =>
      svc.recordVerifiedDonation({
        userId: USER_A,
        walletAddress: WALLET_A,
        treasuryAddress: TEST_TREASURY_ADDRESS,
        txHash: `0x${'1'.repeat(64)}`,
        polAmount: 9.99,
        chainId: 137,
        amountCents: 500,
      }),
    (e: unknown) => e instanceof ValidationError && e.code === 'DONATION_BELOW_MINIMUM_10_POL'
  );
  assert.throws(
    () =>
      svc.recordVerifiedDonation({
        userId: USER_A,
        walletAddress: WALLET_A,
        treasuryAddress: WALLET_B,
        txHash: `0x${'2'.repeat(64)}`,
        polAmount: 15,
        chainId: 137,
        amountCents: 750,
      }),
    (e: unknown) => e instanceof ValidationError && e.code === 'INVALID_TREASURY_ADDRESS'
  );
  const d1 = svc.recordVerifiedDonation({
    userId: USER_A,
    walletAddress: WALLET_A,
    treasuryAddress: TEST_TREASURY_ADDRESS,
    txHash: `0x${'3'.repeat(64)}`,
    polAmount: 10,
    chainId: 137,
    amountCents: 500,
    note: 'Keep building',
  });
  const d1Dup = svc.recordVerifiedDonation({
    userId: USER_A,
    walletAddress: WALLET_A,
    treasuryAddress: TEST_TREASURY_ADDRESS,
    txHash: `0x${'3'.repeat(64)}`,
    polAmount: 10,
    chainId: 137,
    amountCents: 500,
  });
  assert.equal(d1.id, d1Dup.id);
  assert.equal(d1.polAmount, 10);
  assert.equal(d1.amountCents, 500);

  // 3. Withdrawal request persisted and queryable via getUserWithdrawals
  svc.requestWithdrawal(USER_A, WALLET_A, 2500, 137, 'wd-hist-0001');
  const history = svc.getUserWithdrawals(USER_A);
  assert.equal(history.length, 1);
  assert.equal(history[0].amountCents, 2500);
  assert.equal(history[0].destinationWallet, WALLET_A);
});

test('HTTP routes for GET /withdrawals, Burn-to-Demo, Demo Vault, Demo Save, and Donations execute properly via dbAdmin', async () => {
  const SERVICE_ROLE_SECRET = 'test-srk-01234567890123456789';
  const ANON_KEY = 'test-anon-0123456789';
  const USER_JWT = 'user-jwt-demo-vault';
  const ITEM_ID = '77777777-7777-4777-8777-777777777777';
  const DEMO_ITEM_ID = '88888888-8888-4888-8888-888888888888';

  const rpcLog: Array<{ fn: string; body: Record<string, unknown> }> = [];
  let savedDemoSnapshot: Record<string, unknown> | null = null;

  const stubServer = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const url = new URL(req.url || '/', 'http://127.0.0.1');

      if (url.pathname === '/auth/v1/user') {
        if (req.headers.authorization === `Bearer ${USER_JWT}`) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ id: USER_A, email: 'playera@example.com' }));
        } else {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'invalid_jwt' }));
        }
        return;
      }

      if (url.pathname === '/rest/v1/paid_treasury_config') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ wallet_address: TEST_TREASURY_ADDRESS }));
        return;
      }

      if (url.pathname === '/rest/v1/paid_withdrawals') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify([{ id: 'w1', destination_wallet: WALLET_A, amount_cents: 1500, status: 'queued' }]));
        return;
      }

      if (url.pathname === '/rest/v1/paid_demo_vault_items') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify([{ id: DEMO_ITEM_ID, slot_id: 'tank', item_type: 'tank', status: 'ready' }]));
        return;
      }

      if (url.pathname === '/rest/v1/paid_demo_saves') {
        if (req.method === 'POST' || req.method === 'PATCH') {
          const bodyObj = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
          savedDemoSnapshot = (bodyObj.match_state as Record<string, unknown>) ?? null;
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        } else if (req.method === 'DELETE') {
          savedDemoSnapshot = null;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(savedDemoSnapshot ? { match_state: savedDemoSnapshot, updated_at: '2026-12-01T00:00:00Z' } : null));
        }
        return;
      }

      if (url.pathname.startsWith('/rest/v1/rpc/')) {
        const fn = url.pathname.replace('/rest/v1/rpc/', '');
        const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        rpcLog.push({ fn, body });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, slotId: 'tank' }));
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([]));
    });
  });

  await new Promise<void>((resolve) => stubServer.listen(0, '127.0.0.1', resolve));
  const stubAddr = stubServer.address() as { port: number };
  const cfg = loadServerSecurityConfig({
    NODE_ENV: 'test',
    ALLOWED_ORIGINS: 'https://randor.example',
    SUPABASE_URL: `http://127.0.0.1:${stubAddr.port}`,
    SUPABASE_ANON_KEY: ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: SERVICE_ROLE_SECRET,
  });
  const app = createApp(cfg);
  const apiServer = http.createServer(app);
  await new Promise<void>((resolve) => apiServer.listen(0, '127.0.0.1', resolve));

  try {
    const addr = apiServer.address() as { port: number };
    const baseUrl = `http://127.0.0.1:${addr.port}`;
    const headers = {
      Origin: 'https://randor.example',
      Authorization: `Bearer ${USER_JWT}`,
      'Content-Type': 'application/json',
    };

    // DB Treasury dynamically resolved in /pol-price
    const polRes = await fetch(`${baseUrl}/api/paid/pol-price`, { headers: { Origin: 'https://randor.example' } });
    assert.equal(polRes.status, 200);
    const polJson = (await polRes.json()) as { treasuryAddress: string; treasuryConfigured: boolean };
    assert.equal(polJson.treasuryAddress, TEST_TREASURY_ADDRESS);
    assert.equal(polJson.treasuryConfigured, true);

    // Withdrawal history
    const wdListRes = await fetch(`${baseUrl}/api/paid/withdrawals`, { headers });
    assert.equal(wdListRes.status, 200);
    const wdListJson = (await wdListRes.json()) as { withdrawals: Array<{ amount_cents: number }> };
    assert.equal(wdListJson.withdrawals[0].amount_cents, 1500);

    // Burn-to-Demo -> Demo Vault -> Deploy in Demo
    const burnRes = await fetch(`${baseUrl}/api/paid/items/burn-to-demo`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ itemId: ITEM_ID, slotId: 'tank' }),
    });
    assert.equal(burnRes.status, 200);
    assert.equal(rpcLog[rpcLog.length - 1].fn, 'paid_burn_item_for_demo');
    assert.equal(rpcLog[rpcLog.length - 1].body.p_user_id, USER_A);

    const dvRes = await fetch(`${baseUrl}/api/paid/demo-vault`, { headers });
    assert.equal(dvRes.status, 200);
    const dvJson = (await dvRes.json()) as { items: Array<{ id: string }> };
    assert.equal(dvJson.items[0].id, DEMO_ITEM_ID);

    const dvUseRes = await fetch(`${baseUrl}/api/paid/demo-vault/use`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ demoItemId: DEMO_ITEM_ID }),
    });
    assert.equal(dvUseRes.status, 200);
    assert.equal(rpcLog[rpcLog.length - 1].fn, 'paid_consume_demo_vault_item');

    // Demo Cloud Save & Reject non-demo snapshot
    const badDemoSave = await fetch(`${baseUrl}/api/paid/demo/save`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ matchState: { mode: 'tournament' } }),
    });
    assert.equal(badDemoSave.status, 400);

    const okDemoSave = await fetch(`${baseUrl}/api/paid/demo/save`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ matchState: { mode: 'demo', elapsed: 42 } }),
    });
    assert.equal(okDemoSave.status, 200);

    const loadDemoSave = await fetch(`${baseUrl}/api/paid/demo/save`, { headers });
    assert.equal(loadDemoSave.status, 200);
    const loadDemoJson = (await loadDemoSave.json()) as { matchState: { elapsed: number } };
    assert.equal(loadDemoJson.matchState.elapsed, 42);
  } finally {
    await new Promise<void>((resolve) => apiServer.close(() => resolve()));
    await new Promise<void>((resolve) => stubServer.close(() => resolve()));
  }
});



