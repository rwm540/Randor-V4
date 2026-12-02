import { supabase } from './supabaseClient';
import { WalletProviderId } from './web3Wallet';

export interface PaidHealthResponse {
  ok: boolean;
  mode: string;
  previewMode: boolean;
  chain: {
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
  };
}

export interface PolPriceQuote {
  polUsdPrice: number | null;
  updatedAtIso: string | null;
  source: string;
  configured?: boolean;
  treasuryAddress: string;
  treasuryConfigured?: boolean;
  chainId: 137;
}

export interface WithdrawalRow {
  id: string;
  destination_wallet: string;
  amount_cents: number;
  chain_id: number;
  status: 'queued' | 'pending_manual_review' | 'sent' | 'rejected' | string;
  review_required: boolean;
  available_after: string;
  payout_tx_hash: string | null;
  created_at: string;
}

export interface DemoVaultItemRow {
  id: string;
  source_item_id: string | null;
  serial_code: string;
  item_type: PaidItemType;
  slot_id: VaultSlotId;
  title: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  metadata: Record<string, string | number>;
  status: 'ready' | 'used';
  created_at: string;
}

export interface DonationRow {
  id: string;
  wallet_address: string;
  pol_amount: number;
  amount_cents: number;
  note: string | null;
  created_at: string;
}

export interface PaidUserSession {
  userId: string;
  email?: string | null;
  walletAddress: string | null;
  username: string;
  role: 'player' | 'admin';
  provider: WalletProviderId | null;
  balanceCents: number;
}

export interface PaidAccountInfo {
  user_id: string;
  email?: string | null;
  wallet_address: string | null;
  wallet_provider?: WalletProviderId | null;
  username: string;
  role?: 'player' | 'admin';
  balance_cents: number;
  is_frozen: boolean;
}

export interface PaidLedgerEntry {
  id: string;
  entry_type: string;
  amount_cents: number;
  balance_after_cents: number;
  reference_type: string;
  reference_id: string;
  created_at: string;
}

export interface PaidTournamentRow {
  id: string;
  panel_number: number | null;
  title: string;
  entry_fee_cents: number;
  reentry_fee_cents: number;
  registration_starts_at: string;
  registration_closes_at: string;
  starts_at: string;
  ends_at: string;
  min_participants: number;
  max_participants: number;
  max_winners: number;
  prize_split_bps: number[];
  status: string;
  prize_pool_cents: number;
  participants_count: number;
  entered: boolean;
  user_outcome?: 'pending' | 'won' | 'lost' | null;
  free_reentry?: boolean;
  has_saved_match?: boolean;
}

export interface SystemCatalogItemRow {
  id: string;
  slot_id: VaultSlotId;
  item_type: PaidItemType;
  title: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  price_cents: number;
  metadata: Record<string, string | number>;
  is_active: boolean;
  sort_order: number;
}

export interface TournamentEndAssets {
  units: Array<{ unitKind: string; count: number; title?: string }>;
  missiles: Array<{ missileKind: string; count: number; title?: string }>;
  coinsAmount: number;
}

export interface TournamentFinishResult {
  ok: boolean;
  outcome: 'won' | 'lost';
  freeReentry: boolean;
  savedItemsCount?: number;
  mintedCount?: number;
  reentryFeeCents?: number;
  score?: number;
}

export type PaidItemType = 'missile' | 'tank' | 'troops' | 'token';

export const FIXED_COMPETITIVE_VAULT_TYPES: ReadonlyArray<PaidItemType> = [
  'missile',
  'tank',
  'troops',
  'token',
];

export type VaultSlotId =
  | 'missile_1'
  | 'missile_2'
  | 'missile_3'
  | 'tank'
  | 'rifle_scout'
  | 'rifle_square'
  | 'rifle_diamond'
  | 'rifle_elite'
  | 'flag_bearer'
  | 'bomber'
  | 'token';

export interface CompetitiveVaultSlot {
  id: VaultSlotId;
  dbItemType: PaidItemType;
  category: 'missile' | 'tank' | 'troops' | 'token';
}

