import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  LogOut,
  RefreshCw,
  ShieldCheck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { LanguageCode } from '../game/types';
import { localizeApiError, t } from '../i18n/translations';
import {
  PaidHealthResponse,
  PaidLedgerEntry,
  PaidUserSession,
  PolPriceQuote,
  WithdrawalRow,
  completeWalletAuth,
  linkWalletToSupabaseAccount,
  makeIdempotencyKey,
  requestPaidWithdrawal,
  requestWalletNonce,
  signOutSupabase,
  verifyPolygonDeposit,
} from '../utils/paidApi';
import {
  WalletProviderId,
  WalletSignerSession,
  connectWeb3Signer,
  getWalletDeepLink,
} from '../utils/web3Wallet';
import { formatUsdFromCents, shortenWalletAddress } from './PaidTopBar';

interface WalletModalProps {
  lang: LanguageCode;
  commanderUsername?: string;
  health: PaidHealthResponse | null;
  polQuote: PolPriceQuote | null;
  session: PaidUserSession | null;
  signer: WalletSignerSession | null;
  balanceCents: number;
  ledger: PaidLedgerEntry[];
  withdrawals?: WithdrawalRow[];
  onClose: () => void;
  onAuthenticated: (user: PaidUserSession, activeSigner: WalletSignerSession | null) => Promise<void>;
  onRefreshWallet: () => Promise<void>;
  onRefreshPolQuote: () => Promise<void>;
  onDisconnectWallet: () => void;
  onSignOutAccount: () => Promise<void>;
}

const PROVIDERS: ReadonlyArray<{ id: WalletProviderId; iconSrc: string }> = [
  { id: 'trust_wallet', iconSrc: '/assets/aistudio/trust-wallet_e8781f11.svg' },
  { id: 'metamask', iconSrc: '/assets/aistudio/metamask_cd6a85f5.svg' },
  { id: 'walletconnect', iconSrc: '/assets/aistudio/walletconnect_025c4447.svg' },
];

