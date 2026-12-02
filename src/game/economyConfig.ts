import { BuildingKind, MissileKind, ResourceNodeKind, Resources, UnitKind } from './types';

/**
 * Centralized Economy & Map-Control Balance Configuration.
 * All unit/building/upkeep/harvest/market/map-control constants live here
 * so difficulty and progression pacing can be tuned from a single file.
 *
 * Hard invariants preserved:
 * - Missile prices remain strictly $1,000,000 / $5,000,000 / $10,000,000.
 * - Farms and Quarries remain free ($0) and cheap in materials.
 * - Zero hard caps on unit counts or AI development.
 */

export const ECONOMY_ASSETS = {
  coinIconSrc: '/assets/aistudio/bronze-coin-dollar-icon_ec1c6843.svg',
} as const;

export const STARTING_RESOURCES: Readonly<Resources> = {
  water: 280,
  wheat: 280,
  wood: 320,
  stone: 280,
};

export const WORKFORCE_CONFIG = {
  workersPerFarm: 3,
  workersPerQuarry: 4,
  minWorkforceEfficiency: 0.25,
} as const;

export const UNIT_DOLLAR_COSTS: Readonly<Record<UnitKind, number>> = {
  rifle_scout: 2_500,
  rifle_square: 5_000,
  rifle_diamond: 9_000,
  rifle_elite: 14_000,
  flag_bearer: 18_000,
  bomber: 28_000,
  tank: 110_000,
};

export const UNIT_MATERIAL_COSTS: Readonly<
  Record<
    UnitKind,
    {
      waterCost: number;
      wheatCost: number;
      woodCost: number;
      stoneCost: number;
      trainTime: number;
    }
  >
> = {
  rifle_scout: { waterCost: 22, wheatCost: 22, woodCost: 12, stoneCost: 4, trainTime: 2.1 },
  rifle_square: { waterCost: 28, wheatCost: 30, woodCost: 16, stoneCost: 6, trainTime: 2.6 },
  rifle_diamond: { waterCost: 34, wheatCost: 38, woodCost: 24, stoneCost: 14, trainTime: 3.2 },
  rifle_elite: { waterCost: 45, wheatCost: 48, woodCost: 30, stoneCost: 28, trainTime: 3.9 },
  flag_bearer: { waterCost: 30, wheatCost: 32, woodCost: 42, stoneCost: 24, trainTime: 3.4 },
  bomber: { waterCost: 34, wheatCost: 36, woodCost: 36, stoneCost: 42, trainTime: 4.1 },
  tank: { waterCost: 40, wheatCost: 40, woodCost: 70, stoneCost: 85, trainTime: 6.0 },
};

export const BUILDING_DOLLAR_COSTS: Readonly<Record<BuildingKind, number>> = {
  castle: 0,
  house: 7_500,
  apartment: 18_000,
  barracks: 1_000_000,
  // Farm & Quarry strictly remain free in dollars ($0) and cheap in wood/stone
  farm: 0,
  quarry: 0,
  wall: 1_500,
  trench: 2_500,
  planted_flag: 0,
};

export const BUILDING_MATERIAL_COSTS: Readonly<
  Record<BuildingKind, { woodCost: number; stoneCost: number }>
> = {
  castle: { woodCost: 0, stoneCost: 0 },
  house: { woodCost: 0, stoneCost: 0 },
  apartment: { woodCost: 0, stoneCost: 0 },
  barracks: { woodCost: 0, stoneCost: 0 },
  // Kept cheap so both player and AI can bootstrap basic resource production
  farm: { woodCost: 15, stoneCost: 5 },
  quarry: { woodCost: 15, stoneCost: 10 },
  wall: { woodCost: 0, stoneCost: 0 },
  trench: { woodCost: 0, stoneCost: 0 },
  planted_flag: { woodCost: 0, stoneCost: 0 },
};

export const BUILDING_PRODUCTION_RATES: Readonly<
  Record<
    BuildingKind,
    {
      popBonus: number;
      waterPerSec: number;
      wheatPerSec: number;
      woodPerSec: number;
      stonePerSec: number;
    }
  >
