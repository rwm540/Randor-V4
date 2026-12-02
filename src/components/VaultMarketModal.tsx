import React, { useState } from 'react';
import { Flame, Package, ShoppingBag, Store, Swords, Tag, Wallet, X } from 'lucide-react';
import { COIN_ICON_SRC } from '../game/economy';
import { SPRITE_PATHS, SpriteAtlas } from '../game/sprites';
import { LanguageCode } from '../game/types';
import {
  getMissileLabel,
  getUnitLabel,
  localizeApiError,
  localizeEntityLabel,
  t,
} from '../i18n/translations';
import {
  COMPETITIVE_VAULT_SLOTS,
  DemoVaultItemRow,
  P2PMarketListingRow,
  PaidItemType,
  PaidUserSession,
  SystemCatalogItemRow,
  VaultItemRow,
  VaultSlotId,
  buyP2PMarketListing,
  buySystemCatalogItem,
  cancelP2PMarketListing,
  listVaultItemOnMarket,
  resolveVaultSlotId,
} from '../utils/paidApi';
import { formatUsdFromCents } from './PaidTopBar';

interface VaultMarketModalProps {
  lang: LanguageCode;
  initialTab?: 'vault' | 'demo_vault' | 'system' | 'market';
  sprites?: SpriteAtlas;
  session: PaidUserSession | null;
  balanceCents?: number;
  items: VaultItemRow[];
  demoVaultItems?: DemoVaultItemRow[];
  systemCatalog?: SystemCatalogItemRow[];
  listings: P2PMarketListingRow[];
  activeTournamentId?: string;
  inDemoMatch?: boolean;
  onDeployVaultItem?: (item: VaultItemRow) => Promise<void>;
  onBurnToDemo?: (item: VaultItemRow, slotId: VaultSlotId) => Promise<void>;
  onDeployDemoVaultItem?: (item: DemoVaultItemRow) => Promise<void>;
  onOpenWallet?: () => void;
  onClose: () => void;
  onRefreshAll: () => Promise<void>;
}

function getSlotLabel(slotId: VaultSlotId, lang: LanguageCode): string {
  const dict = t(lang);
  if (slotId === 'missile_1' || slotId === 'missile_2' || slotId === 'missile_3') {
    return getMissileLabel(slotId, lang);
  }
  if (slotId === 'token') {
    return dict.vaultTokenLabel;
  }
  return getUnitLabel(slotId, lang);
}

function getSlotCategoryColor(itemType: PaidItemType): string {
  if (itemType === 'missile') return 'text-[#B91C1C]';
  if (itemType === 'tank') return 'text-[#1D4ED8]';
  if (itemType === 'troops') return 'text-[#15803D]';
  return 'text-[#B45309]';
}

function getCategoryMeta(itemType: PaidItemType, lang: LanguageCode) {
  const dict = t(lang);
  if (itemType === 'missile') return { label: dict.itemTypeMissile, color: 'text-[#B91C1C]' };
  if (itemType === 'tank') return { label: dict.itemTypeTank, color: 'text-[#1D4ED8]' };
  if (itemType === 'troops') return { label: dict.itemTypeTroops, color: 'text-[#15803D]' };
  return { label: dict.itemTypeToken, color: 'text-[#B45309]' };
}