export const WalletModal: React.FC<WalletModalProps> = ({
  lang,
  commanderUsername,
  health,
  polQuote,
  session,
  signer,
  balanceCents,
  ledger,
  withdrawals = [],
  onClose,
  onAuthenticated,
  onRefreshWallet,
  onRefreshPolQuote,
  onDisconnectWallet,
  onSignOutAccount,
}) => {
  const dict = t(lang);

  const [busyProvider, setBusyProvider] = useState<WalletProviderId | null>(null);
  const [wcProjectIdInput, setWcProjectIdInput] = useState('');
  const [showWcProjectInput, setShowWcProjectInput] = useState(false);

  const [depositAmountUsd, setDepositAmountUsd] = useState('10');
  const [txHashInput, setTxHashInput] = useState('');
  const [withdrawAmountUsd, setWithdrawAmountUsd] = useState('10');
  const [withdrawDest, setWithdrawDest] = useState(session?.walletAddress ?? '');
  const [copiedTreasury, setCopiedTreasury] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const treasuryAddress = (polQuote?.treasuryAddress || health?.chain.treasuryAddress || '').trim();
  const polPriceUsd = typeof polQuote?.polUsdPrice === 'number' && polQuote.polUsdPrice > 0 ? polQuote.polUsdPrice : 0;
  const parsedDepositUsd = Number(depositAmountUsd);
  const calculatedPolAmount =
    polPriceUsd > 0 && Number.isFinite(parsedDepositUsd) && parsedDepositUsd > 0
      ? parsedDepositUsd / polPriceUsd
      : 0;
  const calculatedPolDisplay = calculatedPolAmount > 0 ? calculatedPolAmount.toFixed(4) : '0';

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
      const { nonce, message } = await requestWalletNonce(nextSigner.address, providerId);
      const signature = await nextSigner.signMessage(message);

      if (session) {
        const preferredName = commanderUsername?.trim() || session.username;
        const linked = await linkWalletToSupabaseAccount({
          walletAddress: nextSigner.address,
          provider: providerId,
          nonce,
          signature,
          username: preferredName,
        });
        setWithdrawDest(linked.account.wallet_address ?? nextSigner.address);
        await onAuthenticated(
          {
            ...session,
            username: linked.account.username || preferredName,
            walletAddress: linked.account.wallet_address ?? nextSigner.address,
            provider: providerId,
          },
          nextSigner
        );
        setStatusMsg(dict.walletLinkedMsg);
      } else {
        const auth = await completeWalletAuth({
          walletAddress: nextSigner.address,
          provider: providerId,
          nonce,
          signature,
          username: commanderUsername?.trim() || undefined,
        });
        if (auth.user.walletAddress) setWithdrawDest(auth.user.walletAddress);
        await onAuthenticated(auth.user, nextSigner);
        setStatusMsg(dict.walletConnectedMsg);
      }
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

  const handleOnChainPolDeposit = async () => {
    if (!session) return;
    if (!treasuryAddress) {
      setErrorMsg(dict.treasuryNotConfiguredMsg);
      return;
    }
    if (!signer) {
      setErrorMsg(dict.connectWalletFirstErr);
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    if (!Number.isFinite(parsedDepositUsd) || parsedDepositUsd < 1) {
      setErrorMsg(dict.minTopUpErr);
      return;
    }
    if (polPriceUsd <= 0 || calculatedPolAmount <= 0) {
      setErrorMsg(dict.polPriceUnavailableErr);
      return;
    }
    setSubmitting(true);
    try {
      const txHash = await signer.sendPolDeposit(treasuryAddress, calculatedPolAmount.toFixed(6));
      setTxHashInput(txHash);
      setStatusMsg(dict.polTxSentMsg.replace('{pol}', calculatedPolDisplay));
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'DEPOSIT_TX_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyTxHash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    const fromWallet = signer?.address || session.walletAddress;
    if (!fromWallet) {
      setErrorMsg(dict.connectSenderWalletErr);
      return;
    }
    setErrorMsg(null);
    setStatusMsg(null);
    setSubmitting(true);
    try {
      const res = await verifyPolygonDeposit(txHashInput.trim(), fromWallet);
      await onRefreshWallet();
      setTxHashInput('');
      setStatusMsg(dict.polDepositVerifiedMsg.replace('{pol}', res.polAmount?.toFixed(4) ?? ''));
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'DEPOSIT_VERIFY_FAILED';
      setErrorMsg(localizeApiError(raw, lang));
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setErrorMsg(null);
    setStatusMsg(null);
    const usd = Number(withdrawAmountUsd);
    const amountCents = Math.round(usd * 100);
    if (!Number.isFinite(amountCents) || amountCents < 500 || amountCents > 200_000) {
      setErrorMsg(dict.withdrawRangeErr);
      return;
    }
    const targetDest = withdrawDest.trim() || signer?.address || session.walletAddress || '';
    if (!/^0x[a-fA-F0-9]{40}$/.test(targetDest)) {
      setErrorMsg(dict.invalidPolygonAddressErr);
      return;
    }
    setSubmitting(true);
    try {
      const res = await requestPaidWithdrawal({
        destinationWallet: targetDest,
        amountCents,
        idempotencyKey: makeIdempotencyKey('wd'),
      });
      await onRefreshWallet();
      setStatusMsg(res.reviewRequired ? dict.withdrawQueuedReviewMsg : dict.withdrawQueuedOkMsg);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'WITHDRAWAL_FAILED';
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
      data-testid="wallet-modal"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#F9F7F2] border-2 border-[#24221C] shadow-[6px_6px_0px_#24221C] overflow-hidden"
        style={{ borderRadius: '8px' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#EDE7DA] border-b-2 border-[#24221C]">
          <div className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#1D4ED8]" />
            <h2 className="text-sm sm:text-base font-extrabold text-[#24221C]">{dict.walletModalTitle}</h2>
          </div>
          <button
            type="button"
            data-testid="close-wallet-modal"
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
          {/* Persistent Commander Username Banner */}
          {(commanderUsername || session?.username) && (
            <div
              data-testid="wallet-commander-username"
              className="flex items-center justify-between gap-2 px-3 py-2 bg-[#EDE7DA] border border-[#24221C]"
              style={{ borderRadius: '6px' }}
            >
              <span className="text-xs font-bold text-[#3E3A30] flex items-center gap-1.5">
                <User className="w-4 h-4 text-[#1D4ED8]" />
                <span>{dict.demoUsernameLabel}:</span>
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-[#24221C]">
                {session?.username || commanderUsername}
              </span>
            </div>
          )}

          {/* 1. Wallet-Only Account Auth Notice OR Active Wallet Balance Card */}
          {!session ? (
            <section
              className="p-3 bg-white border-2 border-[#24221C] flex flex-col gap-1.5"
              style={{ borderRadius: '6px' }}
              data-testid="wallet-only-auth-banner"
            >
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#1D4ED8]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{dict.walletOnlyTitle}</span>
              </div>
              <p className="text-[11px] sm:text-xs text-[#3E3A30] leading-relaxed">
                {dict.walletOnlyDesc}
              </p>
            </section>
          ) : (
            <section
              className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#EDE7DA] border border-[#24221C]"
              style={{ borderRadius: '6px' }}
            >
              <div className="flex flex-col gap-0.5">
                <span className="text-[11px] font-bold text-[#3E3A30]">{session.username}</span>
                <span className="text-[11px] text-[#3E3A30]">{dict.internalBalanceLabel}</span>
                <span data-testid="wallet-balance-value" dir="ltr" className="text-2xl font-mono-num font-extrabold text-[#15803D]">
                  {formatUsdFromCents(balanceCents)}
                </span>
                {(signer?.address || session.walletAddress) && (
                  <span dir="ltr" className="text-[11px] font-mono-num text-[#3E3A30] break-all">
                    {signer?.address || session.walletAddress}
                  </span>
                )}
              </div>

              <button
                type="button"
                data-testid="account-signout-btn"
                onClick={async () => {
                  await signOutSupabase();
                  await onSignOutAccount();
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-white hover:bg-[#FEE2E2] text-[#B91C1C] border border-[#24221C] cursor-pointer"
                style={{ borderRadius: '5px' }}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{dict.authSignOutBtn}</span>
              </button>
            </section>
          )}

          {/* 2. Web3 Wallet Connector (Trust Wallet / MetaMask / WalletConnect with real SVG icons) */}
          <section className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#3E3A30]">
              <span className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#15803D]" />
                <span>Polygon Mainnet (Chain 137 · POL)</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void onRefreshPolQuote();
                  }}
                  title={dict.polPriceDbLabel}
                  className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono-num font-bold bg-white border border-[#24221C]/40 text-[#1D4ED8] cursor-pointer"
                  style={{ borderRadius: '5px' }}
                  dir="ltr"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span data-testid="wallet-pol-rate-label">
                    {polPriceUsd > 0 ? `1 POL = $${polPriceUsd.toFixed(4)} (DB)` : dict.polPriceDbLabel}
                  </span>
                </button>
                {signer && (
                  <button
                    type="button"
                    onClick={onDisconnectWallet}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold bg-white hover:bg-[#FEE2E2] text-[#B91C1C] border border-[#24221C]/40 cursor-pointer"
                    style={{ borderRadius: '5px' }}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{dict.disconnectWalletBtn}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PROVIDERS.map((p) => {
                const active = signer?.providerId === p.id || (!signer && session?.provider === p.id);
                const deepLink = getWalletDeepLink(p.id);
                return (
                  <div key={p.id} className="flex flex-col gap-1">
                    <button
                      type="button"
                      data-testid={`connect-wallet-${p.id}`}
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
                    {deepLink && !signer && (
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
              <div className="flex items-center gap-2 p-2 bg-[#EDE7DA] border border-[#24221C]/40" style={{ borderRadius: '5px' }}>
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
            <div className="px-3 py-2 text-xs font-bold bg-[#FEE2E2] text-[#991B1B] border border-[#991B1B]" style={{ borderRadius: '6px' }}>
              {errorMsg}
            </div>
          )}
          {statusMsg && (
            <div className="px-3 py-2 text-xs font-bold bg-[#DCFCE7] text-[#166534] border border-[#166534]" style={{ borderRadius: '6px' }}>
              {statusMsg}
            </div>
          )}

          {/* 3. Native POL -> USD Deposit & Withdrawals (Only when signed in) */}
          {session && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Deposit USD by sending Native POL to official treasury */}
                <form
                  onSubmit={handleVerifyTxHash}
                  className="p-3 bg-white border border-[#24221C] flex flex-col gap-2"
                  style={{ borderRadius: '6px' }}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#24221C]">
                      <ArrowDownLeft className="w-4 h-4 text-[#15803D]" />
                      <span>{dict.depositTitle}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void onRefreshPolQuote();
                      }}
                      className="flex items-center gap-1 text-[10px] font-mono-num font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                      dir="ltr"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{polPriceUsd > 0 ? `1 POL = $${polPriceUsd.toFixed(4)}` : dict.polPriceDbLabel}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-[#3E3A30] leading-snug">{dict.depositMinHint}</p>
                  {polQuote && polPriceUsd <= 0 && (
                    <p className="px-2 py-1 text-[11px] font-bold bg-[#FEF3C7] text-[#92400E] border border-[#92400E]/40" style={{ borderRadius: '4px' }}>
                      {dict.polPriceUnavailableErr}
                    </p>
                  )}

                  {/* DB-Configured Treasury Address Box */}
                  {treasuryAddress ? (
                    <div
                      className="flex items-center justify-between gap-1.5 px-2 py-1.5 bg-[#EDE7DA] border border-[#24221C]/40"
                      style={{ borderRadius: '5px' }}
                    >
                      <span dir="ltr" data-testid="treasury-address-text" className="text-[10px] font-mono-num font-bold text-[#24221C] break-all">
                        {treasuryAddress}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyTreasury}
                        aria-label="Copy Treasury Address"
                        className="shrink-0 w-6 h-6 flex items-center justify-center bg-white border border-[#24221C]/50 cursor-pointer"
                        style={{ borderRadius: '4px' }}
                      >
                        {copiedTreasury ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  ) : (
                    <div
                      data-testid="wallet-treasury-missing"
                      className="px-2 py-1.5 text-[11px] font-bold bg-[#FEF3C7] text-[#92400E] border border-[#92400E]/40"
                      style={{ borderRadius: '5px' }}
                    >
                      {dict.treasuryNotConfiguredMsg}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1 bg-[#F9F7F2] border border-[#24221C] px-2 py-1" style={{ borderRadius: '5px' }}>
                      <span dir="ltr" className="text-xs font-mono-num font-bold text-[#15803D]">$</span>
                      <input
                        type="number"
                        min={1}
                        step="1"
                        data-testid="deposit-usd-input"
                        value={depositAmountUsd}
                        onChange={(e) => setDepositAmountUsd(e.target.value)}
                        className="w-16 text-xs font-mono-num bg-transparent focus:outline-none"
                        dir="ltr"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={submitting || !signer || !treasuryAddress || calculatedPolAmount <= 0}
                      onClick={handleOnChainPolDeposit}
                      data-testid="send-pol-deposit-btn"
                      className="flex-1 px-2.5 py-1.5 text-[11px] font-bold bg-[#1D4ED8] disabled:bg-[#9CA3AF] text-white border border-[#24221C] cursor-pointer whitespace-nowrap"
                      style={{ borderRadius: '5px' }}
                    >
                      {dict.sendUsdcDepositBtn} {calculatedPolAmount > 0 ? `(${calculatedPolDisplay} POL)` : ''}
                    </button>
                  </div>

                  <input
                    type="text"
                    value={txHashInput}
                    onChange={(e) => setTxHashInput(e.target.value)}
                    placeholder="0x... Polygon POL TxHash"
                    className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-[#F9F7F2] border border-[#24221C]/60"
                    style={{ borderRadius: '5px' }}
                    dir="ltr"
                  />
                  <button
                    type="submit"
                    disabled={submitting || !txHashInput.trim()}
                    className="w-full py-1.5 text-xs font-bold bg-[#15803D] disabled:bg-[#9CA3AF] text-white border border-[#24221C] cursor-pointer"
                    style={{ borderRadius: '5px' }}
                  >
                    {dict.verifyDepositBtn}
                  </button>
                </form>

                {/* Withdraw USD */}
                <form
                  onSubmit={handleWithdraw}
                  className="p-3 bg-white border border-[#24221C] flex flex-col gap-2"
                  style={{ borderRadius: '6px' }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#24221C]">
                    <ArrowUpRight className="w-4 h-4 text-[#B91C1C]" />
                    <span>{dict.withdrawTitle}</span>
                  </div>
                  <input
                    type="text"
                    value={withdrawDest}
                    onChange={(e) => setWithdrawDest(e.target.value)}
                    placeholder="0x... Polygon Destination"
                    className="w-full px-2.5 py-1.5 text-xs font-mono-num bg-[#F9F7F2] border border-[#24221C]/60"
                    style={{ borderRadius: '5px' }}
                    dir="ltr"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={5}
                      max={2000}
                      step="1"
                      data-testid="withdraw-amount-input"
                      value={withdrawAmountUsd}
                      onChange={(e) => setWithdrawAmountUsd(e.target.value)}
                      className="w-24 px-2 py-1.5 text-xs font-mono-num bg-[#F9F7F2] border border-[#24221C]"
                      style={{ borderRadius: '5px' }}
                      dir="ltr"
                    />
                    <button
                      type="submit"
                      data-testid="request-withdraw-btn"
                      disabled={submitting || balanceCents < 500}
                      className="flex-1 py-1.5 text-xs font-bold bg-[#24221C] disabled:bg-[#9CA3AF] text-white border border-[#24221C] cursor-pointer whitespace-nowrap"
                      style={{ borderRadius: '5px' }}
                    >
                      {dict.requestWithdrawBtn}
                    </button>
                  </div>
                </form>
              </div>

              {/* Withdrawal Requests History */}
              <section className="flex flex-col gap-1.5" data-testid="withdrawal-history-section">
                <h3 className="text-xs font-extrabold text-[#24221C]">{dict.withdrawalHistoryTitle}</h3>
                {withdrawals.length === 0 ? (
                  <p className="text-xs text-[#3E3A30] py-1">{dict.withdrawalEmptyHistory}</p>
                ) : (
                  <div className="max-h-32 overflow-y-auto border border-[#24221C]/30 bg-white divide-y divide-[#24221C]/10" style={{ borderRadius: '6px' }}>
                    {withdrawals.slice(0, 10).map((w) => (
                      <div key={w.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-1.5 py-0.5 font-mono-num font-bold bg-[#EDE7DA] text-[#24221C] border border-[#24221C]/30" style={{ borderRadius: '4px' }}>
                            {w.status}
                          </span>
                          <span dir="ltr" className="font-mono-num text-[#3E3A30] truncate">
                            {shortenWalletAddress(w.destination_wallet)}
                          </span>
                        </div>
                        <span dir="ltr" className="font-mono-num font-bold text-[#B91C1C] shrink-0">
                          -{formatUsdFromCents(w.amount_cents)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Ledger History */}
              <section className="flex flex-col gap-1.5">
                <h3 className="text-xs font-extrabold text-[#24221C]">{dict.ledgerHistoryTitle}</h3>
                {ledger.length === 0 ? (
                  <p className="text-xs text-[#3E3A30] py-2">{dict.noLedgerRows}</p>
                ) : (
                  <div className="max-h-36 overflow-y-auto border border-[#24221C]/30 bg-white divide-y divide-[#24221C]/10" style={{ borderRadius: '6px' }}>
                    {ledger.slice(0, 10).map((row) => (
                      <div key={row.id} className="flex items-center justify-between px-3 py-1.5 text-[11px]">
                        <span className="font-mono-num font-bold text-[#24221C]">{row.entry_type}</span>
                        <span
                          dir="ltr"
                          className={`font-mono-num font-bold ${
                            row.amount_cents >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {row.amount_cents >= 0 ? '+' : '-'}
                          {formatUsdFromCents(Math.abs(row.amount_cents))}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
