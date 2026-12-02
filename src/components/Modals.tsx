import React, { useState } from 'react';
import { Check, Package, Play, RotateCcw, Save, Trophy } from 'lucide-react';
import { formatGameDollars } from '../game/economy';
import { LanguageCode } from '../game/types';
import { t } from '../i18n/translations';
import { HudSnapshot } from './BattlefieldCanvas';
import { formatUsdFromCents } from './PaidTopBar';

interface PauseModalProps {
  lang: LanguageCode;
  isTournament?: boolean;
  onResume: () => void;
  onSaveDemoGame?: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  lang,
  isTournament = false,
  onResume,
  onSaveDemoGame,
  onRestart,
  onBackToTitle,
}) => {
  const dict = t(lang);
  const [savedFlash, setSavedFlash] = useState(false);

  const handleSaveDemo = () => {
    if (!onSaveDemoGame) return;
    onSaveDemoGame();
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2200);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#24221C]/55 p-4" data-testid="pause-modal">
      <div
        className="w-full max-w-sm p-6 bg-[#F9F7F2] border-2 border-[#24221C] shadow-[6px_6px_0px_#24221C] flex flex-col gap-4"
        style={{ borderRadius: '8px' }}
      >
        <h2 className="text-2xl font-extrabold text-[#24221C] text-center">{dict.pauseTitle}</h2>
        {isTournament && (
          <div
            className="flex items-center gap-2 px-3 py-2 text-xs font-bold bg-[#DCFCE7] text-[#166534] border border-[#166534]"
            style={{ borderRadius: '6px' }}
          >
            <Save className="w-4 h-4 shrink-0" />
            <span>{dict.matchAutosavedNotice}</span>
          </div>
        )}
        {!isTournament && savedFlash && (
          <div
            data-testid="pause-demo-saved-banner"
            className="flex items-center gap-2 px-3 py-2 text-xs font-bold bg-[#DCFCE7] text-[#166534] border border-[#166534]"
            style={{ borderRadius: '6px' }}
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{dict.demoSavedBadge}</span>
          </div>
        )}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-testid="pause-resume-btn"
            onClick={onResume}
            className="w-full py-2.5 px-4 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm border border-[#24221C] cursor-pointer flex items-center justify-center gap-2"
            style={{ borderRadius: '6px' }}
          >
            <Play className="w-4 h-4" />
            <span>{dict.resumeBtn}</span>
          </button>
          {!isTournament && onSaveDemoGame && (
            <button
              type="button"
              data-testid="pause-save-demo-btn"
              onClick={handleSaveDemo}
              className="w-full py-2.5 px-4 bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm border border-[#24221C] cursor-pointer flex items-center justify-center gap-2"
              style={{ borderRadius: '6px' }}
            >
              {savedFlash ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              <span>{savedFlash ? dict.demoSavedBadge : dict.saveDemoGameBtn}</span>
            </button>
          )}
          {!isTournament && (
            <button
              type="button"
              data-testid="pause-restart-btn"
              onClick={onRestart}
              className="w-full py-2.5 px-4 bg-white hover:bg-[#EDE7DA] text-[#24221C] font-bold text-sm border border-[#24221C] cursor-pointer flex items-center justify-center gap-2"
              style={{ borderRadius: '6px' }}
            >
              <RotateCcw className="w-4 h-4" />
              <span>{dict.restartBtn}</span>
            </button>
          )}
          <button
            type="button"
            data-testid="pause-back-to-title-btn"
            onClick={onBackToTitle}
            className="w-full py-2 px-4 text-[#57534E] hover:text-[#24221C] text-xs font-semibold cursor-pointer"
          >
            {dict.backToTitleBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface TournamentMatchSummary {
  outcome: 'won' | 'lost';
  freeReentry: boolean;
  reentryFeeCents: number;
  mintedCount: number;
}

interface GameOverModalProps {
  lang: LanguageCode;
  hud: HudSnapshot;
  tournamentSummary?: TournamentMatchSummary | null;
  replayError?: string | null;
  replaying?: boolean;
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  lang,
  hud,
  tournamentSummary,
  replayError,
  replaying = false,
  onPlayAgain,
  onBackToTitle,
}) => {
  const dict = t(lang);
  const isVictory = hud.outcome === 'victory';
  const isTournament = hud.mode === 'tournament';

  const primaryLabel = isTournament && tournamentSummary
    ? tournamentSummary.freeReentry
      ? dict.replayFreeWinnerBtn
      : `${dict.replayPaidLoserBtn} (${formatUsdFromCents(tournamentSummary.reentryFeeCents)})`
    : dict.playAgainBtn;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#24221C]/60 p-4">
      <div
        className="w-full max-w-md p-6 bg-[#F9F7F2] border-2 border-[#24221C] shadow-[6px_6px_0px_#24221C] flex flex-col gap-4"
        style={{ borderRadius: '8px' }}
      >
        <div className="flex items-center justify-center gap-2">
          <Trophy className={`w-7 h-7 ${isVictory ? 'text-[#15803D]' : 'text-[#B91C1C]'}`} />
          <h2 className="text-2xl font-extrabold text-[#24221C]">
            {isVictory ? dict.victoryTitle : dict.defeatTitle}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2 py-3 border-t border-b border-[#24221C]/15 text-center">
          <div>
            <div className="text-[11px] text-[#57534E]">{dict.timeLabel}</div>
            <div className="text-lg font-bold font-mono-num text-[#24221C]">{hud.elapsedSeconds}s</div>
          </div>
          <div>
            <div className="text-[11px] text-[#57534E]">{dict.enemiesLabel}</div>
            <div className="text-lg font-bold font-mono-num text-[#1D4ED8]">{hud.enemyUnitsDefeated}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#57534E]">{dict.gameDollarsLabel}</div>
            <div className="text-lg font-bold font-mono-num text-[#15803D]" dir="ltr">
              {formatGameDollars(hud.gameDollars, hud.mode)}
            </div>
          </div>
        </div>

        {isTournament && (
          <div
            data-testid="tournament-gameover-vault-summary"
            className="flex flex-col gap-2 p-3 bg-[#EDE7DA] border border-[#24221C] text-xs"
            style={{ borderRadius: '6px' }}
          >
            <div className="flex items-center gap-1.5 font-bold text-[#15803D]">
              <Package className="w-4 h-4 shrink-0" />
              <span>
                {dict.vaultSavedSummaryText}
                {tournamentSummary ? ` (${tournamentSummary.mintedCount})` : ''}
              </span>
            </div>
            <div
              className={`px-2 py-1 text-[11px] font-bold border ${
                isVictory
                  ? 'bg-[#DCFCE7] text-[#166534] border-[#166534]'
                  : 'bg-[#FEF3C7] text-[#92400E] border-[#D97706]'
              }`}
              style={{ borderRadius: '4px' }}
            >
              {isVictory ? dict.winnerFreeReplayBadge : dict.loserPaidReplayBadge}
              {!isVictory && tournamentSummary
                ? ` · ${formatUsdFromCents(tournamentSummary.reentryFeeCents)}`
                : ''}
            </div>
          </div>
        )}

        {replayError && (
          <div
            className="px-3 py-2 text-xs font-bold bg-[#FEE2E2] text-[#991B1B] border border-[#991B1B]"
            style={{ borderRadius: '6px' }}
          >
            {replayError}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            disabled={replaying}
            onClick={onPlayAgain}
            className={`w-full py-3 px-4 text-white font-bold text-sm border border-[#24221C] cursor-pointer disabled:opacity-60 ${
              isTournament && !isVictory
                ? 'bg-[#D97706] hover:bg-[#B45309]'
                : 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
            }`}
            style={{ borderRadius: '6px' }}
          >
            {replaying ? '…' : primaryLabel}
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="w-full py-2 px-4 text-xs font-semibold text-[#57534E] hover:text-[#24221C] cursor-pointer"
          >
            {dict.backToTitleBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