> = {
  castle: { popBonus: 8, waterPerSec: 1.1, wheatPerSec: 1.1, woodPerSec: 1.5, stonePerSec: 1.2 },
  house: { popBonus: 6, waterPerSec: 0, wheatPerSec: 0, woodPerSec: 0.25, stonePerSec: 0.1 },
  apartment: { popBonus: 14, waterPerSec: 0.35, wheatPerSec: 0.35, woodPerSec: 0.55, stonePerSec: 0.4 },
  barracks: { popBonus: 2, waterPerSec: 0, wheatPerSec: 0, woodPerSec: 0, stonePerSec: 0 },
  farm: { popBonus: 0, waterPerSec: 4.2, wheatPerSec: 4.2, woodPerSec: 0, stonePerSec: 0 },
  quarry: { popBonus: 0, waterPerSec: 0, wheatPerSec: 0, woodPerSec: 4.0, stonePerSec: 3.6 },
  wall: { popBonus: 0, waterPerSec: 0, wheatPerSec: 0, woodPerSec: 0, stonePerSec: 0 },
  trench: { popBonus: 0, waterPerSec: 0, wheatPerSec: 0, woodPerSec: 0, stonePerSec: 0 },
  planted_flag: { popBonus: 0, waterPerSec: 0, wheatPerSec: 0, woodPerSec: 0, stonePerSec: 0 },
};

export const FLAG_CASTLE_COSTS = {
  dollarCost: 35_000,
  woodCost: 140,
  stoneCost: 140,
} as const;

/** Missile prices strictly preserved at 1M, 5M, and 10M game dollars. */
export const MISSILE_DOLLAR_COSTS: Readonly<Record<MissileKind, number>> = {
  missile_1: 1_000_000,
  missile_2: 5_000_000,
  missile_3: 10_000_000,
};

export const UPKEEP_CONFIG = {
  infantryWaterPerSec: 0.22,
  infantryWheatPerSec: 0.22,
  infantryWoodPerSec: 0.025,
  infantryStonePerSec: 0,
  heavyWaterPerSec: 0.5,
  heavyWheatPerSec: 0.5,
  heavyWoodPerSec: 0.12,
  heavyStonePerSec: 0.09,
  rationBufferMin: 24,
  rationBufferPerUnit: 8,
} as const;

export const HARVEST_AND_CONTROL_CONFIG = {
  farmQuarrySynergyMultiplier: 1.75,
  unitNodeHarvestPerSec: 0.95,
  unitTreeHarvestPerSec: 0.36,
  /** Income per active natural resource node controlled inside a faction's organic territory. */
  controlledNodeIncomePerSec: 2.2,
  /** Troop training speed formula driven by map control (no hard cap). */
  baseProductionSpeedMultiplier: 0.85,
  productionBonusPerControlledNode: 0.25,
  productionBonusPerExtraHub: 0.15,
} as const;

export const SYSTEM_MARKET_BASE_PRICES: Readonly<
  Record<ResourceNodeKind, { buyBase: number; sellBase: number }>
> = {
  water: { buyBase: 8, sellBase: 5 },
  wheat: { buyBase: 9, sellBase: 6 },
  wood: { buyBase: 11, sellBase: 7 },
  stone: { buyBase: 14, sellBase: 9 },
};

export const DIPLOMACY_COST_CONFIG = {
  aiPeaceDollarsMin: 4_500,
  aiPeaceDollarsSpan: 3_500,
  aiAllianceDollarsMin: 55_000,
  aiAllianceDollarsSpan: 40_000,
  playerFallbackPeaceDollarsPerMin: 4_500,
  playerFallbackAllianceDollars: 55_000,
} as const;

export const AI_STRATEGY_CONFIG = {
  /** Required army size (random between 15 and 50 troops) before launching an offensive wave */
  minAttackArmyMin: 15,
  minAttackArmyMax: 50,
  garrisonKeepMin: 4,
  garrisonKeepSpan: 5,
  maxReconScoutsOut: 2,
  targetFarmsMin: 5,
  targetFarmsSpan: 4,
  targetQuarriesMin: 5,
  targetQuarriesSpan: 4,
  targetHousesMin: 6,
  targetHousesSpan: 5,
  targetApartmentsMin: 4,
  targetApartmentsSpan: 4,
  targetBarracksMin: 2,
  targetBarracksSpan: 4,
} as const;