export const COMPETITIVE_VAULT_SLOTS: ReadonlyArray<CompetitiveVaultSlot> = [
  { id: 'missile_1', dbItemType: 'missile', category: 'missile' },
  { id: 'missile_2', dbItemType: 'missile', category: 'missile' },
  { id: 'missile_3', dbItemType: 'missile', category: 'missile' },
  { id: 'tank', dbItemType: 'tank', category: 'tank' },
  { id: 'rifle_scout', dbItemType: 'troops', category: 'troops' },
  { id: 'rifle_square', dbItemType: 'troops', category: 'troops' },
  { id: 'rifle_diamond', dbItemType: 'troops', category: 'troops' },
  { id: 'rifle_elite', dbItemType: 'troops', category: 'troops' },
  { id: 'flag_bearer', dbItemType: 'troops', category: 'troops' },
  { id: 'bomber', dbItemType: 'troops', category: 'troops' },
  { id: 'token', dbItemType: 'token', category: 'token' },
];

export function resolveVaultSlotId(item: {
  item_type: PaidItemType;
  title?: string;
  serial_code?: string;
  metadata?: Record<string, string | number>;
}): VaultSlotId {
  if (item.item_type === 'tank') return 'tank';
  if (item.item_type === 'token') return 'token';

  const raw = `${String(item.metadata?.missileKind ?? '')} ${String(item.metadata?.unitKind ?? '')} ${item.title ?? ''} ${item.serial_code ?? ''}`.toLowerCase();

  if (item.item_type === 'missile') {
    if (
      raw.includes('missile_3') ||
      raw.includes('icbm') ||
      raw.includes('iii') ||
      raw.includes('قاره‌پیما') ||
      raw.includes('۳') ||
      /\b3\b/.test(raw)
    ) {
      return 'missile_3';
    }
    if (
      raw.includes('missile_2') ||
      raw.includes('ballistic') ||
      raw.includes('ii') ||
      raw.includes('بالستیک') ||
      raw.includes('۲') ||
      /\b2\b/.test(raw)
    ) {
      return 'missile_2';
    }
    return 'missile_1';
  }

  // Troops separated individually (like Rifle Scout / Rifle / Ranger / Guard / Flag Bearer / Bomber)
  if (raw.includes('bomber') || raw.includes('توپ') || raw.includes('بمب')) return 'bomber';
  if (raw.includes('flag') || raw.includes('پرچم')) return 'flag_bearer';
  if (raw.includes('diamond') || raw.includes('ranger') || raw.includes('تکاور')) return 'rifle_diamond';
  if (raw.includes('scout') || raw.includes('پیشرو')) return 'rifle_scout';
  if (raw.includes('elite') || raw.includes('guard') || raw.includes('گارد')) return 'rifle_elite';
  return 'rifle_square';
}

export interface VaultItemRow {
  id: string;
  serial_code: string;
  item_type: PaidItemType;
  title: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  status: 'inventory' | 'listed' | 'locked' | 'consumed' | 'burned';
  metadata: Record<string, string | number>;
  listing_id: string | null;
  listing_price_cents: number | null;
}

export interface P2PMarketListingRow {
  id: string;
  item_id: string;
  seller_id: string;
  seller_username: string;
  price_cents: number;
  status: 'open';
  serial_code: string;
  item_type: PaidItemType;
  title: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  metadata: Record<string, string | number>;
}

let memoryHmacToken: string | null = null;

async function resolveBearerToken(): Promise<string | null> {
  if (memoryHmacToken) return memoryHmacToken;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export function clearInMemoryPaidSession(): void {
  memoryHmacToken = null;
}

async function apiJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  const token = await resolveBearerToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
  if (!res.ok) {
    throw new Error(data.message || data.error || `HTTP_${res.status}`);
  }
  return data as T;
}

