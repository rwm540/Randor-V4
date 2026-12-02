import React, { useCallback, useState } from 'react';
import {
  Flag,
  Flame,
  Globe,
  Play,
  Shield,
  Smartphone,
  Swords,
  Trash2,
  Trees,
  User,
} from 'lucide-react';
import { CREST_OPTIONS, getCrestOption } from '../game/crests';
import { COIN_ICON_SRC } from '../game/economy';
import { MAX_ENEMIES, clampEnemyCount } from '../game/rtsEngine';
import { CrestId, LanguageCode } from '../game/types';
import { LANGUAGE_OPTIONS, getCrestLabel, t } from '../i18n/translations';
import { DemoSaveMetadata } from '../utils/demoStorage';
import { PaidTournamentRow, PaidUserSession } from '../utils/paidApi';
import {
  getSavedCommanderUsername,
  isValidUsername,
  sanitizeUsername,
  saveCommanderUsername,
} from '../utils/security';
import { PaidTopBar } from './PaidTopBar';
import { TournamentPanelsSection } from './TournamentPanelsSection';

interface TitleScreenProps {
  lang: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  selectedCrest: CrestId;
  muted: boolean;
  session: PaidUserSession | null;
  balanceCents: number;
  vaultCount: number;
  tournaments: PaidTournamentRow[];
  savedDemoMeta?: DemoSaveMetadata | null;
  onSelectCrest: (crest: CrestId) => void;
  onToggleMute: () => void;
  onUsernameSaved?: (username: string) => void;
  onOpenWallet: () => void;
  onOpenVault: (tab?: 'vault' | 'demo_vault' | 'system' | 'market') => void;
  onOpenDonate: () => void;
  onRefreshAll: () => Promise<void>;
  onPlayTournamentMatch: (panel: PaidTournamentRow) => void | Promise<void>;
  onStartDemo: (demoUsername: string, enemyCount: number) => void;
  onResumeSavedDemo?: () => void;
  onClearSavedDemo?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lang,
  onChangeLanguage,
  selectedCrest,
  muted,
  session,
  balanceCents,
  vaultCount,
  tournaments,
  savedDemoMeta,
  onSelectCrest,
  onToggleMute,
  onUsernameSaved,
  onOpenWallet,
  onOpenVault,
  onOpenDonate,
  onRefreshAll,
  onPlayTournamentMatch,
  onStartDemo,
  onResumeSavedDemo,
  onClearSavedDemo,
}) => {
  const dict = t(lang);

  const [savedUsername, setSavedUsername] = useState<string>(() => getSavedCommanderUsername());
  const [usernameDraft, setUsernameDraft] = useState('');
  const [usernameGateError, setUsernameGateError] = useState<string | null>(null);
  const [demoEnemyCountInput, setDemoEnemyCountInput] = useState('3');
  const [demoError, setDemoError] = useState<string | null>(null);

  const handleJumpToTournaments = useCallback(() => {
    const el = document.getElementById('tournaments-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const parsedDemoEnemies = clampEnemyCount(Number(demoEnemyCountInput) || 3, 1, MAX_ENEMIES);

  const handleInitialUsernameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setUsernameGateError(null);
    const clean = sanitizeUsername(usernameDraft);
    if (!isValidUsername(clean)) {
      setUsernameGateError(dict.usernameInvalidMin);
      return;
    }
    const persisted = saveCommanderUsername(clean);
    if (!persisted) {
      setUsernameGateError(dict.usernameInvalidGeneric);
      return;
    }
    setSavedUsername(persisted);
    onUsernameSaved?.(persisted);
  };

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDemoError(null);
    const rawCount = Number(demoEnemyCountInput);
    if (!Number.isFinite(rawCount) || rawCount < 1 || rawCount > MAX_ENEMIES) {
      setDemoError(dict.enemyCountRangeError.replace('{max}', String(MAX_ENEMIES)));
      return;
    }
    onStartDemo(savedUsername || 'Commander', clampEnemyCount(rawCount, 1, MAX_ENEMIES));
  };

  if (!savedUsername) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#EAE4D3]/85 backdrop-blur-xs pointer-events-auto">
        <div
          data-testid="initial-username-gate"
          className="w-full max-w-md flex flex-col gap-4 p-5 sm:p-6 border-2 border-[#24221C] bg-[#F9F7F2] shadow-[6px_6px_0px_#24221C]"
          style={{ borderRadius: '8px' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <img
                src="/icon.svg"
                alt={dict.brandTitle}
                className="w-11 h-11 shrink-0 border border-[#24221C]"
                style={{ borderRadius: '8px' }}
              />
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold text-[#24221C]">{dict.brandTitle}</h1>
                <p className="text-[11px] font-display font-bold text-[#1D4ED8]" dir="ltr">
                  {dict.brandSubtitle}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Language selector">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = lang === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  data-testid={`gate-lang-btn-${opt.code}`}
                  onClick={() => onChangeLanguage(opt.code)}
                  className={`px-2 py-0.5 text-[10.5px] font-bold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#1D4ED8] text-white border-[#24221C]'
                      : 'bg-white hover:bg-[#EDE7DA] text-[#24221C] border-[#24221C]/40'
                  }`}
                  style={{ borderRadius: '5px' }}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleInitialUsernameSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="initial-commander-username"
                className="text-xs sm:text-sm font-bold text-[#24221C] flex items-center gap-1.5"
              >
                <User className="w-4 h-4 text-[#1D4ED8]" />
                <span>{dict.demoUsernameLabel}</span>
              </label>
              <p className="text-[11px] text-[#3E3A30] leading-relaxed">
                {dict.usernameGateDesc}
              </p>
              <input
                id="initial-commander-username"
                data-testid="initial-username-input"
                type="text"
                autoFocus
                maxLength={24}
                value={usernameDraft}
                onChange={(e) => {
                  setUsernameDraft(e.target.value);
                  if (usernameGateError) setUsernameGateError(null);
                }}
                placeholder="Commander_Randor"
                className="w-full px-3 py-2.5 bg-white border-2 border-[#24221C] text-sm font-bold text-[#24221C] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                style={{ borderRadius: '6px' }}
              />
            </div>

            {usernameGateError && (
              <p className="text-xs font-bold text-[#B91C1C]" role="alert">
                {usernameGateError}
              </p>
            )}

            <button
              type="submit"
              data-testid="initial-username-submit"
              className="w-full py-2.5 px-4 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm border-2 border-[#24221C] shadow-[4px_4px_0px_#24221C] active:translate-x-[2px] active:translate-y-[2px] transition-all cursor-pointer flex items-center justify-center gap-2"
              style={{ borderRadius: '6px' }}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>{dict.usernameGateSubmit}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-20 flex flex-col px-3 py-2.5 sm:px-5 sm:py-3.5 overflow-y-auto pointer-events-none">
      <div className="w-full max-w-5xl mx-auto flex flex-col gap-2.5 pointer-events-auto pb-4">
        {/* Top Bar ABOVE Start Menu: Wallet -> Vault -> Tournaments */}
        <PaidTopBar
          lang={lang}
          session={session}
          balanceCents={balanceCents}
          vaultCount={vaultCount}
          tournamentsCount={tournaments.length}
          muted={muted}
          onOpenWallet={onOpenWallet}
          onOpenVault={() => onOpenVault('vault')}
          onOpenDonate={onOpenDonate}
          onJumpToTournaments={handleJumpToTournaments}
          onToggleMute={onToggleMute}
        />

        {/* Game Title Banner + 7-Language Selector */}
        <div
          className="flex flex-col gap-2.5 px-4 py-2.5 sm:px-5 sm:py-3 border-2 border-[#24221C] bg-[#F9F7F2] shadow-[5px_5px_0px_#24221C]"
          style={{ borderRadius: '8px' }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src="/icon.svg"
                alt={dict.brandTitle}
                className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 border border-[#24221C]"
                style={{ borderRadius: '8px' }}
              />
              <div>
                <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-[#24221C]">
                  {dict.brandTitle}
                </h1>
                <p className="text-[11px] sm:text-xs font-display font-bold text-[#1D4ED8]" dir="ltr">
                  {dict.brandSubtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#3E3A30]">
              <span className="flex items-center gap-1">
                <Trees className="w-3.5 h-3.5 text-[#15803D]" />
                <strong>{dict.breathingTag}</strong>
              </span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#B91C1C]" />
                <strong>{dict.hardTag}</strong>
              </span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <strong>{dict.platformTag}</strong>
              </span>
            </div>
          </div>

          {/* 7-Language Switcher Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#24221C]/15">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#3E3A30]">
              <Globe className="w-4 h-4 text-[#1D4ED8]" />
              <span>{dict.languageSelectorLabel}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Language selector">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = lang === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    data-testid={`lang-btn-${opt.code}`}
                    aria-pressed={active}
                    onClick={() => onChangeLanguage(opt.code)}
                    className={`px-2 py-1 text-[11px] font-bold border cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1D4ED8] text-white border-[#24221C]'
                        : 'bg-white hover:bg-[#EDE7DA] text-[#24221C] border-[#24221C]/40'
                    }`}
                    style={{ borderRadius: '5px' }}
                  >
                    <span className="font-mono-num">{opt.shortLabel}</span> · {opt.nativeLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Commander Flag Crest Picker + Difficulty */}
        <section
          aria-label={dict.chooseFlag}
          data-testid="crest-and-difficulty-bar"
          className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 py-3 border-2 border-[#24221C] bg-[#F9F7F2] shadow-[4px_4px_0px_#24221C]"
          style={{ borderRadius: '8px' }}
        >
          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#24221C]">
              <span className="flex items-center gap-1.5">
                <Flag className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                <span>{dict.chooseFlag}</span>
                <span className="text-[#1D4ED8]">{getCrestLabel(selectedCrest, lang)}</span>
              </span>
              <span className="hidden sm:flex items-center gap-1 text-[11px] font-medium text-[#15803D]">
                <Trees className="w-3.5 h-3.5 shrink-0" />
                <span>{dict.dynamicWorldHint}</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto py-1">
              {CREST_OPTIONS.map((crest) => {
                const isSelected = selectedCrest === crest.id;
                const crestName = getCrestLabel(crest.id, lang);
                return (
                  <button
                    key={crest.id}
                    type="button"
                    data-testid={`crest-option-${crest.id}`}
                    aria-label={crestName}
                    aria-pressed={isSelected}
                    title={crestName}
                    onClick={() => onSelectCrest(crest.id)}
                    className={`relative shrink-0 w-10 h-10 sm:w-11 sm:h-11 p-0.5 bg-white border-2 transition-transform cursor-pointer ${
                      isSelected
                        ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8] scale-105'
                        : 'border-[#24221C]/40 hover:border-[#24221C]'
                    }`}
                    style={{ borderRadius: '6px' }}
                  >
                    <img
                      src={crest.src}
                      alt={crestName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      style={{ borderRadius: '4px' }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1 shrink-0 md:border-s md:border-[#24221C]/15 md:ps-3">
            <span className="text-[11px] font-bold text-[#B91C1C] flex items-center gap-1.5" data-testid="fixed-hard-badge">
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>{dict.diffHard}</span>
            </span>
            <span className="text-[11px] text-[#3E3A30] font-medium max-w-[220px]">
              {dict.hardTag}
            </span>
          </div>
        </section>

        {/* Single-Player Setup Card (1..5 Enemies -> Max 6 Players) */}
        <section
          aria-label={dict.demoHeading}
          data-testid="demo-menu-card"
          className="flex flex-col justify-between gap-3.5 p-4 sm:p-5 border-2 border-[#24221C] bg-[#F9F7F2] shadow-[6px_6px_0px_#24221C] w-full"
          style={{ borderRadius: '8px' }}
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 border-b border-[#24221C]/15 pb-2">
              <div className="flex items-center gap-2">
                <Swords className="w-5 h-5 text-[#1D4ED8] shrink-0" />
                <h2 className="text-base sm:text-lg font-extrabold text-[#24221C]">{dict.demoHeading}</h2>
              </div>
              <span className="text-[11px] font-bold text-[#15803D] flex items-center gap-1">
                <img src={COIN_ICON_SRC} alt="$" className="w-4 h-4" />
                <span>{dict.demoBadge}</span>
              </span>
            </div>

            {savedDemoMeta && onResumeSavedDemo && (
              <div
                data-testid="resume-saved-demo-box"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-[#DCFCE7] border-2 border-[#15803D]"
                style={{ borderRadius: '6px' }}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-extrabold text-[#166534]">
                    {dict.savedMatchBadge}
                  </span>
                  <span className="text-[11px] font-bold text-[#14532D]">
                    {dict.savedDemoInfoText
                      .replace('{enemies}', String(savedDemoMeta.enemyCount))
                      .replace('{time}', `${savedDemoMeta.elapsedSeconds}s`)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="resume-saved-demo-btn"
                    onClick={onResumeSavedDemo}
                    className="px-3 py-1.5 text-xs font-bold bg-[#15803D] hover:bg-[#166534] text-white border border-[#24221C] cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                    style={{ borderRadius: '5px' }}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{dict.resumeSavedDemoBtn}</span>
                  </button>
                  {onClearSavedDemo && (
                    <button
                      type="button"
                      data-testid="discard-saved-demo-btn"
                      onClick={onClearSavedDemo}
                      title={dict.discardSavedDemoBtn}
                      className="px-2.5 py-1.5 text-xs font-bold bg-white hover:bg-[#FEE2E2] text-[#991B1B] border border-[#24221C] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                      style={{ borderRadius: '5px' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{dict.discardSavedDemoBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleDemoSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-7 flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs font-semibold text-[#3E3A30]">
                <label htmlFor="demo-enemy-count" className="flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5 text-[#B91C1C]" />
                  <span>{dict.demoEnemyLabel}</span>
                </label>
                <span className="font-mono-num font-bold text-[#B91C1C]">
                  {parsedDemoEnemies} {dict.enemiesLabel}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  id="demo-enemy-count"
                  data-testid="demo-enemy-count-input"
                  type="number"
                  min={1}
                  max={MAX_ENEMIES}
                  value={demoEnemyCountInput}
                  onChange={(e) => {
                    setDemoEnemyCountInput(e.target.value);
                    if (demoError) setDemoError(null);
                  }}
                  className="w-16 px-2 py-2 bg-white border border-[#24221C] text-sm font-mono-num font-bold text-[#24221C]"
                  style={{ borderRadius: '6px' }}
                  dir="ltr"
                />
                {[1, 2, 3, 4, 5].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`enemy-preset-${preset}`}
                    onClick={() => setDemoEnemyCountInput(String(preset))}
                    className={`flex-1 py-2 text-xs font-mono-num font-bold border cursor-pointer ${
                      parsedDemoEnemies === preset
                        ? 'bg-[#24221C] text-white border-[#24221C]'
                        : 'bg-white hover:bg-[#EDE7DA] text-[#24221C] border-[#24221C]/40'
                    }`}
                    style={{ borderRadius: '6px' }}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-5">
              <button
                type="submit"
                data-testid="enter-demo-btn"
                data-start="true"
                className="w-full py-2.5 px-4 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm border-2 border-[#24221C] shadow-[4px_4px_0px_#24221C] active:translate-x-[2px] active:translate-y-[2px] transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                style={{ borderRadius: '6px' }}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>
                  {dict.startDemoBtn} ({parsedDemoEnemies} {dict.enemiesLabel})
                </span>
              </button>
            </div>

            {demoError && (
              <p className="md:col-span-12 text-xs font-medium text-[#B91C1C]" role="alert">
                {demoError}
              </p>
            )}
          </form>
        </section>

        {/* Official Timed Tournaments Section */}
        <TournamentPanelsSection
          lang={lang}
          tournaments={tournaments}
          session={session}
          balanceCents={balanceCents}
          onOpenWallet={onOpenWallet}
          onRefreshAll={onRefreshAll}
          onPlayTournamentMatch={onPlayTournamentMatch}
        />

        <div className="text-center text-[11px] sm:text-xs font-medium text-[#3E3A30] pointer-events-none pt-1">
          {dict.controlsHint}
        </div>
      </div>
    </div>
  );
};