function getSpriteForSlot(
  slotId: VaultSlotId,
  sprites?: SpriteAtlas
): { src: string; alt: string; isTankComposite?: boolean } {
  switch (slotId) {
    case 'missile_1':
      return { src: sprites?.missile_1?.dataUrl || SPRITE_PATHS.missile_1, alt: 'Missile 1' };
    case 'missile_2':
      return { src: sprites?.missile_2?.dataUrl || SPRITE_PATHS.missile_2, alt: 'Missile 2' };
    case 'missile_3':
      return { src: sprites?.missile_3?.dataUrl || SPRITE_PATHS.missile_3, alt: 'Missile 3' };
    case 'tank':
      return {
        src: sprites?.tank?.dataUrl || SPRITE_PATHS.tank_hull,
        alt: 'Tank',
        isTankComposite: !sprites?.tank?.dataUrl,
      };
    case 'rifle_scout':
      return { src: sprites?.rifle_scout?.dataUrl || SPRITE_PATHS.rifle_scout, alt: 'Scout' };
    case 'rifle_square':
      return { src: sprites?.rifle_square?.dataUrl || SPRITE_PATHS.rifle_square, alt: 'Rifle' };
    case 'rifle_diamond':
      return { src: sprites?.rifle_diamond?.dataUrl || SPRITE_PATHS.rifle_diamond, alt: 'Ranger' };
    case 'rifle_elite':
      return { src: sprites?.rifle_elite?.dataUrl || SPRITE_PATHS.rifle_elite, alt: 'Guard' };
    case 'flag_bearer':
      return { src: sprites?.flag_bearer?.dataUrl || SPRITE_PATHS.flag_bearer, alt: 'Flag Bearer' };
    case 'bomber':
      return { src: sprites?.bomber?.dataUrl || SPRITE_PATHS.bomber, alt: 'Bomber' };
    case 'token':
    default:
      return { src: COIN_ICON_SRC, alt: 'Randor Token' };
  }
}

const SlotArtwork: React.FC<{
  slotId: VaultSlotId;
  sprites?: SpriteAtlas;
  testId?: string;
}> = ({ slotId, sprites, testId }) => {
  const info = getSpriteForSlot(slotId, sprites);
  if (info.isTankComposite) {
    return (
      <div
        className="w-10 h-10 shrink-0 relative flex items-center justify-center bg-[#EDE7DA] border border-[#24221C]/40 p-0.5 overflow-hidden"
        style={{ borderRadius: '6px' }}
        data-testid={testId}
      >
        <img src={SPRITE_PATHS.tank_hull} alt={info.alt} className="w-8 h-6 object-contain" />
        <img src={SPRITE_PATHS.tank_turret} alt="" className="absolute w-6 h-4 object-contain" />
      </div>
    );
  }
  return (
    <div
      className="w-10 h-10 shrink-0 flex items-center justify-center bg-[#EDE7DA] border border-[#24221C]/40 p-1"
      style={{ borderRadius: '6px' }}
      data-testid={testId}
    >
      <img src={info.src} alt={info.alt} className="w-full h-full object-contain" />
    </div>
  );
};