export function makeIdempotencyKey(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${rand}`.slice(0, 64);
}

// ----------------------------------------------------------------------------
// Account Auth (Sign Up, Sign In, Sign Out, Session Restore)
// ----------------------------------------------------------------------------

export async function signUpWithSupabase(params: {
  email: string;
  password: string;
  username: string;
}): Promise<{ sessionActive: boolean; needsEmailConfirmation: boolean; user: PaidUserSession | null }> {
  const cleanName = params.username.trim().slice(0, 24);
  if (cleanName.length < 2) {
    throw new Error('USERNAME_TOO_SHORT');
  }
  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      data: { username: cleanName },
    },
  });
  if (error) throw new Error(error.message);
  if (!data.session) {
    return { sessionActive: false, needsEmailConfirmation: true, user: null };
  }
  await supabase.rpc('paid_ensure_account', { p_username: cleanName }).then(() => {}, () => {});
  const user = await restoreSupabasePaidSession();
  return { sessionActive: true, needsEmailConfirmation: false, user };
}

export async function signInWithSupabase(params: {
  email: string;
  password: string;
}): Promise<PaidUserSession> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: params.email.trim(),
    password: params.password,
  });
  if (error || !data.session) {
    throw new Error(error?.message || 'SIGN_IN_FAILED');
  }
  const fallbackName =
    (data.user?.user_metadata?.username as string | undefined) ||
    data.user?.email?.split('@')[0] ||
    'Commander';
  await supabase.rpc('paid_ensure_account', { p_username: fallbackName }).then(() => {}, () => {});
  const restored = await restoreSupabasePaidSession();
  if (!restored) {
    return {
      userId: data.user.id,
      email: data.user.email ?? null,
      walletAddress: null,
      username: fallbackName,
      role: 'player',
      provider: null,
      balanceCents: 0,
    };
  }
  return restored;
}

export async function signOutSupabase(): Promise<void> {
  clearInMemoryPaidSession();
  await supabase.auth.signOut();
}

export async function restoreSupabasePaidSession(): Promise<PaidUserSession | null> {
  const { data } = await supabase.auth.getSession();
  const sess = data.session;
  if (!sess?.user) return null;

  try {
    const walletRes = await fetchPaidWallet();
    const acct = walletRes.account;
    if (acct) {
      return {
        userId: acct.user_id,
        email: acct.email ?? sess.user.email ?? null,
        walletAddress: acct.wallet_address,
        username: acct.username,
        role: acct.role === 'admin' ? 'admin' : 'player',
        provider: acct.wallet_provider ?? null,
        balanceCents: Number(acct.balance_cents || 0),
      };
    }
  } catch {
    // Tables may not be initialized yet; still return authenticated user identity
  }

  return {
    userId: sess.user.id,
    email: sess.user.email ?? null,
    walletAddress: null,
    username:
      (sess.user.user_metadata?.username as string | undefined) ||
      sess.user.email?.split('@')[0] ||
      'Commander',
    role: 'player',
    provider: null,
    balanceCents: 0,
  };
}

// ----------------------------------------------------------------------------
// Health, Live POL Price & Web3 Wallet Linking / Auth
// ----------------------------------------------------------------------------

export async function fetchPaidHealth(): Promise<PaidHealthResponse> {
  return apiJson<PaidHealthResponse>('/api/paid/health');
}

export async function fetchPolUsdQuote(): Promise<PolPriceQuote> {
  return apiJson<PolPriceQuote>('/api/paid/pol-price');
}

export async function requestWalletNonce(
  walletAddress: string,
  provider: WalletProviderId
): Promise<{ nonce: string; message: string; expiresAtMs: number }> {
  return apiJson('/api/paid/auth/nonce', {
    method: 'POST',
    body: JSON.stringify({ walletAddress, provider }),
  });
}

export async function linkWalletToSupabaseAccount(params: {
  walletAddress: string;
  provider: WalletProviderId;
  nonce: string;
  signature: `0x${string}`;
  username?: string;
}): Promise<{ ok: boolean; account: PaidAccountInfo }> {
  return apiJson('/api/paid/auth/link-wallet', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function completeWalletAuth(params: {
  walletAddress: string;
  provider: WalletProviderId;
  nonce: string;
  signature: `0x${string}`;
  username?: string;
}): Promise<{ accessToken: string; user: PaidUserSession }> {
  const result = await apiJson<{ accessToken: string; user: PaidUserSession }>('/api/paid/auth/wallet', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  memoryHmacToken = result.accessToken;
  return result;
}

// ----------------------------------------------------------------------------
// Wallet (USD Balance, Polygon POL Deposit Verification, Withdrawals)
// ----------------------------------------------------------------------------

export async function fetchPaidWallet(): Promise<{
  account: PaidAccountInfo | null;
  ledger: PaidLedgerEntry[];
}> {
  return apiJson('/api/paid/wallet');
}

export async function verifyPolygonDeposit(
  txHash: string,
  walletAddress: string
): Promise<{ ok: boolean; balanceCents?: number; polAmount?: number; polPriceUsd?: number }> {
  return apiJson('/api/paid/deposits/verify', {
    method: 'POST',
    body: JSON.stringify({ txHash, walletAddress }),
  });
}

export async function requestPaidWithdrawal(params: {
  destinationWallet: string;
  amountCents: number;
  idempotencyKey?: string;
}): Promise<{
  idempotent: boolean;
  withdrawalId: string;
  status: string;
  reviewRequired?: boolean;
  availableAfter: string;
  balanceCents: number;
}> {
  const idem = params.idempotencyKey ?? makeIdempotencyKey('wd');
  return apiJson('/api/paid/withdrawals', {
    method: 'POST',
    headers: { 'Idempotency-Key': idem },
    body: JSON.stringify({
      destinationWallet: params.destinationWallet,
      amountCents: params.amountCents,
      idempotencyKey: idem,
    }),
  });
}

export async function fetchUserWithdrawals(): Promise<{ withdrawals: WithdrawalRow[] }> {
  return apiJson('/api/paid/withdrawals');
}

// ----------------------------------------------------------------------------
// Timed Tournaments, System Market, Competitive Vault & P2P Market
// ----------------------------------------------------------------------------

export async function fetchPaidTournaments(): Promise<{ tournaments: PaidTournamentRow[] }> {
  return apiJson('/api/paid/tournaments');
}

export async function enterPaidTournament(tournamentId: string): Promise<{
  ok: boolean;
  idempotent?: boolean;
  chargedCents?: number;
  freeReentry?: boolean;
  balanceCents?: number;
}> {
  const idem = makeIdempotencyKey('ent');
  return apiJson(`/api/paid/tournaments/${tournamentId}/enter`, {
    method: 'POST',
    body: JSON.stringify({ idempotencyKey: idem }),
  });
}

export async function loadTournamentMatchState(
  tournamentId: string
): Promise<{ matchState: unknown | null; updatedAt: string | null }> {
  return apiJson<{ matchState: unknown | null; updatedAt: string | null }>(
    `/api/paid/tournaments/${tournamentId}/save`
  );
}

export async function saveTournamentMatchState(
  tournamentId: string,
  matchState: unknown
): Promise<{ ok: boolean; updatedAt?: string }> {
  return apiJson(`/api/paid/tournaments/${tournamentId}/save`, {
    method: 'PUT',
    body: JSON.stringify({ matchState }),
  });
}

export async function finishTournamentMatch(
  tournamentId: string,
  outcome: 'won' | 'lost',
  remainingAssets: TournamentEndAssets,
  score: number
): Promise<TournamentFinishResult> {
  return apiJson(`/api/paid/tournaments/${tournamentId}/finish-match`, {
    method: 'POST',
    body: JSON.stringify({ outcome, remainingAssets, score }),
  });
}

export async function fetchSystemMarketCatalog(): Promise<{ catalog: SystemCatalogItemRow[] }> {
  return apiJson('/api/paid/system-market');
}

export async function buySystemCatalogItem(catalogId: string): Promise<{
  ok: boolean;
  idempotent?: boolean;
  itemId: string;
  priceCents: number;
  buyerBalanceCents: number;
}> {
  const idem = makeIdempotencyKey('sys');
  return apiJson('/api/paid/system-market/buy', {
    method: 'POST',
    headers: { 'Idempotency-Key': idem },
    body: JSON.stringify({ catalogId, idempotencyKey: idem }),
  });
}

export async function fetchPlayerVaultItems(): Promise<{ items: VaultItemRow[] }> {
  return apiJson('/api/paid/items');
}

export async function useVaultItemInMatch(
  itemId: string,
  tournamentId: string
): Promise<{
  ok: boolean;
  itemId: string;
  itemType: PaidItemType;
  slotId: VaultSlotId;
  metadata: Record<string, string | number>;
}> {
  return apiJson('/api/paid/items/use', {
    method: 'POST',
    body: JSON.stringify({ itemId, tournamentId }),
  });
}

export async function fetchP2PMarketListings(): Promise<{ listings: P2PMarketListingRow[] }> {
  return apiJson('/api/paid/market/listings');
}

export async function listVaultItemOnMarket(
  itemId: string,
  priceCents: number
): Promise<{ ok: boolean; listingId: string; itemId: string; priceCents: number }> {
  return apiJson('/api/paid/market/list', {
    method: 'POST',
    body: JSON.stringify({ itemId, priceCents }),
  });
}

export async function cancelP2PMarketListing(
  listingId: string
): Promise<{ ok: boolean; listingId: string; itemId: string }> {
  return apiJson('/api/paid/market/cancel', {
    method: 'POST',
    body: JSON.stringify({ listingId }),
  });
}

export async function buyP2PMarketListing(
  listingId: string
): Promise<{ ok: boolean; listingId: string; itemId: string; buyerBalanceCents: number }> {
  const idem = makeIdempotencyKey('buy');
  return apiJson('/api/paid/market/buy', {
    method: 'POST',
    headers: { 'Idempotency-Key': idem },
    body: JSON.stringify({ listingId, idempotencyKey: idem }),
  });
}

// ----------------------------------------------------------------------------
// Burn-to-Demo -> Demo Vault, Demo Cloud Saves & Donations (>= 10 POL)
// ----------------------------------------------------------------------------

export async function burnVaultItemForDemo(
  itemId: string,
  slotId?: VaultSlotId
): Promise<{
  ok: boolean;
  demoItemId: string;
  itemId: string;
  serialCode: string;
  itemType: PaidItemType;
  slotId: VaultSlotId;
  title: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  metadata: Record<string, string | number>;
}> {
  return apiJson('/api/paid/items/burn-to-demo', {
    method: 'POST',
    body: JSON.stringify({ itemId, ...(slotId ? { slotId } : {}) }),
  });
}

export async function fetchDemoVaultItems(): Promise<{ items: DemoVaultItemRow[] }> {
  return apiJson('/api/paid/demo-vault');
}

export async function useDemoVaultItem(
  demoItemId: string
): Promise<{
  ok: boolean;
  demoItemId: string;
  itemType: PaidItemType;
  slotId: VaultSlotId;
  title: string;
  metadata: Record<string, string | number>;
}> {
  return apiJson('/api/paid/demo-vault/use', {
    method: 'POST',
    body: JSON.stringify({ demoItemId }),
  });
}

export async function saveCloudDemoMatch(
  matchState: unknown
): Promise<{ ok: boolean; updatedAt?: string }> {
  return apiJson('/api/paid/demo/save', {
    method: 'PUT',
    body: JSON.stringify({ matchState }),
  });
}

export async function loadCloudDemoMatch(): Promise<{
  matchState: unknown | null;
  updatedAt: string | null;
}> {
  return apiJson('/api/paid/demo/save');
}

export async function clearCloudDemoMatch(): Promise<{ ok: boolean }> {
  return apiJson('/api/paid/demo/save', {
    method: 'DELETE',
  });
}

export async function fetchDonations(): Promise<{
  donations: DonationRow[];
  treasuryAddress: string;
  treasuryConfigured: boolean;
}> {
  return apiJson('/api/paid/donations');
}

export async function verifyPolygonDonation(params: {
  txHash: string;
  walletAddress: string;
  note?: string;
}): Promise<{
  ok: boolean;
  idempotent?: boolean;
  donationId?: string;
  txHash?: string;
  polAmount: string;
  amountCents: number;
  treasuryAddress: string;
}> {
  return apiJson('/api/paid/donations/verify', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
