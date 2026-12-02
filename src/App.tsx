import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BattlefieldCanvas,
  HudSnapshot,
  buildHudSnapshot,
} from './components/BattlefieldCanvas';
import { DiplomacyMarketModal } from './components/DiplomacyMarketModal';
import { DonateModal } from './components/DonateModal';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal, TournamentMatchSummary } from './components/Modals';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TitleScreen } from './components/TitleScreen';
import { VaultMarketModal } from './components/VaultMarketModal';
import { WalletModal } from './components/WalletModal';
import { gameAudio } from './game/audio';
import { DEFAULT_CREST_ID } from './game/crests';
import {
  MAX_ENEMIES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  breakDiplomacyPact,
  buildCastleFromBearer,
  clampEnemyCount,
  computePlayerTerritoryCamera,
  createInitialMatchState,
  creditVaultCoinsToMatch,
  demolishBuilding,
  deployVaultUnitNearCastle,
  deserializeDemoMatchState,
  deserializeTournamentMatchState,
  extractRemainingPlayerAssetsForVault,
  getFactionLayout,
  grantVaultMissilePad,
  plantFlagFromBearer,
  queueUnitTraining,
  removeAutoTradeRule,
  serializeDemoMatchState,
  serializeTournamentMatchState,
  signDiplomacyPact,
  toggleAutoTradeRule,
  tradeWithSystemMarket,
  transferUnitsToAlliedBase,
  upsertAutoTradeRule,
} from './game/rtsEngine';
import { CrestAtlas, SpriteAtlas, loadCrestAtlas, loadSpriteAtlas } from './game/sprites';
import { generateRandomMapSeed } from './game/terrain';
import {
  BuildingKind,
  CrestId,
  DifficultyLevel,
  Faction,
  GamePhase,
  LanguageCode,
  MissileKind,
  PactKind,
  ResourceNodeKind,
  RtsMatchState,
  UnitKind,
} from './game/types';
import {
  DEFAULT_LANGUAGE,
  getLanguageDir,
  isValidLanguage,
  localizeApiError,
} from './i18n/translations';
import {
  DemoSaveMetadata,
  clearDemoMatchLocally,
  extractDemoSaveMetadata,
  loadDemoMatchLocally,
  saveDemoMatchLocally,
} from './utils/demoStorage';
import {
  DemoVaultItemRow,
  P2PMarketListingRow,
  PaidHealthResponse,
  PaidLedgerEntry,
  PaidTournamentRow,
  PaidUserSession,
  PolPriceQuote,
  SystemCatalogItemRow,
  VaultItemRow,
  VaultSlotId,
  WithdrawalRow,
  burnVaultItemForDemo,
  clearCloudDemoMatch,
  clearInMemoryPaidSession,
  enterPaidTournament,
  fetchDemoVaultItems,
  fetchP2PMarketListings,
  fetchPaidHealth,
  fetchPaidTournaments,
  fetchPaidWallet,
  fetchPlayerVaultItems,
  fetchPolUsdQuote,
  fetchSystemMarketCatalog,
  fetchUserWithdrawals,
  finishTournamentMatch,
  loadCloudDemoMatch,
  loadTournamentMatchState,
  resolveVaultSlotId,
  restoreSupabasePaidSession,
  saveCloudDemoMatch,
  saveTournamentMatchState,
  useDemoVaultItem,
  useVaultItemInMatch,
} from './utils/paidApi';
import { getSavedCommanderUsername } from './utils/security';
import { supabase } from './utils/supabaseClient';
import { WalletSignerSession, startEip6963Discovery } from './utils/web3Wallet';

const LANG_STORAGE_KEY = 'randor_lang';