export const VaultMarketModal: React.FC<VaultMarketModalProps> = ({
  lang,
  initialTab = 'vault',
  sprites,
  session,
  balanceCents,
  items,
  demoVaultItems = [],
  systemCatalog = [],
  listings,
  activeTournamentId,
  inDemoMatch = false,
  onDeployVaultItem,
  onBurnToDemo,
  onDeployDemoVaultItem,
  onOpenWallet,
  onClose,
  onRefreshAll,
}) => {
  const dict = t(lang);
  const [tab, setTab] = useState<'vault' | 'demo_vault' | 'system' | 'market'>(initialTab);
  const [sellingItemId, setSellingItemId] = useState<string | null>(null);
  const [askingPriceUsd, setAskingPriceUsd] = useState('10');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const effectiveBalanceCents =
    typeof balanceCents === 'number' ? balanceCents : session?.balanceCents ?? 0;
  const ownedCountTotal = session ? items.length : 0;
  const demoOwnedCountTotal = session ? demoVaultItems.length : 0;

  const handleDeployItem = async (item: VaultItemRow) => {
    if (!onDeployVaultItem || !activeTournamentId) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusyId(item.id);
    try {
      await onDeployVaultItem(item);
      const localizedTitle = localizeEntityLabel(item.title, lang) || item.serial_code;
      setStatusMsg(dict.vaultDeployedMsg.replace('{title}', localizedTitle));
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'ITEM_DEPLOY_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleBurnItemForDemo = async (item: VaultItemRow, slotId: VaultSlotId) => {
    if (!onBurnToDemo) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusyId(item.id);
    try {
      await onBurnToDemo(item, slotId);
      setStatusMsg(dict.burnSuccessMsg);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'BURN_FOR_DEMO_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeployDemoItem = async (dItem: DemoVaultItemRow) => {
    if (!onDeployDemoVaultItem || !inDemoMatch) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setBusyId(dItem.id);
    try {
      await onDeployDemoVaultItem(dItem);
      const localizedTitle = localizeEntityLabel(dItem.title, lang) || getSlotLabel(dItem.slot_id, lang);
      setStatusMsg(dict.vaultDeployedMsg.replace('{title}', localizedTitle));
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'DEMO_ITEM_DEPLOY_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleBuySystemItem = async (catItem: SystemCatalogItemRow) => {
    if (!session) {
      setErrorMsg(dict.marketAuthToBuyErr);
      return;
    }
    if (effectiveBalanceCents < catItem.price_cents) {
      setErrorMsg(
        dict.marketInsufficientBalanceErr
          .replace('{balance}', formatUsdFromCents(effectiveBalanceCents))
          .replace('{price}', formatUsdFromCents(catItem.price_cents))
      );
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setBusyId(catItem.id);
    try {
      await buySystemCatalogItem(catItem.id);
      await onRefreshAll();
      const localizedTitle = localizeEntityLabel(catItem.title, lang);
      setStatusMsg(dict.systemPurchasedOkMsg.replace('{title}', localizedTitle));
      setTab('vault');
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'SYSTEM_MARKET_BUY_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitListing = async (itemId: string) => {
    if (!session) {
      setErrorMsg(dict.vaultAuthToSellErr);
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    const usd = Number(askingPriceUsd);
    const priceCents = Math.round(usd * 100);
    if (!Number.isFinite(priceCents) || priceCents < 100 || priceCents > 10_000_000) {
      setErrorMsg(dict.vaultMinPriceErr);
      return;
    }
    setBusyId(itemId);
    try {
      await listVaultItemOnMarket(itemId, priceCents);
      setSellingItemId(null);
      await onRefreshAll();
      setStatusMsg(dict.vaultListedOkMsg);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'LISTING_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelListing = async (listingId: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusyId(listingId);
    try {
      await cancelP2PMarketListing(listingId);
      await onRefreshAll();
      setStatusMsg(dict.vaultCancelledMsg);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'CANCEL_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setBusyId(null);
    }
  };

  const handleBuyListing = async (listing: P2PMarketListingRow) => {
    if (!session) {
      setErrorMsg(dict.marketAuthToBuyErr);
      return;
    }
    if (effectiveBalanceCents < listing.price_cents) {
      setErrorMsg(
        dict.marketInsufficientBalanceErr
          .replace('{balance}', formatUsdFromCents(effectiveBalanceCents))
          .replace('{price}', formatUsdFromCents(listing.price_cents))
      );
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setBusyId(listing.id);
    try {
      await buyP2PMarketListing(listing.id);
      await onRefreshAll();
      const localizedTitle = localizeEntityLabel(listing.title, lang);
      setStatusMsg(dict.marketPurchasedOkMsg.replace('{title}', localizedTitle));
      setTab('vault');
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'PURCHASE_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      data-testid="vault-market-modal"
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#F9F7F2] border-2 border-[#24221C] shadow-[6px_6px_0px_#24221C] overflow-hidden"
        style={{ borderRadius: '8px' }}
      >
        {/* Header: Vault + Demo Vault + System Market + Player P2P Market switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#EDE7DA] border-b-2 border-[#24221C]">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              data-testid="vault-tab-btn"
              onClick={() => setTab('vault')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-bold border border-[#24221C] cursor-pointer whitespace-nowrap ${
                tab === 'vault'
                  ? 'bg-[#24221C] text-white'
                  : 'bg-white hover:bg-[#F9F7F2] text-[#24221C]'
              }`}
              style={{ borderRadius: '6px' }}
            >
              <Package className="w-4 h-4" />
              <span>{dict.vaultTitle}</span>
              <span dir="ltr" className="font-mono-num text-[11px] opacity-85">
                ({ownedCountTotal})
              </span>
            </button>
            <button
              type="button"
              data-testid="demo-vault-tab-btn"
              onClick={() => setTab('demo_vault')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-bold border border-[#24221C] cursor-pointer whitespace-nowrap ${
                tab === 'demo_vault'
                  ? 'bg-[#D97706] text-white'
                  : 'bg-white hover:bg-[#F9F7F2] text-[#24221C]'
              }`}
              style={{ borderRadius: '6px' }}
            >
              <Flame className="w-4 h-4" />
              <span>{dict.demoVaultTab}</span>
              <span dir="ltr" className="font-mono-num text-[11px] opacity-85">
                ({demoOwnedCountTotal})
              </span>
            </button>
            <button
              type="button"
              data-testid="system-market-tab-btn"
              onClick={() => setTab('system')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-bold border border-[#24221C] cursor-pointer whitespace-nowrap ${
                tab === 'system'
                  ? 'bg-[#15803D] text-white'
                  : 'bg-white hover:bg-[#F9F7F2] text-[#24221C]'
              }`}
              style={{ borderRadius: '6px' }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{dict.systemMarketShopTab}</span>
              <span dir="ltr" className="font-mono-num text-[11px] opacity-85">
                ({Math.max(COMPETITIVE_VAULT_SLOTS.length, systemCatalog.length)})
              </span>
            </button>
            <button
              type="button"
              data-testid="p2p-market-tab-btn"
              onClick={() => setTab('market')}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-bold border border-[#24221C] cursor-pointer whitespace-nowrap ${
                tab === 'market'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-white hover:bg-[#F9F7F2] text-[#24221C]'
              }`}
              style={{ borderRadius: '6px' }}
            >
              <Store className="w-4 h-4" />
              <span>{dict.p2pMarketTab}</span>
              <span dir="ltr" className="font-mono-num text-[11px] opacity-85">
                ({listings.length})
              </span>
            </button>
          </div>

          <button
            type="button"
            data-testid="close-vault-modal"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center bg-white hover:bg-[#FEE2E2] border border-[#24221C] cursor-pointer"
            style={{ borderRadius: '6px' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex flex-col gap-3">
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#EDE7DA] border border-[#24221C]/30 text-[11px] sm:text-xs font-medium text-[#24221C]"
            style={{ borderRadius: '6px' }}
          >
            <span>
              {tab === 'vault'
                ? dict.vaultCompetitiveNotice
                : tab === 'demo_vault'
                  ? dict.demoVaultEmptyText
                  : tab === 'system'
                    ? dict.systemMarketOnlyNotice
                    : dict.p2pOnlyNotice}
            </span>
            {tab === 'vault' && (
              <button
                type="button"
                data-testid="vault-go-system-market-btn"
                onClick={() => setTab('system')}
                className="px-2.5 py-1 text-[11px] font-bold bg-[#15803D] hover:bg-[#166534] text-white border border-[#24221C] cursor-pointer whitespace-nowrap"
                style={{ borderRadius: '5px' }}
              >
                {dict.goToSystemMarketBtn}
              </button>
            )}
          </div>

          {errorMsg && (
            <div
              className="px-3 py-2 text-xs font-bold bg-[#FEE2E2] text-[#991B1B] border border-[#991B1B]"
              style={{ borderRadius: '6px' }}
            >
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div
              className="px-3 py-2 text-xs font-bold bg-[#DCFCE7] text-[#166534] border border-[#166534]"
              style={{ borderRadius: '6px' }}
            >
              {statusMsg}
            </div>
          )}

          {(tab === 'system' || tab === 'market') && (
            <div
              data-testid="p2p-wallet-balance-bar"
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white border-2 border-[#24221C]"
              style={{ borderRadius: '6px' }}
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#24221C]">
                <Wallet className="w-4 h-4 text-[#15803D]" />
                <span>{dict.p2pWalletBalanceLabel}:</span>
                <span
                  data-testid="p2p-wallet-balance-value"
                  dir="ltr"
                  className="font-mono-num text-sm font-extrabold text-[#15803D]"
                >
                  {session ? formatUsdFromCents(effectiveBalanceCents) : '$0'}
                </span>
              </div>
              {onOpenWallet && (
                <button
                  type="button"
                  data-testid="p2p-open-wallet-btn"
                  onClick={onOpenWallet}
                  className="px-2.5 py-1 text-[11px] font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border border-[#24221C] cursor-pointer"
                  style={{ borderRadius: '5px' }}
                >
                  {session ? dict.p2pTopUpBtn : dict.walletBtn}
                </button>
              )}
            </div>
          )}

          {tab === 'vault' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" data-testid="vault-individual-slots">
              {COMPETITIVE_VAULT_SLOTS.map((slot) => {
                const slotLabel = getSlotLabel(slot.id, lang);
                const catColor = getSlotCategoryColor(slot.dbItemType);
                const catMeta = getCategoryMeta(slot.dbItemType, lang);
                const slotItems = session ? items.filter((it) => resolveVaultSlotId(it) === slot.id) : [];

                return (
                  <section
                    key={slot.id}
                    data-testid={`vault-slot-${slot.id}`}
                    className="p-2.5 bg-white border-2 border-[#24221C] shadow-[3px_3px_0px_#24221C] flex flex-col gap-2"
                    style={{ borderRadius: '6px' }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#24221C]/15">
                      <div className="flex items-center gap-2 min-w-0">
                        <SlotArtwork slotId={slot.id} sprites={sprites} testId={`vault-art-${slot.id}`} />
                        <div className="flex flex-col min-w-0">
                          <h3 className={`text-xs font-extrabold truncate ${catColor}`}>{slotLabel}</h3>
                          <span className="text-[9.5px] font-bold text-[#3E3A30] truncate">
                            {catMeta.label} · {dict.competitiveOnlyBadge}
                          </span>
                        </div>
                      </div>
                      <span
                        data-testid={`vault-slot-count-${slot.id}`}
                        dir="ltr"
                        className="px-2 py-0.5 text-xs font-mono-num font-extrabold bg-[#EDE7DA] text-[#24221C] border border-[#24221C] shrink-0"
                        style={{ borderRadius: '5px' }}
                      >
                        {slotItems.length}
                      </span>
                    </div>

                    {slotItems.length === 0 ? (
                      <p className="text-[11px] text-[#3E3A30] leading-snug py-0.5">{dict.emptyVaultText}</p>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {slotItems.map((item) => {
                          const isListingFormOpen = sellingItemId === item.id;
                          return (
                            <div
                              key={item.id}
                              data-testid={`vault-item-${item.id}`}
                              className="p-2 bg-[#F9F7F2] border border-[#24221C]/50 flex flex-col gap-1.5"
                              style={{ borderRadius: '5px' }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-extrabold text-[#24221C] truncate">
                                  {localizeEntityLabel(item.title, lang) || slotLabel}
                                </span>
                                <span dir="ltr" className="text-[10px] font-mono-num text-[#3E3A30] shrink-0">
                                  {item.rarity.toUpperCase()} · {item.serial_code}
                                </span>
                              </div>

                              {item.status === 'listed' && item.listing_id ? (
                                <div className="flex items-center justify-between gap-2">
                                  <span dir="ltr" className="text-xs font-mono-num font-bold text-[#1D4ED8]">
                                    {formatUsdFromCents(item.listing_price_cents ?? 0)}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={busyId === item.listing_id}
                                    onClick={() => handleCancelListing(item.listing_id!)}
                                    className="px-2.5 py-1 text-[11px] font-bold bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] border border-[#24221C] cursor-pointer"
                                    style={{ borderRadius: '5px' }}
                                  >
                                    {dict.cancelListingBtn}
                                  </button>
                                </div>
                              ) : isListingFormOpen ? (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={1}
                                    step="0.5"
                                    data-testid="vault-sell-price-input"
                                    value={askingPriceUsd}
                                    onChange={(e) => setAskingPriceUsd(e.target.value)}
                                    className="w-20 px-2 py-1 text-xs font-mono-num bg-white border border-[#24221C]"
                                    style={{ borderRadius: '5px' }}
                                    dir="ltr"
                                  />
                                  <button
                                    type="button"
                                    data-testid="confirm-list-item-btn"
                                    disabled={busyId === item.id}
                                    onClick={() => handleSubmitListing(item.id)}
                                    className="flex-1 py-1 text-[11px] font-bold bg-[#15803D] text-white border border-[#24221C] cursor-pointer whitespace-nowrap"
                                    style={{ borderRadius: '5px' }}
                                  >
                                    {dict.submitListingBtn}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSellingItemId(null)}
                                    className="px-2 py-1 text-[11px] font-bold bg-white border border-[#24221C]/40 cursor-pointer"
                                    style={{ borderRadius: '5px' }}
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : (
                                <div className="flex flex-col gap-1">
                                  {activeTournamentId && onDeployVaultItem && (
                                    <button
                                      type="button"
                                      data-testid={`deploy-vault-item-${item.serial_code}`}
                                      disabled={busyId === item.id}
                                      onClick={() => handleDeployItem(item)}
                                      className="w-full py-1 px-2 flex items-center justify-center gap-1.5 text-[11px] font-bold bg-[#15803D] hover:bg-[#166534] text-white border border-[#24221C] cursor-pointer"
                                      style={{ borderRadius: '5px' }}
                                    >
                                      <Swords className="w-3.5 h-3.5" />
                                      <span>{dict.deployInMatchBtn}</span>
                                    </button>
                                  )}
                                  {item.status === 'inventory' && onBurnToDemo && (
                                    <button
                                      type="button"
                                      data-testid={`burn-vault-item-${item.serial_code}`}
                                      disabled={busyId === item.id}
                                      onClick={() => handleBurnItemForDemo(item, slot.id)}
                                      className="w-full py-1 px-2 flex items-center justify-center gap-1.5 text-[11px] font-bold bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] border border-[#24221C] cursor-pointer"
                                      style={{ borderRadius: '5px' }}
                                    >
                                      <Flame className="w-3.5 h-3.5 text-[#D97706]" />
                                      <span>{dict.burnForDemoBtn}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    data-testid={`sell-vault-item-btn-${item.serial_code}`}
                                    onClick={() => {
                                      setSellingItemId(item.id);
                                      setAskingPriceUsd('10');
                                    }}
                                    className="w-full py-1 px-2 flex items-center justify-center gap-1.5 text-[11px] font-bold bg-[#EDE7DA] hover:bg-[#E2D9C5] text-[#24221C] border border-[#24221C] cursor-pointer"
                                    style={{ borderRadius: '5px' }}
                                  >
                                    <Tag className="w-3.5 h-3.5 text-[#1D4ED8]" />
                                    <span>{dict.sellInMarketBtn}</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {tab === 'demo_vault' && (
            <>
              {!session || demoVaultItems.length === 0 ? (
                <div
                  data-testid="demo-vault-empty-state"
                  className="p-5 bg-white border border-dashed border-[#24221C]/40 text-xs sm:text-sm text-[#3E3A30] text-center"
                  style={{ borderRadius: '6px' }}
                >
                  {dict.demoVaultEmptyText}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" data-testid="demo-vault-grid">
                  {demoVaultItems.map((dItem) => {
                    const catMeta = getCategoryMeta(dItem.item_type, lang);
                    const displayTitle =
                      localizeEntityLabel(dItem.title, lang) || getSlotLabel(dItem.slot_id, lang);
                    return (
                      <div
                        key={dItem.id}
                        data-testid={`demo-vault-item-${dItem.id}`}
                        className="p-3 bg-white border-2 border-[#24221C] shadow-[3px_3px_0px_#24221C] flex flex-col justify-between gap-2.5"
                        style={{ borderRadius: '6px' }}
                      >
                        <div className="flex items-start gap-2">
                          <SlotArtwork slotId={dItem.slot_id} sprites={sprites} />
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-extrabold text-[#24221C] truncate">
                              {displayTitle}
                            </span>
                            <span className={`text-[10.5px] font-bold ${catMeta.color}`}>
                              {catMeta.label} · {dItem.rarity.toUpperCase()}
                            </span>
                            <span dir="ltr" className="text-[10px] font-mono-num text-[#3E3A30]">
                              {dItem.serial_code}
                            </span>
                            {dItem.metadata?.coinsAmount ? (
                              <span dir="ltr" className="text-[10.5px] font-mono-num text-[#92400E] font-bold">
                                +{Number(dItem.metadata.coinsAmount).toLocaleString('en-US')} Coins
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {inDemoMatch && onDeployDemoVaultItem ? (
                          <button
                            type="button"
                            data-testid={`deploy-demo-item-${dItem.id}`}
                            disabled={busyId === dItem.id}
                            onClick={() => handleDeployDemoItem(dItem)}
                            className="w-full py-1.5 px-2 flex items-center justify-center gap-1.5 text-xs font-bold bg-[#D97706] hover:bg-[#B45309] text-white border border-[#24221C] cursor-pointer"
                            style={{ borderRadius: '5px' }}
                          >
                            <Swords className="w-3.5 h-3.5" />
                            <span>{busyId === dItem.id ? '…' : dict.deployInDemoBtn}</span>
                          </button>
                        ) : (
                          <div
                            className="w-full py-1 px-2 text-center text-[11px] font-bold bg-[#FEF3C7] text-[#92400E] border border-[#D97706]/40"
                            style={{ borderRadius: '5px' }}
                          >
                            {dict.demoVaultTab}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'system' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" data-testid="system-market-grid">
              {(() => {
                const matchedIds = new Set<string>();
                const slotCards = COMPETITIVE_VAULT_SLOTS.map((slot) => {
                  const catItem = systemCatalog.find(
                    (c) => c.slot_id === slot.id || resolveVaultSlotId(c) === slot.id
                  );
                  if (catItem) matchedIds.add(catItem.id);
                  return { slot, catItem };
                });
                const extraCatalog = systemCatalog.filter((c) => !matchedIds.has(c.id));

                return (
                  <>
                    {slotCards.map(({ slot, catItem }) => {
                      const slotLabel = getSlotLabel(slot.id, lang);
                      const catMeta = getCategoryMeta(catItem?.item_type ?? slot.dbItemType, lang);
                      const displayTitle = catItem
                        ? localizeEntityLabel(catItem.title, lang) || slotLabel
                        : slotLabel;

                      return (
                        <div
                          key={catItem ? catItem.id : `fixed-${slot.id}`}
                          data-testid={catItem ? `system-item-${catItem.id}` : `system-slot-${slot.id}`}
                          className="p-3 bg-white border-2 border-[#24221C] shadow-[3px_3px_0px_#24221C] flex flex-col justify-between gap-2.5"
                          style={{ borderRadius: '6px' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <SlotArtwork slotId={slot.id} sprites={sprites} />
                              <div className="flex flex-col min-w-0">
                                <span className="text-xs font-extrabold text-[#24221C] truncate">
                                  {displayTitle}
                                </span>
                                <span className={`text-[10.5px] font-bold ${catMeta.color}`}>
                                  {catMeta.label}
                                  {catItem ? ` · ${catItem.rarity.toUpperCase()}` : ''}
                                </span>
                                {catItem?.metadata?.coinsAmount ? (
                                  <span dir="ltr" className="text-[10.5px] font-mono-num text-[#92400E] font-bold">
                                    +{Number(catItem.metadata.coinsAmount).toLocaleString('en-US')} Coins
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            {catItem && (
                              <span dir="ltr" className="text-sm font-mono-num font-extrabold text-[#15803D] shrink-0">
                                {formatUsdFromCents(catItem.price_cents)}
                              </span>
                            )}
                          </div>

                          {catItem ? (
                            <button
                              type="button"
                              data-testid={`buy-system-item-${catItem.id}`}
                              disabled={busyId === catItem.id}
                              onClick={() => handleBuySystemItem(catItem)}
                              className="w-full py-1.5 text-xs font-bold bg-[#15803D] hover:bg-[#166534] text-white border border-[#24221C] cursor-pointer"
                              style={{ borderRadius: '5px' }}
                            >
                              {busyId === catItem.id
                                ? '…'
                                : `${dict.buyToVaultBtn} (${formatUsdFromCents(catItem.price_cents)})`}
                            </button>
                          ) : (
                            <div
                              data-testid={`system-slot-pending-${slot.id}`}
                              className="w-full py-1.5 text-center text-[11px] font-bold bg-[#EDE7DA] text-[#3E3A30] border border-[#24221C]/40"
                              style={{ borderRadius: '5px' }}
                            >
                              {dict.systemDbPricePending}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {extraCatalog.map((catItem) => {
                      const catMeta = getCategoryMeta(catItem.item_type, lang);
                      const displayTitle =
                        localizeEntityLabel(catItem.title, lang) || getSlotLabel(catItem.slot_id, lang);
                      return (
                        <div
                          key={catItem.id}
                          data-testid={`system-item-${catItem.id}`}
                          className="p-3 bg-white border-2 border-[#24221C] shadow-[3px_3px_0px_#24221C] flex flex-col justify-between gap-2.5"
                          style={{ borderRadius: '6px' }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <SlotArtwork slotId={catItem.slot_id} sprites={sprites} />
                              <div className="flex flex-col min-w-0">
                                <span className="text-xs font-extrabold text-[#24221C] truncate">
                                  {displayTitle}
                                </span>
                                <span className={`text-[10.5px] font-bold ${catMeta.color}`}>
                                  {catMeta.label} · {catItem.rarity.toUpperCase()}
                                </span>
                                {catItem.metadata?.coinsAmount ? (
                                  <span dir="ltr" className="text-[10.5px] font-mono-num text-[#92400E] font-bold">
                                    +{Number(catItem.metadata.coinsAmount).toLocaleString('en-US')} Coins
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            <span dir="ltr" className="text-sm font-mono-num font-extrabold text-[#15803D] shrink-0">
                              {formatUsdFromCents(catItem.price_cents)}
                            </span>
                          </div>

                          <button
                            type="button"
                            data-testid={`buy-system-item-${catItem.id}`}
                            disabled={busyId === catItem.id}
                            onClick={() => handleBuySystemItem(catItem)}
                            className="w-full py-1.5 text-xs font-bold bg-[#15803D] hover:bg-[#166534] text-white border border-[#24221C] cursor-pointer"
                            style={{ borderRadius: '5px' }}
                          >
                            {busyId === catItem.id
                              ? '…'
                              : `${dict.buyToVaultBtn} (${formatUsdFromCents(catItem.price_cents)})`}
                          </button>
                        </div>
                      );
                    })}
                  </>
                );
              })()}
            </div>
          )}

          {tab === 'market' && (
            <>
              {listings.length === 0 ? (
                <div
                  data-testid="p2p-market-empty-state"
                  className="p-5 bg-white border border-dashed border-[#24221C]/40 text-xs sm:text-sm text-[#3E3A30] text-center"
                  style={{ borderRadius: '6px' }}
                >
                  {dict.emptyMarketText}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {listings.map((lst) => {
                    const slotId = resolveVaultSlotId(lst);
                    const cat = getCategoryMeta(lst.item_type, lang);
                    const isOwnListing = Boolean(session && lst.seller_id === session.userId);
                    const displayTitle = localizeEntityLabel(lst.title, lang) || getSlotLabel(slotId, lang);

                    return (
                      <div
                        key={lst.id}
                        data-testid={`p2p-listing-${lst.serial_code}`}
                        className="p-3 bg-white border border-[#24221C] flex flex-col justify-between gap-2.5"
                        style={{ borderRadius: '6px' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <SlotArtwork slotId={slotId} sprites={sprites} />
                            <div className="flex flex-col">
                              <span className="text-xs sm:text-sm font-extrabold text-[#24221C]">
                                {displayTitle}
                              </span>
                              <span className="text-[11px] font-mono-num text-[#3E3A30]">
                                {cat.label} · {lst.rarity.toUpperCase()} · {lst.serial_code}
                              </span>
                              <span className="text-[11px] text-[#3E3A30]">
                                {dict.sellerLabel}: <strong>{lst.seller_username}</strong>
                              </span>
                            </div>
                          </div>
                          <span dir="ltr" className="text-sm font-mono-num font-extrabold text-[#15803D]">
                            {formatUsdFromCents(lst.price_cents)}
                          </span>
                        </div>

                        {isOwnListing ? (
                          <button
                            type="button"
                            disabled={busyId === lst.id}
                            onClick={() => handleCancelListing(lst.id)}
                            className="w-full py-1.5 text-xs font-bold bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] border border-[#24221C] cursor-pointer"
                            style={{ borderRadius: '5px' }}
                          >
                            {dict.cancelListingBtn}
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid={`buy-p2p-listing-${lst.serial_code}`}
                            disabled={busyId === lst.id}
                            onClick={() => handleBuyListing(lst)}
                            className="w-full py-1.5 text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border border-[#24221C] cursor-pointer"
                            style={{ borderRadius: '5px' }}
                          >
                            {dict.buyFromPlayerBtn} ({formatUsdFromCents(lst.price_cents)})
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
