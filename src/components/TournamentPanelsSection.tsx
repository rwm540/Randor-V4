import React, { useState } from 'react';
import { Award, CheckCircle2, Clock, Play, RefreshCw, RotateCcw, Save, Trophy, Users } from 'lucide-react';
import { LanguageCode } from '../game/types';
import { localizeApiError, t } from '../i18n/translations';
import { PaidTournamentRow, PaidUserSession, enterPaidTournament } from '../utils/paidApi';
import { formatUsdFromCents } from './PaidTopBar';

interface TournamentPanelsSectionProps {
  lang: LanguageCode;
  tournaments: PaidTournamentRow[];
  session: PaidUserSession | null;
  balanceCents: number;
  onOpenWallet: () => void;
  onRefreshAll: () => Promise<void>;
  onPlayTournamentMatch?: (panel: PaidTournamentRow) => void | Promise<void>;
}

function formatTimeRemaining(isoDate: string, lang: LanguageCode): string {
  const dict = t(lang);
  const diffMs = Math.max(0, Date.parse(isoDate) - Date.now());
  const totalMins = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  const dayLabel = lang === 'fa' ? 'روز' : 'd';
  if (days > 0) {
    return `${days}${dayLabel} ${hours}${dict.hourShort} ${mins}${dict.minShort}`;
  }
  return `${hours}${dict.hourShort} ${mins}${dict.minShort}`;
}

