import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Building2,
  Castle,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Crosshair,
  Eye,
  Flag,
  Flame,
  GripHorizontal,
  GripVertical,
  Hammer,
  Hand,
  Handshake,
  Home,
  Maximize2,
  Package,
  Pause,
  Rocket,
  RotateCcw,
  Shield,
  Sprout,
  Store,
  Swords,
  Trash2,
  Trees,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getCrestOption } from '../game/crests';
import {
  BUILDING_BLUEPRINTS,
  COIN_ICON_SRC,
  FLAG_CASTLE_DOLLAR_COST,
  FLAG_CASTLE_STONE_COST,
  FLAG_CASTLE_WOOD_COST,
  MISSILE_BLUEPRINTS,
  UNIT_BLUEPRINTS,
  canAffordBuilding,
  canAffordUnitFull,
  formatGameDollars,
  getBuildingDollarCost,
  getUnitDollarCost,
} from '../game/economy';
import { SpriteAtlas } from '../game/sprites';
import {
  BuildingKind,
  LanguageCode,
  MissileKind,
  Resources,
  UnitKind,
} from '../game/types';
import {
  getBiomeLabel,
  getMissileLabel,
  getTensionLabel,
  localizeEntityLabel,
  localizeFactionLabel,
  localizeGameMessage,
  t,
} from '../i18n/translations';
import { HudSnapshot } from './BattlefieldCanvas';

interface GameHudProps {
  lang: LanguageCode;
  hud: HudSnapshot;
  resources: Resources;
  sprites: SpriteAtlas;
  muted: boolean;
  touchTool: 'command' | 'pan';
  territoryBuildView: boolean;
  onSetTouchTool: (tool: 'command' | 'pan') => void;
  onZoomDelta: (delta: number) => void;
  onCenterCamera: () => void;
  onFitOwnTerritory: () => void;
  onToggleTerritoryBuildView: () => void;
  onSelectBuildMode: (kind: BuildingKind | null) => void;
  onSelectMissileKind: (kind: MissileKind | null) => void;
  onDemolishSelectedBuilding: () => void;
  onPlantFlagFromBearer: (unitId: string) => void;
  onBuildCastleFromBearer: (unitId: string) => void;
  onTransferToAlliedBase: (targetBuildingId: string) => void;
  onSetBatchSize: (size: 1 | 3 | 5) => void;
  onTrainUnit: (kind: UnitKind) => void;
  onCycleBarracks: () => void;
  onSelectAllArmy: () => void;
  onDeselectUnits: () => void;
  onOpenDiplomacy: () => void;
  onOpenMarket: () => void;
  onOpenVaultMarkets?: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

const BUILD_OPTIONS: BuildingKind[] = ['house', 'apartment', 'barracks', 'farm', 'quarry', 'wall', 'trench'];
const MISSILE_OPTIONS: MissileKind[] = ['missile_1', 'missile_2', 'missile_3'];
const UNIT_OPTIONS: UnitKind[] = [
  'rifle_scout',
  'rifle_square',
  'rifle_diamond',
  'rifle_elite',
  'flag_bearer',
  'bomber',
  'tank',
];

function formatCompactUsd(amount: number): string {
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `$${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (amount >= 1000) {
    const k = amount / 1000;
    return `$${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return `$${amount}`;
}

function renderBuildingIcon(kind: BuildingKind, sprites: SpriteAtlas, className = 'w-3.5 h-3.5 shrink-0') {
  switch (kind) {
    case 'house': {
      const thumb = sprites.house?.dataUrl;
      if (thumb) {
        return (
          <img
            src={thumb}
            alt="House"
            referrerPolicy="no-referrer"
            className={`${className} object-contain`}
          />
        );
      }
      return <Home className={className} />;
    }
    case 'apartment': {
      const thumb = sprites.apartment_mid?.dataUrl || sprites.apartment_tall?.dataUrl;
      if (thumb) {
        return (
          <img
            src={thumb}
            alt="Tower"
            referrerPolicy="no-referrer"
            className={`${className} object-contain`}
          />
        );
      }
      return <Building2 className={className} />;
    }
    case 'barracks': {
      const thumb = sprites.barracks?.dataUrl;
      if (thumb) {
        return (
          <img
            src={thumb}
            alt="Barracks"
            referrerPolicy="no-referrer"
            className={`${className} object-contain`}
          />
        );
      }
      return <Shield className={className} />;
    }
    case 'farm': {
      const thumb = sprites.farm?.dataUrl;
      if (thumb) {
        return (
          <img
            src={thumb}
            alt="Farm"
            referrerPolicy="no-referrer"
            className={`${className} object-contain`}
          />
        );
      }
      return <Sprout className={className} />;
    }
    case 'wall':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <polygon points="3,8 8,4 21,4 16,8" fill="#A47148" stroke="#24221C" strokeWidth="1.5" />
          <rect x="3" y="8" width="13" height="12" fill="#6E4427" stroke="#24221C" strokeWidth="1.5" />
          <polygon points="16,8 21,4 21,16 16,20" fill="#4B2E1A" stroke="#24221C" strokeWidth="1.5" />
        </svg>
      );
    case 'trench':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2" y="13" width="20" height="7" rx="1" fill="#4A3B28" stroke="#24221C" strokeWidth="1.4" />
          <ellipse cx="7" cy="11" rx="4.2" ry="2.6" fill="#C2A673" stroke="#24221C" strokeWidth="1.3" />
          <ellipse cx="13" cy="11" rx="4.2" ry="2.6" fill="#A88B59" stroke="#24221C" strokeWidth="1.3" />
          <ellipse cx="18" cy="11" rx="3.5" ry="2.5" fill="#C2A673" stroke="#24221C" strokeWidth="1.3" />
          <ellipse cx="10" cy="8" rx="4" ry="2.4" fill="#C2A673" stroke="#24221C" strokeWidth="1.3" />
          <ellipse cx="16" cy="8" rx="4" ry="2.4" fill="#A88B59" stroke="#24221C" strokeWidth="1.3" />
        </svg>
      );
    case 'planted_flag':
      return <Flag className={className} />;
    case 'quarry':
    default: {
      const thumb = sprites.quarry?.dataUrl;
      if (thumb) {
        return (
          <img
            src={thumb}
            alt="Workshop"
            referrerPolicy="no-referrer"
            className={`${className} object-contain`}
          />
        );
      }
      return <Hammer className={className} />;
    }
  }
}

