import {
  deserializeDemoMatchState,
  serializeDemoMatchState,
} from '../game/rtsEngine';
import type { Faction, RtsMatchState } from '../game/types';

export const DEMO_SAVE_STORAGE_KEY = 'randor_demo_match_save_v1';

export interface DemoSaveMetadata {
  savedAtIso: string;
  playerName: string;
  playerFlagId: string;
  enemyCount: number;
  elapsedSeconds: number;
  playerDollars: number;
}

export interface SavedDemoBundle {
  matchState: RtsMatchState;
  meta: DemoSaveMetadata;
}

export function extractDemoSaveMetadata(state: RtsMatchState, savedAtIso = new Date().toISOString()): DemoSaveMetadata {
  const playerFaction: Faction = 'player';
  return {
    savedAtIso,
    playerName: state.demoPlayerName || state.factionNames?.player || 'Commander',
    playerFlagId: state.playerCrestId || state.factionCrests?.player || 'lion_blue',
    enemyCount: Array.isArray(state.activeEnemyFactions) ? state.activeEnemyFactions.length : 1,
    elapsedSeconds: Math.max(0, Math.round(state.stats?.elapsedSeconds || 0)),
    playerDollars: Math.max(0, Math.round(state.factionDollars?.[playerFaction] || 0)),
  };
}

export function saveDemoMatchLocally(state: RtsMatchState): DemoSaveMetadata | null {
  if (state.mode !== 'demo' || state.outcome !== 'none') return null;
  const serialized = serializeDemoMatchState(state);
  const meta = extractDemoSaveMetadata(serialized);
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      window.localStorage.setItem(
        DEMO_SAVE_STORAGE_KEY,
        JSON.stringify({ matchState: serialized, meta })
      );
    } catch {
      return null;
    }
  }
  return meta;
}

export function loadDemoMatchLocally(): SavedDemoBundle | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(DEMO_SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { matchState?: unknown; meta?: Partial<DemoSaveMetadata> };
    const restored = deserializeDemoMatchState(parsed?.matchState);
    if (!restored) return null;
    const fallbackMeta = extractDemoSaveMetadata(
      restored,
      typeof parsed?.meta?.savedAtIso === 'string' ? parsed.meta.savedAtIso : new Date().toISOString()
    );
    return {
      matchState: restored,
      meta: {
        ...fallbackMeta,
        ...(parsed.meta ?? {}),
        elapsedSeconds: restored.stats?.elapsedSeconds
          ? Math.round(restored.stats.elapsedSeconds)
          : fallbackMeta.elapsedSeconds,
      },
    };
  } catch {
    return null;
  }
}

export function clearDemoMatchLocally(): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(DEMO_SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