function getInitialLanguage(): LanguageCode {
  if (typeof window === 'undefined') return DEFAULT_LANGUAGE;
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (isValidLanguage(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LANGUAGE;
}

function hasAutostartParam(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const initialAutostart = hasAutostartParam();
  const initialPhase: GamePhase = initialAutostart ? 'playing' : 'title';
  const initialSavedUsername = getSavedCommanderUsername() || 'Commander';

  const [lang, setLang] = useState<LanguageCode>(getInitialLanguage);

  const matchRef = useRef<RtsMatchState>(
    createInitialMatchState(initialPhase, 'demo', initialSavedUsername, 3, {
      crestId: DEFAULT_CREST_ID,
      difficulty: 'hard',
    })
  );
  const spritesRef = useRef<SpriteAtlas>({});
  const crestsRef = useRef<CrestAtlas>({});
  const cameraRef = useRef<{ x: number; y: number; zoom: number }>({
    x: WORLD_WIDTH * 0.5,
    y: WORLD_HEIGHT * 0.5,
    zoom: -1,
  });

  const [demoName, setDemoName] = useState<string>(initialSavedUsername);
  const [demoEnemyCount, setDemoEnemyCount] = useState<number>(3);
  const [selectedCrest, setSelectedCrest] = useState<CrestId>(DEFAULT_CREST_ID);
  const difficulty: DifficultyLevel = 'hard';
  const [touchTool, setTouchTool] = useState<'command' | 'pan'>('command');
  const savedCameraBeforeTerritoryRef = useRef<{ x: number; y: number; zoom: number } | null>(null);
  const [territoryBuildView, setTerritoryBuildView] = useState<boolean>(false);
  const [phase, setPhase] = useState<GamePhase>(initialPhase);
  const [hud, setHud] = useState<HudSnapshot>(() => buildHudSnapshot(matchRef.current));
  const [sprites, setSprites] = useState<SpriteAtlas>({});
  const [muted, setMuted] = useState<boolean>(false);
  const [diplomacyMarketTab, setDiplomacyMarketTab] = useState<'diplomacy' | 'market' | null>(null);

  // Lifted Wallet, Vault, System Market, P2P Market & Timed Tournament State
  const [health, setHealth] = useState<PaidHealthResponse | null>(null);
  const [polQuote, setPolQuote] = useState<PolPriceQuote | null>(null);
  const [session, setSession] = useState<PaidUserSession | null>(null);
  const [signer, setSigner] = useState<WalletSignerSession | null>(null);
  const [balanceCents, setBalanceCents] = useState<number>(0);
  const [ledger, setLedger] = useState<PaidLedgerEntry[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [tournaments, setTournaments] = useState<PaidTournamentRow[]>([]);
  const [vaultItems, setVaultItems] = useState<VaultItemRow[]>([]);
  const [demoVaultItems, setDemoVaultItems] = useState<DemoVaultItemRow[]>([]);
  const [systemCatalog, setSystemCatalog] = useState<SystemCatalogItemRow[]>([]);
  const [marketListings, setMarketListings] = useState<P2PMarketListingRow[]>([]);

  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [donateModalOpen, setDonateModalOpen] = useState(false);
  const [vaultModalTab, setVaultModalTab] = useState<'vault' | 'demo_vault' | 'system' | 'market' | null>(null);
  const [savedDemoMeta, setSavedDemoMeta] = useState<DemoSaveMetadata | null>(() => loadDemoMatchLocally()?.meta ?? null);
  const [tournamentSummary, setTournamentSummary] = useState<TournamentMatchSummary | null>(null);
  const [replayError, setReplayError] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);

  const lastFinishedTournamentKeyRef = useRef<string | null>(null);

  const syncHudNow = useCallback(() => {
    setHud(buildHudSnapshot(matchRef.current));
  }, []);

  const refreshPublicPaidData = useCallback(async () => {
    try {
      const [tRes, cRes, mRes] = await Promise.all([
        fetchPaidTournaments().catch(() => ({ tournaments: [] })),
        fetchSystemMarketCatalog().catch(() => ({ catalog: [] })),
        fetchP2PMarketListings().catch(() => ({ listings: [] })),
      ]);
      setTournaments(tRes.tournaments);
      setSystemCatalog(cRes.catalog);
      setMarketListings(mRes.listings);
    } catch {
      // ignore offline fetch errors
    }
  }, []);

  const refreshPolQuote = useCallback(async () => {
    try {
      const q = await fetchPolUsdQuote();
      setPolQuote(q);
    } catch {
      // ignore temporary price feed error
    }
  }, []);

  const refreshAuthedData = useCallback(async () => {
    try {
      const [wRes, wdRes, iRes, dvRes, tRes, cRes, mRes] = await Promise.all([
        fetchPaidWallet().catch(() => ({ account: null, ledger: [] })),
        fetchUserWithdrawals().catch(() => ({ withdrawals: [] })),
        fetchPlayerVaultItems().catch(() => ({ items: [] })),
        fetchDemoVaultItems().catch(() => ({ items: [] })),
        fetchPaidTournaments().catch(() => ({ tournaments: [] })),
        fetchSystemMarketCatalog().catch(() => ({ catalog: [] })),
        fetchP2PMarketListings().catch(() => ({ listings: [] })),
      ]);
      if (wRes.account) {
        setBalanceCents(Number(wRes.account.balance_cents || 0));
      }
      setLedger(wRes.ledger);
      setWithdrawals(wdRes.withdrawals);
      setVaultItems(iRes.items);
      setDemoVaultItems(dvRes.items);
      setTournaments(tRes.tournaments);
      setSystemCatalog(cRes.catalog);
      setMarketListings(mRes.listings);
    } catch {
      // ignore temporary errors
    }
  }, []);

  useEffect(() => {
    startEip6963Discovery();
    fetchPaidHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
    void refreshPolQuote();
    void refreshPublicPaidData();

    restoreSupabasePaidSession()
      .then((restored) => {
        if (restored) {
          setSession(restored);
          setBalanceCents(restored.balanceCents);
          void refreshAuthedData();
          if (!loadDemoMatchLocally()) {
            loadCloudDemoMatch()
              .then((cloudRes) => {
                const cloudDemo = deserializeDemoMatchState(cloudRes.matchState);
                if (cloudDemo) {
                  const meta = saveDemoMatchLocally(cloudDemo) ?? extractDemoSaveMetadata(cloudDemo, cloudRes.updatedAt ?? undefined);
                  setSavedDemoMeta(meta);
                }
              })
              .catch(() => {});
          }
        }
      })
      .catch(() => {});

    const { data: sub } = supabase.auth.onAuthStateChange((_event, authSess) => {
      if (!authSess) {
        setSession(null);
        setBalanceCents(0);
        setLedger([]);
        setWithdrawals([]);
        setVaultItems([]);
        setDemoVaultItems([]);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [refreshAuthedData, refreshPolQuote, refreshPublicPaidData]);

  const handleWalletAuthenticated = useCallback(
    async (user: PaidUserSession, activeSigner: WalletSignerSession | null) => {
      setSession(user);
      if (activeSigner) {
        setSigner(activeSigner);
      }
      setBalanceCents(user.balanceCents);
      await refreshAuthedData();
    },
    [refreshAuthedData]
  );

  const handleDisconnectWallet = useCallback(() => {
    if (signer?.disconnect) {
      void signer.disconnect();
    }
    setSigner(null);
  }, [signer]);

  const handleSignOutAccount = useCallback(async () => {
    clearInMemoryPaidSession();
    if (signer?.disconnect) {
      await signer.disconnect().catch(() => {});
    }
    setSession(null);
    setSigner(null);
    setBalanceCents(0);
    setLedger([]);
    setWithdrawals([]);
    setVaultItems([]);
    setDemoVaultItems([]);
    await refreshPublicPaidData();
  }, [refreshPublicPaidData, signer]);

  // Apply <html> lang and dir reactively
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = getLanguageDir(lang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const handleChangeLanguage = useCallback((nextLang: LanguageCode) => {
    setLang(nextLang);
  }, []);

  useEffect(() => {
    document.body.dataset.state = phase;
    gameAudio.syncMenuMusic(phase);
  }, [phase]);

  useEffect(() => {
    const handleUnlock = () => {
      gameAudio.unlockFromGesture();
    };
    const events = ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown', 'wheel'] as const;
    for (const ev of events) {
      document.addEventListener(ev, handleUnlock, { capture: true, passive: true });
    }
    return () => {
      for (const ev of events) {
        document.removeEventListener(ev, handleUnlock, { capture: true });
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([loadSpriteAtlas(), loadCrestAtlas()]).then(([loadedSprites, loadedCrests]) => {
      if (!active) return;
      spritesRef.current = loadedSprites;
      crestsRef.current = loadedCrests;
      setSprites(loadedSprites);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectCrest = useCallback((crestId: CrestId) => {
    setSelectedCrest(crestId);
  }, []);

  const persistActiveTournamentSnapshot = useCallback(
    (state: RtsMatchState) => {
      if (state.mode !== 'tournament' || !state.tournamentId || state.outcome !== 'none') return;
      const serialized = serializeTournamentMatchState(state);
      void saveTournamentMatchState(state.tournamentId, serialized).catch(() => {});
    },
    []
  );

  const persistActiveDemoSnapshot = useCallback(
    (state: RtsMatchState, saveToCloud = false) => {
      if (state.mode !== 'demo' || state.outcome !== 'none') return;
      const meta = saveDemoMatchLocally(state);
      if (meta) {
        setSavedDemoMeta(meta);
      }
      if (saveToCloud && session) {
        void saveCloudDemoMatch(serializeDemoMatchState(state)).catch(() => {});
      }
    },
    [session]
  );

  // Auto-save active tournament OR demo match periodically & on unload
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'paused') return;
    const state = matchRef.current;
    if (state.outcome !== 'none') return;

    const interval = window.setInterval(() => {
      const cur = matchRef.current;
      if (cur.mode === 'tournament' && cur.tournamentId && cur.outcome === 'none') {
        persistActiveTournamentSnapshot(cur);
      } else if (cur.mode === 'demo' && cur.outcome === 'none') {
        persistActiveDemoSnapshot(cur, false);
      }
    }, 4000);

    const onUnload = () => {
      const cur = matchRef.current;
      if (cur.mode === 'tournament' && cur.tournamentId && cur.outcome === 'none') {
        persistActiveTournamentSnapshot(cur);
      } else if (cur.mode === 'demo' && cur.outcome === 'none') {
        persistActiveDemoSnapshot(cur, false);
      }
    };

    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('pagehide', onUnload);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('pagehide', onUnload);
    };
  }, [phase, persistActiveTournamentSnapshot, persistActiveDemoSnapshot]);

  // Clear finished Demo save OR record finished tournament match -> save remaining assets to Vault
  useEffect(() => {
    if (phase !== 'gameover') return;
    const state = matchRef.current;
    if (state.mode === 'demo') {
      clearDemoMatchLocally();
      setSavedDemoMeta(null);
      if (session) {
        void clearCloudDemoMatch().catch(() => {});
      }
      return;
    }
    if (state.mode !== 'tournament' || !state.tournamentId || !session) return;

    const finishKey = `${state.tournamentId}:${Math.floor(state.stats.elapsedSeconds)}:${state.outcome}`;
    if (lastFinishedTournamentKeyRef.current === finishKey) return;
    lastFinishedTournamentKeyRef.current = finishKey;

    const outcome: 'won' | 'lost' = state.outcome === 'victory' ? 'won' : 'lost';
    const assets = extractRemainingPlayerAssetsForVault(state);
    const score = Math.max(
      0,
      Math.round(state.stats.enemyUnitsDefeated * 100 + state.stats.playerCastleHp)
    );
    const matchedPanel = tournaments.find((tRow) => tRow.id === state.tournamentId);
    const reentryFeeCents =
      matchedPanel?.reentry_fee_cents ?? matchedPanel?.entry_fee_cents ?? 0;

    finishTournamentMatch(state.tournamentId, outcome, assets, score)
      .then((res) => {
        setTournamentSummary({
          outcome: res.outcome,
          freeReentry: res.freeReentry,
          reentryFeeCents: res.reentryFeeCents ?? reentryFeeCents,
          mintedCount: res.savedItemsCount ?? res.mintedCount ?? 0,
        });
        void refreshAuthedData();
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'TOURNAMENT_FINISH_FAILED';
        setReplayError(localizeApiError(msg, lang));
      });
  }, [phase, session, tournaments, refreshAuthedData, lang]);

  const startSinglePlayerMatch = useCallback(
    (overrideDemoName?: string, overrideEnemyCount?: number) => {
      const activeEl = document.activeElement as HTMLElement | null;
      activeEl?.blur();
      clearDemoMatchLocally();
      setSavedDemoMeta(null);
      const playerLabel = overrideDemoName ?? demoName;
      const enemies = clampEnemyCount(overrideEnemyCount ?? demoEnemyCount, 1, MAX_ENEMIES);
      const freshSeed = generateRandomMapSeed();
      const nextState = createInitialMatchState('playing', 'demo', playerLabel, enemies, {
        crestId: selectedCrest,
        mapSeed: freshSeed,
        difficulty,
      });
      matchRef.current = nextState;
      const pLayout = getFactionLayout(nextState, 'player');
      const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
      cameraRef.current.zoom = isNarrow ? 0.66 : 0.88;
      cameraRef.current.x = pLayout.castleX + pLayout.dirX * 260;
      cameraRef.current.y = pLayout.castleY + pLayout.dirY * 140;
      document.body.dataset.state = 'playing';
      gameAudio.syncMenuMusic('playing');
      setTournamentSummary(null);
      setReplayError(null);
      setPhase('playing');
      setDiplomacyMarketTab(null);
      setVaultModalTab(null);
      setWalletModalOpen(false);
      setDonateModalOpen(false);
      syncHudNow();
    },
    [demoName, demoEnemyCount, selectedCrest, difficulty, syncHudNow]
  );

  const handleResumeSavedDemo = useCallback(async () => {
    let restored: RtsMatchState | null = loadDemoMatchLocally()?.matchState ?? null;
    if (!restored && session) {
      try {
        const cloudRes = await loadCloudDemoMatch();
        restored = deserializeDemoMatchState(cloudRes.matchState);
      } catch {
        // ignore fallback load failure
      }
    }
    if (!restored) {
      clearDemoMatchLocally();
      setSavedDemoMeta(null);
      return;
    }
    restored.phase = 'playing';
    matchRef.current = restored;
    const castle = restored.buildings.find((b) => b.faction === 'player' && b.kind === 'castle');
    const pLayout = getFactionLayout(restored, 'player');
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
    cameraRef.current.zoom = isNarrow ? 0.66 : 0.88;
    cameraRef.current.x = (castle?.x ?? pLayout.castleX) + pLayout.dirX * 260;
    cameraRef.current.y = (castle?.y ?? pLayout.castleY) + pLayout.dirY * 140;

    setTournamentSummary(null);
    setReplayError(null);
    document.body.dataset.state = 'playing';
    gameAudio.syncMenuMusic('playing');
    setPhase('playing');
    setDiplomacyMarketTab(null);
    setVaultModalTab(null);
    setWalletModalOpen(false);
    setDonateModalOpen(false);
    syncHudNow();
  }, [session, syncHudNow]);

  const handleClearSavedDemo = useCallback(() => {
    clearDemoMatchLocally();
    setSavedDemoMeta(null);
    if (session) {
      void clearCloudDemoMatch().catch(() => {});
    }
  }, [session]);

  const launchFreshTournamentMatch = useCallback(
    (panel: PaidTournamentRow) => {
      const activeEl = document.activeElement as HTMLElement | null;
      activeEl?.blur();
      lastFinishedTournamentKeyRef.current = null;
      setTournamentSummary(null);
      setReplayError(null);

      const playerLabel = session?.username || demoName || 'Commander';
      const enemies = clampEnemyCount(
        Math.max(1, Math.min(MAX_ENEMIES, panel.participants_count - 1 || 3)),
        1,
        MAX_ENEMIES
      );
      const nextState = createInitialMatchState('playing', 'tournament', playerLabel, enemies, {
        crestId: selectedCrest,
        mapSeed: generateRandomMapSeed(),
        difficulty,
      });
      nextState.tournamentId = panel.id;
      nextState.tournamentTitle = panel.title;
      nextState.tournamentEndsAtMs = Date.parse(panel.ends_at);

      matchRef.current = nextState;
      const pLayout = getFactionLayout(nextState, 'player');
      const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
      cameraRef.current.zoom = isNarrow ? 0.66 : 0.88;
      cameraRef.current.x = pLayout.castleX + pLayout.dirX * 260;
      cameraRef.current.y = pLayout.castleY + pLayout.dirY * 140;

      document.body.dataset.state = 'playing';
      gameAudio.syncMenuMusic('playing');
      setPhase('playing');
      setDiplomacyMarketTab(null);
      setVaultModalTab(null);
      setWalletModalOpen(false);
      syncHudNow();
      persistActiveTournamentSnapshot(nextState);
    },
    [session, demoName, selectedCrest, difficulty, syncHudNow, persistActiveTournamentSnapshot]
  );

  const handleStartOrResumeTournament = useCallback(
    async (panel: PaidTournamentRow) => {
      if (!session) {
        setWalletModalOpen(true);
        return;
      }
      try {
        const savedRes = await loadTournamentMatchState(panel.id);
        const restored = deserializeTournamentMatchState(savedRes.matchState);
        if (restored) {
          restored.tournamentTitle = panel.title;
          restored.tournamentEndsAtMs = Date.parse(panel.ends_at);
          matchRef.current = restored;
          const castle = restored.buildings.find((b) => b.faction === 'player' && b.kind === 'castle');
          const pLayout = getFactionLayout(restored, 'player');
          const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
          cameraRef.current.zoom = isNarrow ? 0.66 : 0.88;
          cameraRef.current.x = (castle?.x ?? pLayout.castleX) + pLayout.dirX * 260;
          cameraRef.current.y = (castle?.y ?? pLayout.castleY) + pLayout.dirY * 140;

          lastFinishedTournamentKeyRef.current = null;
          setTournamentSummary(null);
          setReplayError(null);
          document.body.dataset.state = 'playing';
          gameAudio.syncMenuMusic('playing');
          setPhase('playing');
          setDiplomacyMarketTab(null);
          setVaultModalTab(null);
          setWalletModalOpen(false);
          syncHudNow();
          return;
        }
      } catch {
        // fallback to fresh start
      }
      launchFreshTournamentMatch(panel);
    },
    [session, launchFreshTournamentMatch, syncHudNow]
  );

  const handleStartDemo = useCallback(
    (username: string, enemyCount: number) => {
      const clean = username.trim() || 'Commander';
      const clampedEnemies = clampEnemyCount(enemyCount, 1, MAX_ENEMIES);
      setDemoName(clean);
      setDemoEnemyCount(clampedEnemies);
      startSinglePlayerMatch(clean, clampedEnemies);
    },
    [startSinglePlayerMatch]
  );

  const handleRestart = useCallback(async () => {
    const state = matchRef.current;
    if (state.mode === 'tournament' && state.tournamentId) {
      const panel = tournaments.find((row) => row.id === state.tournamentId);
      if (!panel) return;
      if (state.outcome === 'none') {
        persistActiveTournamentSnapshot(state);
        return;
      }
      setReplayError(null);
      setReplaying(true);
      try {
        await enterPaidTournament(panel.id);
        await refreshAuthedData();
        launchFreshTournamentMatch(panel);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'TOURNAMENT_REPLAY_FAILED';
        setReplayError(localizeApiError(msg, lang));
        if (msg.includes('INSUFFICIENT_BALANCE')) {
          setWalletModalOpen(true);
        }
      } finally {
        setReplaying(false);
      }
      return;
    }
    startSinglePlayerMatch();
  }, [
    tournaments,
    persistActiveTournamentSnapshot,
    refreshAuthedData,
    launchFreshTournamentMatch,
    lang,
    startSinglePlayerMatch,
  ]);

  const handleTogglePause = useCallback(() => {
    const state = matchRef.current;
    if (state.phase === 'playing') {
      persistActiveTournamentSnapshot(state);
      if (state.mode === 'demo' && state.outcome === 'none') {
        persistActiveDemoSnapshot(state, false);
      }
      state.phase = 'paused';
      document.body.dataset.state = 'paused';
      setPhase('paused');
    } else if (state.phase === 'paused') {
      state.phase = 'playing';
      document.body.dataset.state = 'playing';
      setPhase('playing');
    }
    syncHudNow();
  }, [persistActiveTournamentSnapshot, persistActiveDemoSnapshot, syncHudNow]);

  const handleSaveDemoMatch = useCallback(() => {
    const state = matchRef.current;
    if (state.mode === 'demo' && state.outcome === 'none') {
      persistActiveDemoSnapshot(state, true);
    }
  }, [persistActiveDemoSnapshot]);

  const handleBackToTitle = useCallback(() => {
    const prev = matchRef.current;
    if (prev.mode === 'tournament' && prev.tournamentId && prev.outcome === 'none') {
      persistActiveTournamentSnapshot(prev);
      void refreshAuthedData();
    } else if (prev.mode === 'demo' && prev.outcome === 'none') {
      persistActiveDemoSnapshot(prev, true);
    }
    matchRef.current = createInitialMatchState('title', 'demo', demoName, demoEnemyCount, {
      crestId: selectedCrest,
      mapSeed: generateRandomMapSeed(),
      difficulty,
    });
    cameraRef.current.zoom = -1;
    document.body.dataset.state = 'title';
    setPhase('title');
    setDiplomacyMarketTab(null);
    setVaultModalTab(null);
    setTournamentSummary(null);
    setReplayError(null);
    syncHudNow();
  }, [
    persistActiveTournamentSnapshot,
    persistActiveDemoSnapshot,
    refreshAuthedData,
    demoName,
    demoEnemyCount,
    selectedCrest,
    difficulty,
    syncHudNow,
  ]);

  const handleDeployVaultItemInMatch = useCallback(
    async (item: VaultItemRow) => {
      const state = matchRef.current;
      if (state.mode !== 'tournament' || !state.tournamentId || state.outcome !== 'none' || !session) {
        throw new Error('TOURNAMENT_MATCH_NOT_ACTIVE');
      }

      const slot = resolveVaultSlotId(item);
      if (slot === 'missile_1' || slot === 'missile_2' || slot === 'missile_3') {
        const hasCastle = state.buildings.some(
          (b) => b.faction === 'player' && b.kind === 'castle' && b.hp > 0
        );
        if (!hasCastle) throw new Error('CASTLE_NOT_ACTIVE');
      } else if (slot !== 'token') {
        const hasBase = state.buildings.some(
          (b) =>
            b.faction === 'player' &&
            (b.kind === 'castle' || b.kind === 'barracks') &&
            b.hp > 0
        );
        if (!hasBase) throw new Error('BASE_NOT_ACTIVE');
      }

      await useVaultItemInMatch(item.id, state.tournamentId);

      if (slot === 'token') {
        const amount = Number(item.metadata?.coinsAmount || 5000);
        creditVaultCoinsToMatch(state, amount);
        gameAudio.playCoin();
      } else if (slot === 'missile_1' || slot === 'missile_2' || slot === 'missile_3') {
        grantVaultMissilePad(state, slot);
        gameAudio.playBuild();
      } else {
        deployVaultUnitNearCastle(state, slot as UnitKind);
        gameAudio.playBuild();
      }

      syncHudNow();
      persistActiveTournamentSnapshot(state);
      await refreshAuthedData();
    },
    [session, syncHudNow, persistActiveTournamentSnapshot, refreshAuthedData]
  );

  const handleBurnVaultItemToDemo = useCallback(
    async (item: VaultItemRow, slotId: VaultSlotId) => {
      await burnVaultItemForDemo(item.id, slotId);
      await refreshAuthedData();
    },
    [refreshAuthedData]
  );

  const handleDeployDemoVaultItemInMatch = useCallback(
    async (dItem: DemoVaultItemRow) => {
      const state = matchRef.current;
      if (state.mode !== 'demo' || state.outcome !== 'none' || !session) {
        throw new Error('DEMO_MATCH_NOT_ACTIVE');
      }

      const slot = dItem.slot_id;
      if (slot === 'missile_1' || slot === 'missile_2' || slot === 'missile_3') {
        const hasCastle = state.buildings.some(
          (b) => b.faction === 'player' && b.kind === 'castle' && b.hp > 0
        );
        if (!hasCastle) throw new Error('CASTLE_NOT_ACTIVE');
      } else if (slot !== 'token') {
        const hasBase = state.buildings.some(
          (b) =>
            b.faction === 'player' &&
            (b.kind === 'castle' || b.kind === 'barracks') &&
            b.hp > 0
        );
        if (!hasBase) throw new Error('BASE_NOT_ACTIVE');
      }

      await useDemoVaultItem(dItem.id);

      if (slot === 'token') {
        const amount = Number(dItem.metadata?.coinsAmount || 5000);
        creditVaultCoinsToMatch(state, amount);
        gameAudio.playCoin();
      } else if (slot === 'missile_1' || slot === 'missile_2' || slot === 'missile_3') {
        grantVaultMissilePad(state, slot);
        gameAudio.playBuild();
      } else {
        deployVaultUnitNearCastle(state, slot as UnitKind);
        gameAudio.playBuild();
      }

      syncHudNow();
      persistActiveDemoSnapshot(state, true);
      await refreshAuthedData();
    },
    [session, syncHudNow, persistActiveDemoSnapshot, refreshAuthedData]
  );

  const handleToggleMute = useCallback(() => {
    const nextMuted = gameAudio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleZoomDelta = useCallback((delta: number) => {
    cameraRef.current.zoom = Math.max(0.14, Math.min(1.65, cameraRef.current.zoom + delta));
  }, []);

  const handleCenterCamera = useCallback(() => {
    const s = matchRef.current;
    const pLayout = getFactionLayout(s, 'player');
    const castle = s.buildings.find((b) => b.faction === 'player' && b.kind === 'castle');
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640;
    cameraRef.current.zoom = isNarrow ? 0.66 : 0.88;
    cameraRef.current.x = (castle?.x ?? pLayout.castleX) + pLayout.dirX * 260;
    cameraRef.current.y = (castle?.y ?? pLayout.castleY) + pLayout.dirY * 140;
    savedCameraBeforeTerritoryRef.current = null;
    setTerritoryBuildView(false);
  }, []);

  const handleFitOwnTerritory = useCallback(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
    if (!territoryBuildView) {
      savedCameraBeforeTerritoryRef.current = {
        x: cameraRef.current.x,
        y: cameraRef.current.y,
        zoom: cameraRef.current.zoom,
      };
    }
    const cam = computePlayerTerritoryCamera(matchRef.current, vw, vh);
    cameraRef.current.x = cam.x;
    cameraRef.current.y = cam.y;
    cameraRef.current.zoom = cam.zoom;
    setTerritoryBuildView(true);
  }, [territoryBuildView]);

  const handleToggleTerritoryBuildView = useCallback(() => {
    setTerritoryBuildView((prev) => {
      const next = !prev;
      if (next) {
        savedCameraBeforeTerritoryRef.current = {
          x: cameraRef.current.x,
          y: cameraRef.current.y,
          zoom: cameraRef.current.zoom,
        };
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
        const cam = computePlayerTerritoryCamera(matchRef.current, vw, vh);
        cameraRef.current.x = cam.x;
        cameraRef.current.y = cam.y;
        cameraRef.current.zoom = cam.zoom;
      } else if (savedCameraBeforeTerritoryRef.current) {
        cameraRef.current.x = savedCameraBeforeTerritoryRef.current.x;
        cameraRef.current.y = savedCameraBeforeTerritoryRef.current.y;
        cameraRef.current.zoom = savedCameraBeforeTerritoryRef.current.zoom;
        savedCameraBeforeTerritoryRef.current = null;
      }
      return next;
    });
  }, []);

  const handleSelectBuildMode = useCallback(
    (kind: BuildingKind | null) => {
      matchRef.current.activeBuildMode = kind;
      if (kind) {
        matchRef.current.activeMissileKind = null;
        matchRef.current.selectedMissileId = null;
        setTouchTool('command');
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleSelectMissileKind = useCallback(
    (kind: MissileKind | null) => {
      matchRef.current.activeMissileKind = kind;
      matchRef.current.selectedMissileId = null;
      if (kind) {
        matchRef.current.activeBuildMode = null;
        setTouchTool('command');
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleDemolishSelectedBuilding = useCallback(() => {
    const state = matchRef.current;
    if (!state.selectedBuildingId) return;
    const res = demolishBuilding(state, state.selectedBuildingId, 'player');
    if (res.ok) {
      gameAudio.playBuild();
    } else if (res.reason) {
      state.lastEventMessage = res.reason;
      state.lastEventCounter += 1;
    }
    syncHudNow();
  }, [syncHudNow]);

  const handlePlantFlagFromBearer = useCallback(
    (unitId: string) => {
      const state = matchRef.current;
      const res = plantFlagFromBearer(state, unitId, 'player');
      if (res.ok) {
        gameAudio.playBuild();
      } else if (res.reason) {
        state.lastEventMessage = res.reason;
        state.lastEventCounter += 1;
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleBuildCastleFromBearer = useCallback(
    (unitId: string) => {
      const state = matchRef.current;
      const res = buildCastleFromBearer(state, unitId, 'player');
      if (res.ok) {
        gameAudio.playBuild();
      } else if (res.reason) {
        state.lastEventMessage = res.reason;
        state.lastEventCounter += 1;
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleTransferToAlliedBase = useCallback(
    (targetBuildingId: string) => {
      const state = matchRef.current;
      if (state.selectedUnitIds.length === 0) return;
      const res = transferUnitsToAlliedBase(
        state,
        state.selectedUnitIds,
        targetBuildingId,
        'player'
      );
      if (res.ok) {
        gameAudio.playBuild();
      } else if (res.reason) {
        state.lastEventMessage = res.reason;
        state.lastEventCounter += 1;
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleSetBatchSize = useCallback(
    (size: 1 | 3 | 5) => {
      matchRef.current.deployBatchSize = size;
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleTrainUnit = useCallback(
    (kind: UnitKind) => {
      const state = matchRef.current;
      const selectedBarracks = state.selectedBuildingId
        ? state.buildings.find(
            (b) =>
              b.id === state.selectedBuildingId &&
              b.faction === 'player' &&
              b.kind === 'barracks' &&
              b.hp > 0
          )
        : undefined;
      const targetBarracksId = selectedBarracks?.id ?? null;

      const res = queueUnitTraining(state, kind, 'player', state.deployBatchSize, targetBarracksId);
      if (res.ok) {
        gameAudio.playBuild();
      } else if (res.reason) {
        state.lastEventMessage = res.reason;
        state.lastEventCounter += 1;
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleCycleBarracks = useCallback(() => {
    const state = matchRef.current;
    const ownBarracks = state.buildings.filter(
      (b) => b.faction === 'player' && b.kind === 'barracks' && b.hp > 0
    );
    if (ownBarracks.length === 0) return;
    const curIdx = ownBarracks.findIndex((b) => b.id === state.selectedBuildingId);
    const nextIdx = (curIdx + 1) % ownBarracks.length;
    const nextBarracks = ownBarracks[nextIdx];
    state.selectedBuildingId = nextBarracks.id;
    state.selectedUnitIds = [];
    cameraRef.current.x = nextBarracks.x;
    cameraRef.current.y = nextBarracks.y;
    syncHudNow();
  }, [syncHudNow]);

  const handleSelectAllArmy = useCallback(() => {
    const state = matchRef.current;
    state.selectedUnitIds = state.units
      .filter((u) => u.faction === 'player' && !u.isDead)
      .map((u) => u.id);
    setTouchTool('command');
    syncHudNow();
  }, [syncHudNow]);

  const handleDeselectUnits = useCallback(() => {
    const state = matchRef.current;
    if (state.selectedUnitIds.length > 0) {
      state.selectedUnitIds = [];
      syncHudNow();
    }
  }, [syncHudNow]);

  // Diplomacy & Resource Market Callbacks
  const handleSignPact = useCallback(
    (targetFaction: Faction, kind: PactKind, durationMinutes: number) => {
      const state = matchRef.current;
      const res = signDiplomacyPact(state, 'player', targetFaction, kind, durationMinutes);
      if (!res.ok && res.reason) {
        state.lastEventMessage = res.reason;
        state.lastEventCounter += 1;
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleBreakPact = useCallback(
    (targetFaction: Faction) => {
      const state = matchRef.current;
      breakDiplomacyPact(state, 'player', targetFaction);
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleSystemTrade = useCallback(
    (resource: ResourceNodeKind, side: 'buy' | 'sell', quantity: number) => {
      const state = matchRef.current;
      const res = tradeWithSystemMarket(state, 'player', resource, side, quantity);
      if (res.ok) {
        gameAudio.playCoin();
      } else if (res.reason) {
        state.lastEventMessage = res.reason;
        state.lastEventCounter += 1;
      }
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleUpsertAutoTradeRule = useCallback(
    (input: {
      id?: string;
      resource: ResourceNodeKind;
      side: 'sell' | 'buy';
      threshold: number;
      quantity: number;
    }): { ok: boolean; reason?: string } => {
      const state = matchRef.current;
      const res = upsertAutoTradeRule(state, 'player', input);
      if (res.ok) {
        syncHudNow();
      }
      return { ok: res.ok, reason: res.reason };
    },
    [syncHudNow]
  );

  const handleToggleAutoTradeRule = useCallback(
    (ruleId: string) => {
      const state = matchRef.current;
      if (!toggleAutoTradeRule(state, 'player', ruleId)) return;
      syncHudNow();
    },
    [syncHudNow]
  );

  const handleRemoveAutoTradeRule = useCallback(
    (ruleId: string) => {
      const state = matchRef.current;
      if (!removeAutoTradeRule(state, 'player', ruleId)) return;
      syncHudNow();
    },
    [syncHudNow]
  );

  const myResources = matchRef.current.factionResources.player ?? {
    water: hud.water,
    wheat: hud.wheat,
    wood: hud.wood,
    stone: hud.stone,
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden">
      <BattlefieldCanvas
        matchRef={matchRef}
        spritesRef={spritesRef}
        crestsRef={crestsRef}
        lang={lang}
        touchTool={touchTool}
        onHudSync={setHud}
        onPhaseChange={setPhase}
        onTogglePause={handleTogglePause}
        onToggleMute={handleToggleMute}
        onRestart={() => {
          void handleRestart();
        }}
        cameraRef={cameraRef}
      />

      {phase === 'title' && (
        <TitleScreen
          lang={lang}
          onChangeLanguage={handleChangeLanguage}
          selectedCrest={selectedCrest}
          muted={muted}
          session={session}
          balanceCents={balanceCents}
          vaultCount={vaultItems.length}
          tournaments={tournaments}
          savedDemoMeta={savedDemoMeta}
          onSelectCrest={handleSelectCrest}
          onToggleMute={handleToggleMute}
          onUsernameSaved={(u) => setDemoName(u)}
          onOpenWallet={() => setWalletModalOpen(true)}
          onOpenVault={(tab = 'vault') => setVaultModalTab(tab)}
          onOpenDonate={() => setDonateModalOpen(true)}
          onRefreshAll={session ? refreshAuthedData : refreshPublicPaidData}
          onPlayTournamentMatch={handleStartOrResumeTournament}
          onStartDemo={handleStartDemo}
          onResumeSavedDemo={() => {
            void handleResumeSavedDemo();
          }}
          onClearSavedDemo={handleClearSavedDemo}
        />
      )}

      {(phase === 'playing' || phase === 'paused') && (
        <GameHud
          lang={lang}
          hud={hud}
          resources={myResources}
          sprites={sprites}
          muted={muted}
          touchTool={touchTool}
          territoryBuildView={territoryBuildView}
          onSetTouchTool={setTouchTool}
          onZoomDelta={handleZoomDelta}
          onCenterCamera={handleCenterCamera}
          onFitOwnTerritory={handleFitOwnTerritory}
          onToggleTerritoryBuildView={handleToggleTerritoryBuildView}
          onSelectBuildMode={handleSelectBuildMode}
          onSelectMissileKind={handleSelectMissileKind}
          onDemolishSelectedBuilding={handleDemolishSelectedBuilding}
          onPlantFlagFromBearer={handlePlantFlagFromBearer}
          onBuildCastleFromBearer={handleBuildCastleFromBearer}
          onTransferToAlliedBase={handleTransferToAlliedBase}
          onSetBatchSize={handleSetBatchSize}
          onTrainUnit={handleTrainUnit}
          onCycleBarracks={handleCycleBarracks}
          onSelectAllArmy={handleSelectAllArmy}
          onDeselectUnits={handleDeselectUnits}
          onOpenDiplomacy={() => setDiplomacyMarketTab('diplomacy')}
          onOpenMarket={() => setDiplomacyMarketTab('market')}
          onOpenVaultMarkets={() =>
            setVaultModalTab(hud.mode === 'tournament' ? 'system' : 'demo_vault')
          }
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onRestart={() => {
            void handleRestart();
          }}
        />
      )}

      {diplomacyMarketTab && (phase === 'playing' || phase === 'paused') && (
        <DiplomacyMarketModal
          lang={lang}
          initialTab={diplomacyMarketTab}
          hud={hud}
          resources={myResources}
          onSignPact={handleSignPact}
          onBreakPact={handleBreakPact}
          onSystemTrade={handleSystemTrade}
          onUpsertAutoTradeRule={handleUpsertAutoTradeRule}
          onToggleAutoTradeRule={handleToggleAutoTradeRule}
          onRemoveAutoTradeRule={handleRemoveAutoTradeRule}
          onTransferToAlliedBase={handleTransferToAlliedBase}
          onClose={() => setDiplomacyMarketTab(null)}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          lang={lang}
          isTournament={hud.mode === 'tournament'}
          onResume={handleTogglePause}
          onSaveDemoGame={hud.mode === 'demo' ? handleSaveDemoMatch : undefined}
          onRestart={() => {
            void handleRestart();
          }}
          onBackToTitle={handleBackToTitle}
        />
      )}

      {phase === 'gameover' && (
        <GameOverModal
          lang={lang}
          hud={hud}
          tournamentSummary={tournamentSummary}
          replayError={replayError}
          replaying={replaying}
          onPlayAgain={() => {
            void handleRestart();
          }}
          onBackToTitle={handleBackToTitle}
        />
      )}

      {walletModalOpen && (
        <WalletModal
          lang={lang}
          commanderUsername={demoName}
          health={health}
          polQuote={polQuote}
          session={session}
          signer={signer}
          balanceCents={balanceCents}
          ledger={ledger}
          withdrawals={withdrawals}
          onClose={() => setWalletModalOpen(false)}
          onAuthenticated={handleWalletAuthenticated}
          onRefreshWallet={refreshAuthedData}
          onRefreshPolQuote={refreshPolQuote}
          onDisconnectWallet={handleDisconnectWallet}
          onSignOutAccount={handleSignOutAccount}
        />
      )}

      {donateModalOpen && (
        <DonateModal
          lang={lang}
          health={health}
          polQuote={polQuote}
          session={session}
          signer={signer}
          onSignerConnected={(nextSigner) => setSigner(nextSigner)}
          onClose={() => setDonateModalOpen(false)}
        />
      )}

      {vaultModalTab && (
        <VaultMarketModal
          lang={lang}
          initialTab={vaultModalTab}
          sprites={sprites}
          session={session}
          balanceCents={balanceCents}
          items={vaultItems}
          demoVaultItems={demoVaultItems}
          systemCatalog={systemCatalog}
          listings={marketListings}
          activeTournamentId={
            (phase === 'playing' || phase === 'paused') && hud.mode === 'tournament'
              ? hud.tournamentId
              : undefined
          }
          inDemoMatch={(phase === 'playing' || phase === 'paused') && hud.mode === 'demo'}
          onDeployVaultItem={handleDeployVaultItemInMatch}
          onBurnToDemo={handleBurnVaultItemToDemo}
          onDeployDemoVaultItem={handleDeployDemoVaultItemInMatch}
          onOpenWallet={() => {
            setVaultModalTab(null);
            setWalletModalOpen(true);
          }}
          onClose={() => setVaultModalTab(null)}
          onRefreshAll={session ? refreshAuthedData : refreshPublicPaidData}
        />
      )}

      <OfflineIndicator lang={lang} />
    </main>
  );
}