interface DragPos {
  x: number;
  y: number;
}

function clampPanelPos(x: number, y: number, panelW: number, panelH: number): DragPos {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(6, window.innerWidth - panelW - 6);
  const maxY = Math.max(6, window.innerHeight - panelH - 6);
  return {
    x: Math.max(6, Math.min(maxX, Math.round(x))),
    y: Math.max(6, Math.min(maxY, Math.round(y))),
  };
}

function useDraggablePanel(defaultPos: DragPos) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<DragPos>(defaultPos);
  const [customMoved, setCustomMoved] = useState(false);

  useEffect(() => {
    if (!customMoved) {
      const rect = panelRef.current?.getBoundingClientRect();
      const pw = rect?.width ?? 160;
      const ph = rect?.height ?? 200;
      setPos(clampPanelPos(defaultPos.x, defaultPos.y, pw, ph));
    }
  }, [customMoved, defaultPos.x, defaultPos.y]);

  const handleDragStart = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button')) return;
    e.preventDefault();
    e.stopPropagation();

    const el = panelRef.current;
    const rect = el?.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const originX = rect ? rect.left : pos.x;
    const originY = rect ? rect.top : pos.y;
    const panelW = rect?.width ?? 186;
    const panelH = rect?.height ?? 260;

    const onMove = (ev: PointerEvent) => {
      const next = clampPanelPos(
        originX + (ev.clientX - startX),
        originY + (ev.clientY - startY),
        panelW,
        panelH
      );
      setCustomMoved(true);
      setPos(next);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [pos.x, pos.y]);

  useEffect(() => {
    const onResize = () => {
      const rect = panelRef.current?.getBoundingClientRect();
      const pw = rect?.width ?? 160;
      const ph = rect?.height ?? 200;
      setPos((prev) => clampPanelPos(prev.x, prev.y, pw, ph));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const resetPos = useCallback(() => {
    setCustomMoved(false);
    setPos(defaultPos);
  }, [defaultPos]);

  return { panelRef, pos, customMoved, handleDragStart, resetPos };
}

export const GameHud: React.FC<GameHudProps> = ({
  lang,
  hud,
  resources,
  sprites,
  muted,
  touchTool,
  territoryBuildView,
  onSetTouchTool,
  onZoomDelta,
  onCenterCamera,
  onFitOwnTerritory,
  onToggleTerritoryBuildView,
  onSelectBuildMode,
  onSelectMissileKind,
  onDemolishSelectedBuilding,
  onPlantFlagFromBearer,
  onBuildCastleFromBearer,
  onTransferToAlliedBase,
  onSetBatchSize,
  onTrainUnit,
  onCycleBarracks,
  onSelectAllArmy,
  onDeselectUnits,
  onOpenDiplomacy,
  onOpenMarket,
  onOpenVaultMarkets,
  onToggleMute,
  onTogglePause,
  onRestart,
}) => {
  const dict = t(lang);
  const [sideCollapsed, setSideCollapsed] = useState(false);
  const topBarRef = useRef<HTMLDivElement | null>(null);
  const [layoutMetrics, setLayoutMetrics] = useState<{ safeTopY: number; isNarrow: boolean }>(() => {
    const narrow = typeof window !== 'undefined' && window.innerWidth < 640;
    return { safeTopY: narrow ? 128 : 58, isNarrow: narrow };
  });

  useEffect(() => {
    const measure = () => {
      const el = topBarRef.current;
      const narrow = window.innerWidth < 640;
      const bottom = el ? Math.ceil(el.getBoundingClientRect().bottom) + 6 : narrow ? 128 : 58;
      setLayoutMetrics((prev) =>
        prev.safeTopY === bottom && prev.isNarrow === narrow ? prev : { safeTopY: bottom, isNarrow: narrow }
      );
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' && topBarRef.current ? new ResizeObserver(measure) : null;
    if (ro && topBarRef.current) ro.observe(topBarRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const defaultSidePos: DragPos = { x: layoutMetrics.isNarrow ? 6 : 8, y: layoutMetrics.safeTopY };
  const defaultContextPos: DragPos = {
    x: layoutMetrics.isNarrow ? 164 : 206,
    y: layoutMetrics.safeTopY,
  };

  const sideDrag = useDraggablePanel(defaultSidePos);
  const contextDrag = useDraggablePanel(defaultContextPos);

  const getBuildingShortLabel = (kind: BuildingKind): string => {
    switch (kind) {
      case 'house':
        return dict.house;
      case 'apartment':
        return dict.apartment;
      case 'barracks':
        return dict.barracks;
      case 'farm':
        return dict.farm;
      case 'wall':
        return dict.wall;
      case 'trench':
        return dict.trench;
      case 'planted_flag':
        return dict.plantedFlag;
      case 'castle':
        return dict.myCastle;
      case 'quarry':
      default:
        return dict.quarry;
    }
  };

  const getUnitShortLabel = (kind: UnitKind): string => {
    switch (kind) {
      case 'rifle_square':
        return dict.rifleSquare;
      case 'rifle_diamond':
        return dict.rifleDiamond;
      case 'rifle_scout':
        return dict.rifleScout;
      case 'rifle_elite':
        return dict.rifleElite;
      case 'bomber':
        return dict.bomber;
      case 'flag_bearer':
        return dict.flagBearer;
      case 'tank':
      default:
        return dict.tank;
    }
  };

  const tensionBadge = (() => {
    if (hud.tensionPhase === 'skirmish') {
      return {
        label: getTensionLabel('skirmish', lang),
        cls: 'bg-[#FEF3C7] text-[#92400E] border-[#D97706]',
        icon: <Swords className="w-3 h-3 shrink-0" />,
      };
    }
    if (hud.tensionPhase === 'intense') {
      return {
        label: getTensionLabel('intense', lang),
        cls: 'bg-[#FFEDD5] text-[#9A3412] border-[#EA580C]',
        icon: <Flame className="w-3 h-3 shrink-0" />,
      };
    }
    return {
      label: getTensionLabel('total_war', lang),
      cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#B91C1C]',
      icon: <Flame className="w-3 h-3 shrink-0" />,
    };
  })();

  const statusText = hud.selectedMissileKind
    ? dict.hudArmedMissilePrompt
        .replace('{label}', getMissileLabel(hud.selectedMissileKind, lang))
        .replace('{range}', String(MISSILE_BLUEPRINTS[hud.selectedMissileKind].rangeKm))
        .replace('{km}', dict.kmLabel)
    : hud.activeMissileKind
      ? dict.hudPlaceMissilePrompt.replace('{label}', getMissileLabel(hud.activeMissileKind, lang))
      : hud.activeBuildMode
        ? dict.hudBuildPlacePrompt.replace('{label}', getBuildingShortLabel(hud.activeBuildMode))
        : localizeGameMessage(hud.eventMessage, lang);

  const hasContextActions = Boolean(
    hud.activeBuildMode ||
      hud.activeMissileKind ||
      hud.selectedMissileId ||
      hud.selectedBuildingIsDemolishable ||
      hud.selectedFlagBearerId ||
      hud.selectedUnitCount > 0 ||
      statusText
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* TOP PERIMETER BAR */}
      <div ref={topBarRef} data-testid="top-perimeter-bar" className="flex flex-wrap items-center justify-between gap-1 sm:gap-1.5 w-full p-1 sm:p-2">
        {/* Resources + Game Dollars + Army */}
        <div
          className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 bg-[#F9F7F2]/95 border border-[#24221C] shadow-[2px_2px_0px_#24221C]"
          style={{ borderRadius: '6px' }}
        >
          <div className="flex items-center gap-1">
            <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0" aria-hidden="true">
              <path
                d="M12 2.5C12 2.5 5.5 10.2 5.5 14.5C5.5 18.1 8.4 21 12 21C15.6 21 18.5 18.1 18.5 14.5C18.5 10.2 12 2.5 12 2.5Z"
                fill="#2563EB"
                stroke="#24221C"
                strokeWidth="1.8"
              />
            </svg>
            <span className="text-[10px] text-[#57534E]">{dict.water}</span>
            <span className="text-[11px] sm:text-xs font-bold font-mono-num text-[#1D4ED8]">{hud.water}</span>
          </div>

          <div className="flex items-center gap-1">
            <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0" aria-hidden="true">
              <path
                d="M12 21V5M12 8L8 5M12 11L16 8M12 14L8 11M12 17L16 14"
                stroke="#B45309"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
            <span className="text-[10px] text-[#57534E]">{dict.wheat}</span>
            <span className="text-[11px] sm:text-xs font-bold font-mono-num text-[#B45309]">{hud.wheat}</span>
          </div>

          <div className="flex items-center gap-1">
            <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0" aria-hidden="true">
              <polygon points="12,3 5,15 19,15" fill="#15803D" stroke="#24221C" strokeWidth="1.6" />
              <rect x="10.5" y="15" width="3" height="6" fill="#552200" />
            </svg>
            <span className="text-[10px] text-[#57534E]">{dict.wood}</span>
            <span className="text-[11px] sm:text-xs font-bold font-mono-num text-[#15803D]">{hud.wood}</span>
          </div>

          <div className="flex items-center gap-1">
            <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0" aria-hidden="true">
              <polygon points="4,18 7,8 14,5 20,11 19,18" fill="#78716C" stroke="#24221C" strokeWidth="1.8" />
            </svg>
            <span className="text-[10px] text-[#57534E]">{dict.stone}</span>
            <span className="text-[11px] sm:text-xs font-bold font-mono-num text-[#44403C]">{hud.stone}</span>
          </div>

          <div
            data-testid="hud-game-dollars"
            title={dict.gameDollarsLabel}
            className="flex items-center gap-1 px-1.5 py-0.5 bg-[#FEF3C7] border border-[#24221C] font-mono-num font-extrabold text-[11px] sm:text-xs text-[#92400E]"
            style={{ borderRadius: '4px' }}
            dir="ltr"
          >
            <img src={COIN_ICON_SRC} alt="$" className="w-3.5 h-3.5 shrink-0" />
            <span>{formatGameDollars(hud.gameDollars, hud.mode)}</span>
          </div>

          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] border-s border-[#24221C]/20 ps-1.5">
            <Users className="w-3 h-3 text-[#1D4ED8] shrink-0" />
            <span
              data-testid="hud-population"
              className="font-mono-num font-bold text-[#24221C]"
              title={`${dict.hudPopArmyLabel}: ${hud.militaryPop} · ${dict.hudPopWorkersLabel}: ${hud.workerPop} · ${dict.hudPopEffLabel}: ${hud.workforceEffPct}%`}
            >
              {hud.popCount}/{hud.popCap}
            </span>
            <span
              data-testid="hud-workforce-breakdown"
              className="hidden sm:inline font-mono-num text-[9.5px] text-[#57534E]"
              dir="ltr"
            >
              ({hud.militaryPop}⚔+{hud.workerPop}⚒)
            </span>
            {hud.workforceEffPct < 100 && (
              <span
                data-testid="hud-workforce-eff"
                className="font-mono-num text-[9.5px] font-bold text-[#B45309]"
                title={dict.hudWorkerShortage}
              >
                ⚒{hud.workforceEffPct}%
              </span>
            )}
            <span
              className={`font-mono-num font-bold ${
                hud.rationPct >= 90 ? 'text-[#15803D]' : 'text-[#B91C1C]'
              }`}
            >
              {hud.rationPct}%
            </span>
            <span
              data-testid="hud-territory-area"
              className="font-mono-num font-bold text-[#14532D] bg-[#DCFCE7] border border-[#15803D]/40 px-1 py-0.5 text-[9.5px]"
              style={{ borderRadius: '4px' }}
              title={dict.territoryAreaLabel}
            >
              {hud.territoryAreaSqM.toLocaleString('en-US')}m²
            </span>
          </div>
        </div>

        {/* Center: Tension Phase + Castle HP & Enemy Count */}
        <div
          className="pointer-events-auto flex items-center gap-1.5 px-2 py-1 bg-[#F9F7F2]/95 border border-[#24221C] shadow-[2px_2px_0px_#24221C]"
          style={{ borderRadius: '6px' }}
        >
          <span
            data-testid="tension-phase-badge"
            className={`flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold border whitespace-nowrap ${tensionBadge.cls}`}
            style={{ borderRadius: '4px' }}
          >
            {tensionBadge.icon}
            <span>{tensionBadge.label}</span>
          </span>

          <div className="flex items-center gap-1">
            <Shield className="w-3 h-3 text-[#1D4ED8] shrink-0" />
            <div className="w-10 sm:w-14 h-2 bg-[#E6DFD1] border border-[#24221C] overflow-hidden">
              <div
                className="h-full bg-[#1D4ED8]"
                style={{ width: `${Math.max(0, (hud.playerCastleHp / hud.playerCastleMaxHp) * 100)}%` }}
              />
            </div>
            <span className="text-[10px] font-mono-num font-bold text-[#24221C]">
              {hud.playerCastleHp}
            </span>
          </div>

          <div className="flex items-center gap-1 text-[10px] font-bold text-[#B91C1C] whitespace-nowrap">
            <Swords className="w-3 h-3 shrink-0" />
            <span className="font-mono-num">
              {hud.enemyCastlesAlive}/{hud.enemyCount}
            </span>
          </div>

          <span
            data-testid="hud-biome-badge"
            className="hidden sm:flex items-center gap-1 text-[9.5px] font-bold text-[#14532D] bg-[#DCFCE7] px-1.5 py-0.5 border border-[#15803D]/50 whitespace-nowrap"
            style={{ borderRadius: '4px' }}
          >
            <Trees className="w-3 h-3 shrink-0" />
            <span>{getBiomeLabel(lang, hud.biome)}</span>
          </span>

          {hud.mode === 'tournament' && hud.tournamentEndsAtMs ? (() => {
            const diffMs = Math.max(0, hud.tournamentEndsAtMs - Date.now());
            const totalMins = Math.floor(diffMs / 60_000);
            const days = Math.floor(totalMins / (60 * 24));
            const hours = Math.floor((totalMins % (60 * 24)) / 60);
            const mins = totalMins % 60;
            const timeLabel = days > 0
              ? `${days}d ${hours}${dict.hourShort}`
              : `${hours}${dict.hourShort} ${mins}${dict.minShort}`;
            return (
              <span
                data-testid="hud-tournament-timer"
                title={hud.tournamentTitle || dict.tournamentsBtn}
                className="flex items-center gap-1 text-[9.5px] font-mono-num font-bold text-[#92400E] bg-[#FEF3C7] px-1.5 py-0.5 border border-[#D97706] whitespace-nowrap"
                style={{ borderRadius: '4px' }}
                dir="ltr"
              >
                <Clock className="w-3 h-3 shrink-0" />
                <span>{timeLabel}</span>
              </span>
            );
          })() : null}

          <div className="hidden lg:flex items-center gap-1 border-s border-[#24221C]/20 ps-1.5">
            {hud.enemyCastles.slice(0, 5).map((ec) => {
              const ecCrest = getCrestOption(ec.crestId);
              const ecName = localizeFactionLabel(
                ec.faction,
                lang,
                hud.factionNames?.[ec.faction] || ec.labelFa
              );
              return (
                <div key={ec.faction} className="flex items-center gap-0.5" title={`${ecName}: ${ec.hp}`}>
                  <img
                    src={ecCrest.src}
                    alt={ecName}
                    referrerPolicy="no-referrer"
                    className={`w-3.5 h-3.5 object-cover border border-[#24221C]/50 ${ec.hp <= 0 ? 'opacity-25 grayscale' : ''}`}
                    style={{ borderRadius: '2px' }}
                  />
                  <div className="w-4 h-1.5 bg-[#E6DFD1] border border-[#24221C]/70 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        backgroundColor: ec.color,
                        width: `${Math.max(0, (ec.hp / ec.maxHp) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
            {hud.enemyCastles.length > 5 && (
              <span className="text-[9.5px] font-mono-num text-[#57534E]">
                +{hud.enemyCastles.length - 5}
              </span>
            )}
          </div>
        </div>

        {/* Top Right: Commander Badge + All-Lands View + Utility Icons */}
        <div className="pointer-events-auto flex items-center gap-1">
          <div
            data-testid="demo-player-badge"
            className="hidden sm:flex items-center gap-1 px-2 py-1 bg-[#F9F7F2]/95 border border-[#24221C] shadow-[2px_2px_0px_#24221C] text-[10.5px] font-bold text-[#24221C] whitespace-nowrap"
            style={{ borderRadius: '6px' }}
          >
            <img
              src={getCrestOption(hud.playerCrestId).src}
              alt={hud.demoPlayerName}
              referrerPolicy="no-referrer"
              className="w-3.5 h-3.5 object-cover border border-[#24221C]/60"
              style={{ borderRadius: '3px' }}
            />
            <span>{hud.demoPlayerName || 'Commander'}</span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            data-testid="hud-fit-territory-btn"
            aria-label={dict.hudAllLandsTitle}
            title={dict.hudAllLandsTitle}
            onClick={(e) => {
              e.currentTarget.blur();
              onFitOwnTerritory();
            }}
            className="h-7 px-2 flex items-center justify-center gap-1 bg-[#DCFCE7] hover:bg-[#BBF7D0] border border-[#24221C] shadow-[2px_2px_0px_#24221C] text-[#14532D] text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ borderRadius: '6px' }}
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{dict.hudAllLandsBtn}</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Center Camera"
            title={dict.myCastle}
            onClick={(e) => {
              e.currentTarget.blur();
              onCenterCamera();
            }}
            className="w-7 h-7 flex items-center justify-center bg-[#F9F7F2]/95 hover:bg-white border border-[#24221C] shadow-[2px_2px_0px_#24221C] text-[#24221C] cursor-pointer"
            style={{ borderRadius: '6px' }}
          >
            <Compass className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-7 h-7 flex items-center justify-center bg-[#F9F7F2]/95 hover:bg-white border border-[#24221C] shadow-[2px_2px_0px_#24221C] text-[#24221C] cursor-pointer"
            style={{ borderRadius: '6px' }}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause Game [P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="w-7 h-7 flex items-center justify-center bg-[#F9F7F2]/95 hover:bg-white border border-[#24221C] shadow-[2px_2px_0px_#24221C] text-[#24221C] cursor-pointer"
            style={{ borderRadius: '6px' }}
          >
            <Pause className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart Match [R]"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="w-7 h-7 flex items-center justify-center bg-[#F9F7F2]/95 hover:bg-white border border-[#24221C] shadow-[2px_2px_0px_#24221C] text-[#24221C] cursor-pointer"
            style={{ borderRadius: '6px' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* DRAGGABLE COMPACT SIDE COMMAND PANEL (NEVER AT THE BOTTOM) */}
      <div
        ref={sideDrag.panelRef}
        data-testid="draggable-side-hud"
        dir={lang === 'fa' ? 'rtl' : 'ltr'}
        style={{
          left: `${sideDrag.pos.x}px`,
          top: `${sideDrag.pos.y}px`,
          borderRadius: '7px',
        }}
        className="fixed z-20 pointer-events-auto w-[152px] sm:w-[192px] bg-[#F9F7F2]/95 border-2 border-[#24221C] shadow-[3px_3px_0px_#24221C] flex flex-col overflow-hidden"
      >
        {/* Drag Handle Header */}
        <div
          data-testid="side-hud-drag-handle"
          onPointerDown={sideDrag.handleDragStart}
          title={dict.hudDragToMove}
          className="flex items-center justify-between gap-1 px-1.5 py-1 bg-[#EDE7DA] border-b border-[#24221C]/30 cursor-grab active:cursor-grabbing touch-none select-none"
        >
          <div className="flex items-center gap-1 min-w-0">
            <GripVertical className="w-3.5 h-3.5 text-[#57534E] shrink-0" />
            <span className="text-[10px] font-extrabold text-[#24221C] truncate">
              {dict.hudCommandHeader}
            </span>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            {sideDrag.customMoved && (
              <button
                type="button"
                tabIndex={-1}
                onClick={sideDrag.resetPos}
                title={dict.hudDockToSide}
                className="p-0.5 text-[#57534E] hover:text-[#24221C] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              data-testid="side-hud-collapse-btn"
              onClick={() => setSideCollapsed((v) => !v)}
              title={sideCollapsed ? dict.hudExpand : dict.hudCollapse}
              className="p-0.5 bg-white hover:bg-[#E6DFD1] border border-[#24221C]/40 text-[#24221C] cursor-pointer"
              style={{ borderRadius: '4px' }}
            >
              {sideCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            </button>
          </div>
        </div>

        {!sideCollapsed && (
          <div className="flex flex-col gap-1 p-1 sm:p-1.5 max-h-[calc(100vh-146px)] sm:max-h-[calc(100vh-80px)] overflow-y-auto">
            {/* Mobile Touch Tool & Zoom Mini Strip */}
            <div className="flex md:hidden items-center gap-1">
              <button
                type="button"
                onClick={() => onSetTouchTool(touchTool === 'command' ? 'pan' : 'command')}
                data-testid="mobile-touch-tool-btn"
                className={`flex-1 px-1.5 py-1 text-[9.5px] font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                  touchTool === 'command'
                    ? 'bg-[#1D4ED8] text-white border-[#24221C]'
                    : 'bg-[#FEF3C7] text-[#24221C] border-[#24221C]'
                }`}
                style={{ borderRadius: '4px' }}
              >
                {touchTool === 'command' ? <Crosshair className="w-3 h-3" /> : <Hand className="w-3 h-3" />}
                <span>{touchTool === 'command' ? dict.toolCommand : dict.toolPan}</span>
              </button>
              <button
                type="button"
                aria-label="Zoom In"
                onClick={() => onZoomDelta(0.14)}
                className="p-1 bg-white border border-[#24221C]/60 flex items-center justify-center cursor-pointer"
                style={{ borderRadius: '4px' }}
              >
                <ZoomIn className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label="Zoom Out"
                onClick={() => onZoomDelta(-0.14)}
                className="p-1 bg-white border border-[#24221C]/60 flex items-center justify-center cursor-pointer"
                style={{ borderRadius: '4px' }}
              >
                <ZoomOut className="w-3 h-3" />
              </button>
            </div>

            {/* Section 1: Build + Auto All-Lands Mode */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9.5px] font-extrabold text-[#3E3A30] flex items-center gap-1">
                  <Hammer className="w-3 h-3 text-[#1D4ED8]" />
                  <span>{dict.tabBuild}</span>
                </span>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="toggle-build-territory-view-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleTerritoryBuildView();
                  }}
                  title={dict.hudToggleLandsViewTitle}
                  className={`px-1.5 py-0.5 text-[8.5px] font-bold border flex items-center gap-0.5 cursor-pointer transition-colors ${
                    territoryBuildView
                      ? 'bg-[#15803D] text-white border-[#24221C]'
                      : 'bg-white text-[#3E3A30] border-[#24221C]/40'
                  }`}
                  style={{ borderRadius: '4px' }}
                >
                  <Eye className="w-2.5 h-2.5 shrink-0" />
                  <span>{dict.hudAllLandsBtn}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1">
                {BUILD_OPTIONS.map((kind) => {
                  const bp = BUILDING_BLUEPRINTS[kind];
                  const usdCost = getBuildingDollarCost(kind, hud.mode);
                  const active = hud.activeBuildMode === kind;
                  const affordable = canAffordBuilding(resources, kind, hud.gameDollars, hud.mode);
                  return (
                    <button
                      key={kind}
                      type="button"
                      tabIndex={-1}
                      data-testid={`hud-build-${kind}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectBuildMode(active ? null : kind);
                      }}
                      className={`px-1 py-0.5 border transition-colors cursor-pointer flex items-center gap-1 min-w-0 ${
                        active
                          ? 'bg-[#1D4ED8] text-white border-[#24221C]'
                          : affordable
                            ? 'bg-white hover:bg-[#EDE7DA] text-[#24221C] border-[#24221C]'
                            : 'bg-[#E6DFD1] text-[#78716C] border-[#24221C]/40'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      {renderBuildingIcon(kind, sprites, 'w-3.5 h-3.5 shrink-0')}
                      <div className="flex flex-col text-start leading-tight min-w-0">
                        <span className="text-[9px] font-bold truncate">{getBuildingShortLabel(kind)}</span>
                        <span className="text-[7.5px] font-mono-num truncate" dir="ltr">
                          {usdCost === 0
                            ? `${bp.woodCost}/${bp.stoneCost}`
                            : bp.woodCost === 0 && bp.stoneCost === 0
                              ? formatCompactUsd(usdCost)
                              : `${formatCompactUsd(usdCost)}·${bp.woodCost}/${bp.stoneCost}`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-px bg-[#24221C]/15" />

            {/* Section 2: Barracks & Army Training */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-0.5">
                  {([1, 3, 5] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSetBatchSize(sz);
                      }}
                      className={`px-1 py-0.5 text-[8.5px] font-mono-num font-bold border cursor-pointer ${
                        hud.deployBatchSize === sz
                          ? 'bg-[#24221C] text-white border-[#24221C]'
                          : 'bg-white text-[#24221C] border-[#24221C]/35'
                      }`}
                      style={{ borderRadius: '3px' }}
                    >
                      x{sz}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-cycle-barracks-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleBarracks();
                  }}
                  title={dict.barracks}
                  className="px-1 py-0.5 text-[8px] font-mono-num font-bold text-[#1D4ED8] bg-[#EDE7DA] hover:bg-[#DBEAFE] border border-[#24221C]/50 cursor-pointer whitespace-nowrap"
                  style={{ borderRadius: '3px' }}
                >
                  {hud.selectedBarracksIndex
                    ? `#${hud.selectedBarracksIndex}/${Math.max(1, hud.totalOwnBarracks)}·Q${hud.selectedBarracksQueueCount}`
                    : `Q:${hud.queueCount}`}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1">
                {UNIT_OPTIONS.map((kind) => {
                  const unitUsd = getUnitDollarCost(kind, hud.mode);
                  const hasFreePop = hud.popCap - hud.popCount >= 1;
                  const affordable = hasFreePop && canAffordUnitFull(resources, hud.gameDollars, kind, hud.mode);
                  const thumb = sprites[kind]?.dataUrl;
                  return (
                    <button
                      key={kind}
                      type="button"
                      tabIndex={-1}
                      data-testid={`hud-train-${kind}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onTrainUnit(kind);
                      }}
                      className={`px-1 py-0.5 border flex items-center gap-1 cursor-pointer transition-colors min-w-0 ${
                        affordable
                          ? 'bg-white hover:bg-[#EDE7DA] text-[#24221C] border-[#24221C]'
                          : 'bg-[#E6DFD1] text-[#78716C] border-[#24221C]/40'
                      }`}
                      style={{ borderRadius: '4px' }}
                    >
                      {thumb && (
                        <img
                          src={thumb}
                          alt={getUnitShortLabel(kind)}
                          referrerPolicy="no-referrer"
                          className="w-3.5 h-3.5 object-contain shrink-0"
                        />
                      )}
                      <div className="flex flex-col text-start leading-tight min-w-0">
                        <span className="text-[9px] font-bold truncate">{getUnitShortLabel(kind)}</span>
                        <span className="text-[7.5px] font-mono-num font-bold text-[#92400E] truncate" dir="ltr">
                          {formatCompactUsd(unitUsd)}
                        </span>
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-select-all-army-btn"
                  title={dict.selectAllArmy}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectAllArmy();
                  }}
                  className="px-1 py-0.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border border-[#24221C] text-[9px] font-bold cursor-pointer flex items-center justify-center gap-1 min-w-0"
                  style={{ borderRadius: '4px' }}
                >
                  <Users className="w-3 h-3 shrink-0" />
                  <span className="truncate">{dict.selectAllArmy.replace(/\s*\[Ctrl\+A\]/i, '')}</span>
                </button>
              </div>
            </div>

            <div className="h-px bg-[#24221C]/15" />

            {/* Section 3: Ballistic Missiles */}
            <div className="grid grid-cols-3 gap-1">
              {MISSILE_OPTIONS.map((mKind, idx) => {
                const mbp = MISSILE_BLUEPRINTS[mKind];
                const active = hud.activeMissileKind === mKind;
                const affordable = hud.gameDollars >= mbp.costDollars;
                const thumb = sprites[mKind]?.dataUrl;
                const mLabel = idx === 0 ? dict.missile1 : idx === 1 ? dict.missile2 : dict.missile3;
                return (
                  <button
                    key={mKind}
                    type="button"
                    tabIndex={-1}
                    data-testid={`hud-missile-${mKind}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectMissileKind(active ? null : mKind);
                    }}
                    title={`${mLabel} · ${formatCompactUsd(mbp.costDollars)} · ${mbp.rangeKm} km`}
                    className={`py-0.5 px-0.5 border flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#B91C1C] text-white border-[#24221C]'
                        : affordable
                          ? 'bg-white hover:bg-[#FEE2E2] text-[#24221C] border-[#24221C]'
                          : 'bg-[#E6DFD1] text-[#78716C] border-[#24221C]/40'
                    }`}
                    style={{ borderRadius: '4px' }}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={mLabel}
                        referrerPolicy="no-referrer"
                        className="w-3.5 h-3.5 object-contain shrink-0"
                      />
                    ) : (
                      <Rocket className="w-3 h-3 shrink-0" />
                    )}
                    <span className="text-[8px] font-mono-num font-bold" dir="ltr">
                      {formatCompactUsd(mbp.costDollars)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Section 4: Diplomacy, Resource Market & Competitive Vault / System / P2P Markets */}
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-diplomacy-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenDiplomacy();
                }}
                className="px-1 py-1 bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] border border-[#24221C] text-[9px] font-bold cursor-pointer flex items-center justify-center gap-1 min-w-0"
                style={{ borderRadius: '4px' }}
              >
                <Handshake className="w-3 h-3 shrink-0" />
                <span className="truncate">{dict.diplomacyBtn}</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-market-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenMarket();
                }}
                className="px-1 py-1 bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#14532D] border border-[#24221C] text-[9px] font-bold cursor-pointer flex items-center justify-center gap-1 min-w-0"
                style={{ borderRadius: '4px' }}
              >
                <Store className="w-3 h-3 shrink-0" />
                <span className="truncate">{dict.marketBtn}</span>
              </button>
            </div>

            {onOpenVaultMarkets && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-vault-market-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenVaultMarkets();
                }}
                className="w-full px-1.5 py-1 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border border-[#24221C] text-[9px] font-bold cursor-pointer flex items-center justify-center gap-1 min-w-0"
                style={{ borderRadius: '4px' }}
              >
                <Package className="w-3 h-3 shrink-0" />
                <span className="truncate">{dict.vaultAndMarketsHudBtn}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* DRAGGABLE FLOATING CONTEXT / ACTION BAR (TOP-SIDE, NEVER AT THE BOTTOM) */}
      {hasContextActions && (
        <div
          ref={contextDrag.panelRef}
          data-testid="draggable-context-hud"
          dir={lang === 'fa' ? 'rtl' : 'ltr'}
          style={{
            left: `${contextDrag.pos.x}px`,
            top: `${contextDrag.pos.y}px`,
            borderRadius: '6px',
          }}
          className="fixed z-20 pointer-events-auto flex flex-wrap items-center gap-1 max-w-[calc(100vw-170px)] sm:max-w-[520px] px-1.5 py-0.5 sm:py-1 bg-[#F9F7F2]/92 border border-[#24221C] shadow-[2px_2px_0px_#24221C] text-[9.5px] sm:text-[10px] font-medium text-[#24221C]"
        >
          <span
            onPointerDown={contextDrag.handleDragStart}
            title={dict.hudDragToMove}
            className="flex items-center cursor-grab active:cursor-grabbing touch-none select-none text-[#57534E] px-0.5"
          >
            <GripHorizontal className="w-3.5 h-3.5" />
          </span>

          {statusText && (
            <span className="truncate max-w-[230px] sm:max-w-[320px] font-semibold">
              {statusText}
            </span>
          )}

          {hud.activeBuildMode && (
            <button
              type="button"
              onClick={() => onSelectBuildMode(null)}
              className="px-1.5 py-0.5 bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] border border-[#B91C1C] font-bold flex items-center gap-0.5 cursor-pointer shrink-0"
              style={{ borderRadius: '4px' }}
            >
              <X className="w-3 h-3" />
              <span>{dict.cancelBuild}</span>
            </button>
          )}

          {(hud.activeMissileKind || hud.selectedMissileId) && (
            <button
              type="button"
              data-testid="hud-cancel-missile-btn"
              onClick={() => onSelectMissileKind(null)}
              className="px-1.5 py-0.5 bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] border border-[#B91C1C] font-bold flex items-center gap-0.5 cursor-pointer shrink-0"
              style={{ borderRadius: '4px' }}
            >
              <X className="w-3 h-3" />
              <span>{dict.cancelBuild}</span>
            </button>
          )}

          {hud.selectedBuildingIsDemolishable && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-demolish-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onDemolishSelectedBuilding();
              }}
              className="px-1.5 py-0.5 bg-[#B91C1C] hover:bg-[#991B1B] text-white border border-[#24221C] font-bold flex items-center gap-1 cursor-pointer shrink-0"
              style={{ borderRadius: '4px' }}
            >
              <Trash2 className="w-3 h-3" />
              <span>
                {dict.demolishBtn}
                {hud.selectedBuildingName
                  ? ` (${localizeEntityLabel(hud.selectedBuildingName, lang)})`
                  : ''}
              </span>
            </button>
          )}

          {hud.selectedFlagBearerId && (() => {
            const canBuildCastle =
              hud.gameDollars >= FLAG_CASTLE_DOLLAR_COST &&
              resources.wood >= FLAG_CASTLE_WOOD_COST &&
              resources.stone >= FLAG_CASTLE_STONE_COST;
            const flagBearerId = hud.selectedFlagBearerId;
            return (
              <div
                data-testid="flag-bearer-actions"
                className="flex flex-wrap items-center gap-1 bg-[#FEF3C7] px-1.5 py-0.5 border border-[#24221C]"
                style={{ borderRadius: '4px' }}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-plant-flag-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPlantFlagFromBearer(flagBearerId);
                  }}
                  className="px-1.5 py-0.5 bg-[#15803D] hover:bg-[#166534] text-white border border-[#24221C] font-bold flex items-center gap-1 cursor-pointer"
                  style={{ borderRadius: '3px' }}
                >
                  <Flag className="w-3 h-3 shrink-0" />
                  <span>{dict.plantFlagBtn}</span>
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-flag-build-castle-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onBuildCastleFromBearer(flagBearerId);
                  }}
                  className={`px-1.5 py-0.5 border border-[#24221C] font-bold flex items-center gap-1 cursor-pointer ${
                    canBuildCastle
                      ? 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white'
                      : 'bg-[#E6DFD1] text-[#78716C]'
                  }`}
                  style={{ borderRadius: '3px' }}
                >
                  <Castle className="w-3 h-3 shrink-0" />
                  <span>{dict.buildCastleFromFlagBtn}</span>
                  <span className="text-[8.5px] font-mono-num opacity-90" dir="ltr">
                    {formatCompactUsd(FLAG_CASTLE_DOLLAR_COST)}
                  </span>
                </button>
              </div>
            );
          })()}

          {hud.selectedUnitCount > 0 && hud.alliedBarracks.length > 0 && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-transfer-ally-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onTransferToAlliedBase(hud.alliedBarracks[0].id);
              }}
              className="flex items-center gap-1 bg-[#15803D] hover:bg-[#166534] text-white px-1.5 py-0.5 border border-[#24221C] font-bold whitespace-nowrap cursor-pointer"
              style={{ borderRadius: '4px' }}
              title={`${localizeEntityLabel(hud.alliedBarracks[0].name, lang)} (${localizeFactionLabel(hud.alliedBarracks[0].faction, lang, hud.alliedBarracks[0].ownerLabel)})`}
            >
              <ArrowRightLeft className="w-3 h-3 shrink-0" />
              <span>{localizeEntityLabel(hud.alliedBarracks[0].name, lang)}</span>
            </button>
          )}

          {hud.selectedUnitCount > 0 && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-deselect-units-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onDeselectUnits();
              }}
              className="flex items-center gap-1 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-1.5 py-0.5 border border-[#24221C] font-mono-num font-bold whitespace-nowrap cursor-pointer"
              style={{ borderRadius: '4px' }}
              title={dict.cancelBuild}
            >
              <span>
                {hud.selectedUnitCount} {dict.army}
              </span>
              <X className="w-3 h-3 shrink-0" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