export const TournamentPanelsSection: React.FC<TournamentPanelsSectionProps> = ({
  lang,
  tournaments,
  session,
  balanceCents,
  onOpenWallet,
  onRefreshAll,
  onPlayTournamentMatch,
}) => {
  const dict = t(lang);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleEnter = async (panel: PaidTournamentRow, isReplay = false) => {
    setFeedback(null);
    if (!session) {
      onOpenWallet();
      return;
    }
    const requiredCents = isReplay
      ? panel.free_reentry
        ? 0
        : panel.reentry_fee_cents ?? panel.entry_fee_cents
      : panel.entry_fee_cents;

    if (requiredCents > 0 && balanceCents < requiredCents) {
      setFeedback({
        type: 'err',
        text: dict.tournamentInsufficientBalanceErr
          .replace('{balance}', formatUsdFromCents(balanceCents))
          .replace('{fee}', formatUsdFromCents(requiredCents)),
      });
      onOpenWallet();
      return;
    }
    setBusyId(panel.id);
    try {
      await enterPaidTournament(panel.id);
      await onRefreshAll();
      if (isReplay && onPlayTournamentMatch) {
        await onPlayTournamentMatch(panel);
        return;
      }
      setFeedback({
        type: 'ok',
        text: dict.tournamentRegisteredMsg
          .replace('{title}', panel.title)
          .replace('{min}', String(panel.min_participants)),
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: localizeApiError(err instanceof Error ? err.message : 'TOURNAMENT_ENTRY_FAILED', lang),
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      id="tournaments-section"
      data-testid="tournaments-section"
      aria-label={dict.tournamentsSectionTitle}
      className="flex flex-col gap-2.5 p-3.5 sm:p-4 border-2 border-[#24221C] bg-[#F9F7F2] shadow-[5px_5px_0px_#24221C]"
      style={{ borderRadius: '8px' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24221C]/15 pb-2">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-[#B91C1C] shrink-0" />
          <h2 className="text-sm sm:text-base font-extrabold text-[#24221C]">{dict.tournamentsSectionTitle}</h2>
        </div>
        <button
          type="button"
          data-testid="refresh-tournaments-btn"
          onClick={() => {
            void onRefreshAll();
          }}
          className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold text-[#1D4ED8] hover:underline cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
          <span>
            {dict.tournamentsBtn} · {tournaments.length}
          </span>
        </button>
      </div>

      <p className="text-[11px] sm:text-xs text-[#3E3A30] leading-snug">{dict.tournamentsMinPlayersRule}</p>

      {feedback && (
        <div
          className={`px-3 py-2 text-xs font-bold border ${
            feedback.type === 'ok'
              ? 'bg-[#DCFCE7] text-[#166534] border-[#166534]'
              : 'bg-[#FEE2E2] text-[#991B1B] border-[#991B1B]'
          }`}
          style={{ borderRadius: '6px' }}
        >
          {feedback.text}
        </div>
      )}

      {tournaments.length === 0 ? (
        <div
          data-testid="tournaments-empty-state"
          className="p-4 bg-white border border-dashed border-[#24221C]/40 text-center text-xs sm:text-sm font-medium text-[#3E3A30]"
          style={{ borderRadius: '6px' }}
        >
          {dict.emptyTournamentsText}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {tournaments.map((panel, idx) => {
            const minP = Math.max(1, panel.min_participants);
            const progressPct = Math.min(100, Math.round((panel.participants_count / minP) * 100));
            const nowMs = Date.now();
            const regClosesMs = Date.parse(panel.registration_closes_at);
            const startsMs = Date.parse(panel.starts_at);
            const endsMs = Date.parse(panel.ends_at);
            const regOpen = panel.status === 'registration_open' && nowMs < regClosesMs;
            const playOpen = (nowMs >= startsMs || panel.status === 'active') && nowMs < endsMs;
            const reentryCents = panel.reentry_fee_cents ?? panel.entry_fee_cents;
            const hasFinishedOutcome = panel.user_outcome === 'won' || panel.user_outcome === 'lost';

            return (
              <article
                key={panel.id}
                data-testid={`tournament-panel-${panel.panel_number ?? idx + 1}`}
                className="flex flex-col justify-between gap-2 p-3 bg-white border-2 border-[#24221C] shadow-[3px_3px_0px_#24221C]"
                style={{ borderRadius: '6px' }}
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-[#3E3A30]">
                      {dict.tournamentPanelLabel} {panel.panel_number ? `#${panel.panel_number}` : ''}
                    </span>
                    <span dir="ltr" className="font-mono-num text-sm font-extrabold text-[#15803D]">
                      {formatUsdFromCents(panel.entry_fee_cents)}
                    </span>
                  </div>

                  <h3 className="text-xs sm:text-sm font-extrabold text-[#24221C] leading-snug truncate">
                    {panel.title}
                  </h3>

                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[#3E3A30] pt-0.5">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>
                        {panel.participants_count} / {panel.min_participants} ({dict.tournamentMaxLabel}{' '}
                        {panel.max_participants})
                      </span>
                    </span>
                  </div>

                  {/* Timed Registration & Play Windows */}
                  <div className="flex flex-col gap-0.5 text-[10.5px] font-mono-num text-[#3E3A30] bg-[#F9F7F2] px-2 py-1 border border-[#24221C]/20" style={{ borderRadius: '4px' }}>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 font-sans font-semibold">
                        <Clock className="w-3 h-3 text-[#B91C1C]" />
                        <span>{dict.registrationWindowLabel}:</span>
                      </span>
                      <span dir={lang === 'fa' ? 'rtl' : 'ltr'} className="font-bold text-[#B91C1C]">
                        {regOpen ? formatTimeRemaining(panel.registration_closes_at, lang) : `0${dict.minShort}`}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 font-sans font-semibold">
                        <Clock className="w-3 h-3 text-[#1D4ED8]" />
                        <span>{dict.playWindowLabel}:</span>
                      </span>
                      <span dir={lang === 'fa' ? 'rtl' : 'ltr'} className="font-bold text-[#1D4ED8]">
                        {formatTimeRemaining(panel.ends_at, lang)}
                      </span>
                    </div>
                  </div>

                  <div
                    className="w-full h-1.5 bg-[#EDE7DA] border border-[#24221C]/30 overflow-hidden"
                    style={{ borderRadius: '3px' }}
                  >
                    <div className="h-full bg-[#1D4ED8]" style={{ width: `${Math.max(3, progressPct)}%` }} />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#3E3A30]">
                    <span className="flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-[#B45309]" />
                      <span>
                        {panel.max_winners} {dict.tournamentWinnersLabel}
                      </span>
                    </span>
                    <span className="font-bold text-[#24221C] flex items-center gap-1">
                      <span>{dict.prizePoolLabel}:</span>
                      <span dir="ltr" className="font-mono-num">
                        {formatUsdFromCents(panel.prize_pool_cents)}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-[#3E3A30]">
                    <span>{dict.reentryFeeLabel}:</span>
                    <span dir="ltr" className="font-mono-num font-bold text-[#92400E]">
                      {panel.free_reentry ? dict.freeLabel : formatUsdFromCents(reentryCents)}
                    </span>
                  </div>
                </div>

                {panel.entered ? (
                  <div className="flex flex-col gap-1.5">
                    {panel.has_saved_match && (
                      <div
                        className="flex items-center justify-center gap-1 px-2 py-0.5 text-[10.5px] font-bold bg-[#FEF3C7] text-[#92400E] border border-[#D97706]"
                        style={{ borderRadius: '4px' }}
                      >
                        <Save className="w-3 h-3" />
                        <span>{dict.savedMatchBadge}</span>
                      </div>
                    )}

                    {hasFinishedOutcome ? (
                      playOpen && onPlayTournamentMatch ? (
                        <button
                          type="button"
                          data-testid={`replay-tournament-panel-${panel.panel_number ?? idx + 1}`}
                          disabled={busyId === panel.id}
                          onClick={() => handleEnter(panel, true)}
                          className={`w-full py-1.5 px-2 flex items-center justify-center gap-1 text-xs font-bold border border-[#24221C] shadow-[2px_2px_0px_#24221C] cursor-pointer whitespace-nowrap ${
                            panel.free_reentry
                              ? 'bg-[#15803D] hover:bg-[#166534] text-white'
                              : 'bg-[#D97706] hover:bg-[#B45309] text-white'
                          }`}
                          style={{ borderRadius: '5px' }}
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {panel.free_reentry
                              ? dict.replayFreeWinnerBtn
                              : `${dict.replayPaidLoserBtn} (${formatUsdFromCents(reentryCents)})`}
                          </span>
                        </button>
                      ) : (
                        <div
                          className="w-full py-1.5 px-2 flex items-center justify-center gap-1 text-[11px] font-bold bg-[#EDE7DA] text-[#24221C] border border-[#24221C]"
                          style={{ borderRadius: '5px' }}
                        >
                          <span>
                            {panel.user_outcome === 'won'
                              ? dict.winnerFreeReplayBadge
                              : dict.loserPaidReplayBadge}
                          </span>
                        </div>
                      )
                    ) : (playOpen || panel.has_saved_match) && onPlayTournamentMatch ? (
                      <button
                        type="button"
                        data-testid={`play-tournament-panel-${panel.panel_number ?? idx + 1}`}
                        onClick={() => {
                          void onPlayTournamentMatch(panel);
                        }}
                        className="w-full py-1.5 px-2 flex items-center justify-center gap-1 text-xs font-bold bg-[#15803D] hover:bg-[#166534] text-white border border-[#24221C] shadow-[2px_2px_0px_#24221C] cursor-pointer whitespace-nowrap"
                        style={{ borderRadius: '5px' }}
                      >
                        <Play className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {panel.has_saved_match
                            ? dict.resumeTournamentMatchBtn
                            : dict.enterTournamentMatchBtn}
                        </span>
                      </button>
                    ) : (
                      <div
                        className="w-full py-1.5 px-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold bg-[#DCFCE7] text-[#166534] border border-[#166534]"
                        style={{ borderRadius: '5px' }}
                      >
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{dict.registeredBadge}</span>
                        </span>
                        <span className="text-[10px] opacity-85">
                          {dict.tournamentWaitPlayWindowMsg} ({formatTimeRemaining(panel.starts_at, lang)})
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid={`enter-tournament-panel-${panel.panel_number ?? idx + 1}`}
                    disabled={busyId === panel.id || !regOpen}
                    onClick={() => handleEnter(panel, false)}
                    className="w-full py-1.5 px-2 text-xs font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#9CA3AF] text-white border border-[#24221C] shadow-[2px_2px_0px_#24221C] cursor-pointer whitespace-nowrap transition-colors"
                    style={{ borderRadius: '5px' }}
                  >
                    {busyId === panel.id ? '…' : dict.registerTournamentBtn}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
