import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Heart,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { LanguageCode } from '../game/types';
import { localizeApiError, t } from '../i18n/translations';
import {
  DonationRow,
  PaidHealthResponse,
  PaidUserSession,
  PolPriceQuote,
  fetchDonations,
  verifyPolygonDonation,
} from '../utils/paidApi';
import {
  MIN_DONATION_POL,
  WalletProviderId,
  WalletSignerSession,
  connectWeb3Signer,
  getWalletDeepLink,
} from '../utils/web3Wallet';
import { formatUsdFromCents, shortenWalletAddress } from './PaidTopBar';

interface DonateModalProps {
  lang: LanguageCode;
  health: PaidHealthResponse | null;
  polQuote: PolPriceQuote | null;
  session: PaidUserSession | null;
  signer: WalletSignerSession | null;
  onSignerConnected?: (activeSigner: WalletSignerSession) => void;
  onClose: () => void;
}

const PROVIDERS: ReadonlyArray<{ id: WalletProviderId; iconSrc: string }> = [
  { id: 'trust_wallet', iconSrc: '/assets/aistudio/trust-wallet_e8781f11.svg' },
  { id: 'metamask', iconSrc: '/assets/aistudio/metamask_cd6a85f5.svg' },
  { id: 'walletconnect', iconSrc: '/assets/aistudio/walletconnect_025c4447.svg' },
];

const DONATION_PRESETS = [10, 25, 50, 100] as const;

export const DonateModal: React.FC<DonateModalProps> = ({
  lang,
  health,
  polQuote,
  session,
  signer,
  onSignerConnected,
  onClose,
}) => {
  const dict = t(lang);

  const [localSigner, setLocalSigner] = useState<WalletSignerSession | null>(signer);
  const activeSigner = signer ?? localSigner;

  const [busyProvider, setBusyProvider] = useState<WalletProviderId | null>(null);
  const [wcProjectIdInput, setWcProjectIdInput] = useState('');
  const [showWcProjectInput, setShowWcProjectInput] = useState(false);

  const [donations, setDonations] = useState<DonationRow[]>([]);
  const [dbTreasury, setDbTreasury] = useState<string>('');
  const [loadingFeed, setLoadingFeed] = useState(false);

  const [polAmount, setPolAmount] = useState('10');
  const [note, setNote] = useState('');
  const [txHashInput, setTxHashInput] = useState('');
  const [senderWalletInput, setSenderWalletInput] = useState(
    activeSigner?.address ?? session?.walletAddress ?? ''
  );
  const [copiedTreasury, setCopiedTreasury] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadFeed = async () => {
    setLoadingFeed(true);
    try {
      const res = await fetchDonations();
      setDonations(res.donations ?? []);
      setDbTreasury((res.treasuryAddress ?? '').trim());
    } catch {
      // keep existing state on transient errors
    } finally {
      setLoadingFeed(false);
    }
  };

  useEffect(() => {
    void loadFeed();
  }, []);

  useEffect(() => {
    if (activeSigner?.address && !senderWalletInput) {
      setSenderWalletInput(activeSigner.address);
    } else if (session?.walletAddress && !senderWalletInput) {
      setSenderWalletInput(session.walletAddress);
    }
  }, [activeSigner?.address, session?.walletAddress, senderWalletInput]);

  const treasuryAddress = (
    dbTreasury ||
    polQuote?.treasuryAddress ||
    health?.chain.treasuryAddress ||
    ''
  ).trim();

  const parsedPol = Number(polAmount);
  const isAmountValid = Number.isFinite(parsedPol) && parsedPol >= MIN_DONATION_POL;
  const polPriceUsd =
    typeof polQuote?.polUsdPrice === 'number' && polQuote.polUsdPrice > 0
      ? polQuote.polUsdPrice
      : 0;
  const estimatedUsd = isAmountValid && polPriceUsd > 0 ? parsedPol * polPriceUsd : 0;

  const getProviderLabel = (id: WalletProviderId): string => {
    if (id === 'walletconnect') return dict.connectWalletConnect;
    if (id === 'trust_wallet') return dict.connectTrustWallet;
    return dict.connectMetaMask;
  };

  const handleCopyTreasury = async () => {
    if (!treasuryAddress) return;
    try {
      await navigator.clipboard.writeText(treasuryAddress);
      setCopiedTreasury(true);
      setTimeout(() => setCopiedTreasury(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleConnect = async (providerId: WalletProviderId) => {
    setErrorMsg(null);
    setStatusMsg(null);
    setBusyProvider(providerId);
    try {
      const nextSigner = await connectWeb3Signer(providerId, {
        walletConnectProjectId: wcProjectIdInput.trim() || undefined,
      });
      setLocalSigner(nextSigner);
      setSenderWalletInput(nextSigner.address);
      onSignerConnected?.(nextSigner);
      setStatusMsg(dict.walletConnectedMsg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'CONNECT_FAILED';
      if (msg === 'WALLETCONNECT_PROJECT_ID_REQUIRED') {
        setShowWcProjectInput(true);
      }
      setErrorMsg(localizeApiError(msg, lang));
    } finally {
      setBusyProvider(null);
    }
  };

  const handleSendDonation = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!treasuryAddress) {
      setErrorMsg(dict.treasuryNotConfiguredMsg);
      return;
    }
    if (!isAmountValid) {
      setErrorMsg(dict.donateMinError);
      return;
    }
    if (!activeSigner) {
      setErrorMsg(dict.connectWalletFirstErr);
      return;
    }
    setSubmitting(true);
    try {
      const txHash = await activeSigner.sendPolDonation(treasuryAddress, String(parsedPol));
      setTxHashInput(txHash);
      setSenderWalletInput(activeSigner.address);
      setStatusMsg(dict.polTxSentMsg.replace('{pol}', String(parsedPol)));
      // Attempt automatic verification right after broadcast; user can re-verify once mined
      try {
        const verified = await verifyPolygonDonation({
          txHash,
          walletAddress: activeSigner.address,
          note: note.trim() || undefined,
        });
        setStatusMsg(dict.donateSuccessMsg.replace('{pol}', verified.polAmount));
        setTxHashInput('');
        setNote('');
        await loadFeed();
      } catch {
        // Transaction may still be confirming on Polygon RPC; txHash stays filled for manual verify
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'DONATION_TX_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyHash = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!treasuryAddress) {
      setErrorMsg(dict.treasuryNotConfiguredMsg);
      return;
    }
    const senderWallet = (
      senderWalletInput.trim() ||
      activeSigner?.address ||
      session?.walletAddress ||
      ''
    ).trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(senderWallet)) {
      setErrorMsg(dict.connectSenderWalletErr);
      return;
    }
    setSubmitting(true);
    try {
      const verified = await verifyPolygonDonation({
        txHash: txHashInput.trim(),
        walletAddress: senderWallet,
        note: note.trim() || undefined,
      });
      setStatusMsg(dict.donateSuccessMsg.replace('{pol}', verified.polAmount));
      setTxHashInput('');
      setNote('');
      await loadFeed();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'DONATION_VERIFY_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      data-testid="donate-modal"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#F9F7F2] border-2 border-[#24221C] shadow-[6px_6px_0px_#24221C] overflow-hidden"
        style={{ borderRadius: '8px' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#EDE7DA] border-b-2 border-[#24221C]">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-[#B91C1C]" />
            <h2 className="text-sm sm:text-base font-extrabold text-[#24221C]">
              {dict.donateModalTitle}
            </h2>
          </div>
          <button
            type="button"
            data-testid="close-donate-modal"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center bg-white hover:bg-[#FEE2E2] border border-[#24221C] cursor-pointer"
            style={{ borderRadius: '6px' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex flex-col gap-4">
          <div
            className="px-3 py-2 bg-[#EDE7DA] border border-[#24221C]/40 text-xs font-medium text-[#24221C] leading-relaxed"
            style={{ borderRadius: '6px' }}
          >
            {dict.donateSubtitle}
          </div>

          {/* DB-Configured Polygon Receiving Wallet */}
          <section className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#3E3A30]">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#15803D]" />
                <span>Polygon Mainnet (Chain 137 · POL ≥ 10)</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  void loadFeed();
                }}
                className="flex items-center gap-1 text-[11px] font-bold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingFeed ? 'animate-spin' : ''}`} />
                <span>{dict.recentDonationsTitle}</span>
              </button>
            </div>

            {treasuryAddress ? (
              <div
                className="flex items-center justify-between gap-2 px-3 py-2 bg-white border border-[#24221C]"
                style={{ borderRadius: '6px' }}
              >
                <span
                  dir="ltr"
                  data-testid="donate-treasury-address"
                  className="text-xs font-mono-num font-bold text-[#24221C] break-all"
                >
                  {treasuryAddress}
                </span>
                <button
                  type="button"
                  onClick={handleCopyTreasury}
                  aria-label="Copy Receiving Wallet"
                  className="shrink-0 w-7 h-7 flex items-center justify-center bg-[#EDE7DA] border border-[#24221C]/60 cursor-pointer"
                  style={{ borderRadius: '5px' }}
                >
                  {copiedTreasury ? (
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            ) : (
              <div
                data-testid="donate-treasury-missing"
                className="px-3 py-2 text-xs font-bold bg-[#FEF3C7] text-[#92400E] border border-[#D97706]"
                style={{ borderRadius: '6px' }}
              >
                {dict.treasuryNotConfiguredMsg}
              </div>
            )}
          </section>

          {/* Connect Wallet Cluster */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#24221C]">
              <span className="flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-[#1D4ED8]" />
                <span>
                  {activeSigner
                    ? shortenWalletAddress(activeSigner.address)
                    : dict.connectWalletFirstErr}
                </span>
              </span>
              {activeSigner && (
                <span
                  dir="ltr"
                  data-testid="donate-connected-wallet"
                  className="text-[11px] font-mono-num font-bold text-[#15803D]"
                >
                  {activeSigner.address}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PROVIDERS.map((p) => {
                const active = activeSigner?.providerId === p.id;
                const deepLink = getWalletDeepLink(p.id);
                return (
                  <div key={p.id} className="flex flex-col gap-1">
                    <button
                      type="button"
                      data-testid={`donate-connect-${p.id}`}
                      disabled={busyProvider !== null}
                      onClick={() => handleConnect(p.id)}
                      className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold border-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#15803D] text-white border-[#24221C]'
                          : 'bg-white hover:bg-[#EDE7DA] text-[#24221C] border-[#24221C]'
                      }`}
                      style={{ borderRadius: '6px' }}
                    >
                      <span className="flex items-center gap-2">
                        <img
                          src={p.iconSrc}
                          alt={getProviderLabel(p.id)}
                          className="w-6 h-6 shrink-0 object-contain bg-white rounded-[4px] p-0.5"
                        />
                        <span>{getProviderLabel(p.id)}</span>
                      </span>
                      {busyProvider === p.id && <span className="text-[11px]">…</span>}
                    </button>
                    {deepLink && !activeSigner && (
                      <a
                        href={deepLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-[#1D4ED8] hover:underline flex items-center justify-end gap-1 px-1"
                      >
                        <span>{dict.mobileDappLabel}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>

            {showWcProjectInput && (
              <div
                className="flex items-center gap-2 p-2 bg-[#EDE7DA] border border-[#24221C]/40"
                style={{ borderRadius: '5px' }}
              >
                <input
                  type="text"
                  value={wcProjectIdInput}
                  onChange={(e) => setWcProjectIdInput(e.target.value)}
                  placeholder="WalletConnect Cloud Project ID"
                  className="flex-1 px-2 py-1 text-xs font-mono-num bg-white border border-[#24221C]"
                  style={{ borderRadius: '4px' }}
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => handleConnect('walletconnect')}
                  className="px-3 py-1 text-xs font-bold bg-[#1D4ED8] text-white border border-[#24221C] cursor-pointer"
                  style={{ borderRadius: '4px' }}
                >
                  QR
                </button>
              </div>
            )}
          </section>

          {errorMsg && (
            <div
              data-testid="donate-error-msg"
              className="px-3 py-2 text-xs font-bold bg-[#FEE2E2] text-[#991B1B] border border-[#991B1B]"
              style={{ borderRadius: '6px' }}
            >
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div
              data-testid="donate-status-msg"
              className="px-3 py-2 text-xs font-bold bg-[#DCFCE7] text-[#166534] border border-[#166534]"
              style={{ borderRadius: '6px' }}
            >
              {statusMsg}
            </div>
          )}

          {/* Donation Amount >= 10 POL & Send / Verify */}
          <form
            onSubmit={handleVerifyHash}
            className="p-3 bg-white border-2 border-[#24221C] flex flex-col gap-2.5"
            style={{ borderRadius: '6px' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="donate-pol-amount"
                className="text-xs font-extrabold text-[#24221C]"
              >
                {dict.donateAmountPolLabel}
              </label>
              {estimatedUsd > 0 && (
                <span dir="ltr" className="text-[11px] font-mono-num font-bold text-[#15803D]">
                  ≈ ${estimatedUsd.toFixed(2)} USD
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                id="donate-pol-amount"
                data-testid="donate-pol-input"
                type="number"
                min={MIN_DONATION_POL}
                step="1"
                value={polAmount}
                onChange={(e) => {
                  setPolAmount(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="w-24 px-2.5 py-1.5 text-sm font-mono-num font-bold bg-[#F9F7F2] border border-[#24221C]"
                style={{ borderRadius: '5px' }}
                dir="ltr"
              />
              {DONATION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`donate-preset-${preset}`}
                  onClick={() => {
                    setPolAmount(String(preset));
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-mono-num font-bold border cursor-pointer ${
                    parsedPol === preset
                      ? 'bg-[#24221C] text-white border-[#24221C]'
                      : 'bg-[#EDE7DA] hover:bg-[#E2D9C5] text-[#24221C] border-[#24221C]/50'
                  }`}
                  style={{ borderRadius: '5px' }}
                >
                  {preset} POL
                </button>
              ))}
            </div>

            {!isAmountValid && (
              <p className="text-[11px] font-bold text-[#B91C1C]" data-testid="donate-min-warning">
                {dict.donateMinError}
              </p>
            )}

            <input
              type="text"
              maxLength={160}
              data-testid="donate-note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={dict.donateNoteLabel}
              className="w-full px-2.5 py-1.5 text-xs bg-[#F9F7F2] border border-[#24221C]/60"
              style={{ borderRadius: '5px' }}
            />

            <button
              type="button"
              data-testid="donate-send-btn"
              disabled={submitting || !treasuryAddress || !isAmountValid || !activeSigner}
              onClick={handleSendDonation}
              className="w-full py-2 text-xs sm:text-sm font-bold bg-[#B91C1C] hover:bg-[#991B1B] disabled:bg-[#9CA3AF] text-white border border-[#24221C] cursor-pointer flex items-center justify-center gap-2"
              style={{ borderRadius: '5px' }}
            >
              <Heart className="w-4 h-4" />
              <span>
                {dict.donateSendBtn} ({isAmountValid ? `${parsedPol} POL` : '≥ 10 POL'})
              </span>
            </button>

            <div className="pt-2 border-t border-[#24221C]/15 flex flex-col gap-1.5">
              <input
                type="text"
                data-testid="donate-sender-wallet-input"
                value={senderWalletInput}
                onChange={(e) => setSenderWalletInput(e.target.value)}
                placeholder="0x... Sender Polygon Wallet"
                className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-[#F9F7F2] border border-[#24221C]/60"
                style={{ borderRadius: '5px' }}
                dir="ltr"
              />
              <div className="flex flex-col sm:flex-row gap-1.5">
                <input
                  type="text"
                  data-testid="donate-txhash-input"
                  value={txHashInput}
                  onChange={(e) => setTxHashInput(e.target.value)}
                  placeholder="0x... Polygon Donation TxHash"
                  className="flex-1 px-2.5 py-1.5 text-xs font-mono-num bg-[#F9F7F2] border border-[#24221C]/60"
                  style={{ borderRadius: '5px' }}
                  dir="ltr"
                />
                <button
                  type="submit"
                  data-testid="donate-verify-hash-btn"
                  disabled={submitting || !treasuryAddress || !txHashInput.trim()}
                  className="px-3 py-1.5 text-xs font-bold bg-[#15803D] disabled:bg-[#9CA3AF] text-white border border-[#24221C] cursor-pointer whitespace-nowrap"
                  style={{ borderRadius: '5px' }}
                >
                  {dict.donateVerifyHashBtn}
                </button>
              </div>
            </div>
          </form>

          {/* Recent Verified Donations Feed */}
          <section className="flex flex-col gap-1.5">
            <h3 className="text-xs font-extrabold text-[#24221C]">{dict.recentDonationsTitle}</h3>
            {donations.length === 0 ? (
              <p className="text-xs text-[#3E3A30] py-1">—</p>
            ) : (
              <div
                className="max-h-36 overflow-y-auto border border-[#24221C]/30 bg-white divide-y divide-[#24221C]/10"
                style={{ borderRadius: '6px' }}
                data-testid="donate-history-list"
              >
                {donations.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span dir="ltr" className="font-mono-num font-bold text-[#24221C] shrink-0">
                        {shortenWalletAddress(d.wallet_address)}
                      </span>
                      {d.note && (
                        <span className="text-[#3E3A30] truncate">{d.note}</span>
                      )}
                    </div>
                    <span dir="ltr" className="font-mono-num font-extrabold text-[#15803D] shrink-0">
                      {Number(d.pol_amount).toFixed(2)} POL ({formatUsdFromCents(d.amount_cents)})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
