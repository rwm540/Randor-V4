import {
  BUILDING_DOLLAR_COSTS,
  BUILDING_MATERIAL_COSTS,
  BUILDING_PRODUCTION_RATES,
  ECONOMY_ASSETS,
  FLAG_CASTLE_COSTS,
  MISSILE_DOLLAR_COSTS,
  SYSTEM_MARKET_BASE_PRICES,
  UNIT_DOLLAR_COSTS,
  UNIT_MATERIAL_COSTS,
  UPKEEP_CONFIG,
  WORKFORCE_CONFIG,
} from './economyConfig';
import {
  BuildingKind,
  GameMode,
  MissileKind,
  ResourceNodeKind,
  Resources,
  UnitKind,
} from './types';

export const COIN_ICON_SRC = ECONOMY_ASSETS.coinIconSrc;
export const WORKERS_PER_FARM = WORKFORCE_CONFIG.workersPerFarm;
export const WORKERS_PER_QUARRY = WORKFORCE_CONFIG.workersPerQuarry;

/**
 * Centralized in-game dollar pricing sourced from economyConfig.ts.
 */
export const DEMO_UNIT_DOLLAR_COSTS: Record<UnitKind, number> = {
  ...UNIT_DOLLAR_COSTS,
};

export function getUnitDollarCost(kind: UnitKind, _mode: GameMode = 'demo'): number {
  return DEMO_UNIT_DOLLAR_COSTS[kind];
}

export const FLAG_CASTLE_DOLLAR_COST = FLAG_CASTLE_COSTS.dollarCost;
export const FLAG_CASTLE_WOOD_COST = FLAG_CASTLE_COSTS.woodCost;
export const FLAG_CASTLE_STONE_COST = FLAG_CASTLE_COSTS.stoneCost;

export const DEMO_BUILDING_DOLLAR_COSTS: Record<BuildingKind, number> = {
  ...BUILDING_DOLLAR_COSTS,
};

export function getBuildingDollarCost(kind: BuildingKind, _mode: GameMode = 'demo'): number {
  return DEMO_BUILDING_DOLLAR_COSTS[kind];
}

export interface MissileBlueprint {
  kind: MissileKind;
  labelFa: string;
  labelEn: string;
  costDollars: number;
  rangeKm: number;
  speed: number;
  blastRadius: number;
  unitDamage: number;
  buildingDamage: number;
}

export const MISSILE_BLUEPRINTS: Record<MissileKind, MissileBlueprint> = {
  missile_1: {
    kind: 'missile_1',
    labelFa: 'موشک تاکتیکی ۱',
    labelEn: 'Tactical Missile I',
    costDollars: MISSILE_DOLLAR_COSTS.missile_1,
    rangeKm: 2000,
    speed: 840,
    blastRadius: 280,
    unitDamage: 1600,
    buildingDamage: 1800,
  },
  missile_2: {
    kind: 'missile_2',
    labelFa: 'موشک بالستیک ۲',
    labelEn: 'Ballistic Missile II',
    costDollars: MISSILE_DOLLAR_COSTS.missile_2,
    rangeKm: 5000,
    speed: 960,
    blastRadius: 480,
    unitDamage: 4200,
    buildingDamage: 5000,
  },
  missile_3: {
    kind: 'missile_3',
    labelFa: 'موشک قاره‌پیمای ۳',
    labelEn: 'Strategic ICBM III',
    costDollars: MISSILE_DOLLAR_COSTS.missile_3,
    rangeKm: 10000,
    speed: 1120,
    blastRadius: 760,
    unitDamage: 12000,
    buildingDamage: 15000,
  },
};

export function formatGameDollars(amount: number, _mode: GameMode = 'demo'): string {
  const val = Math.max(0, amount);
  return `$${Math.round(val).toLocaleString('en-US')}`;
}

export interface ResourceMarketPrice {
  buyPerUnit: number;
  sellPerUnit: number;
}

export function getSystemResourcePrices(
  _mode: GameMode = 'demo',
  tickSeed = 0
): Record<ResourceNodeKind, ResourceMarketPrice> {
  const waveA = Math.sin(tickSeed * 0.8 + 0.4) * 0.14;
  const waveB = Math.cos(tickSeed * 1.15) * 0.14;
  return {
    water: {
      buyPerUnit: Math.max(1, Math.round(SYSTEM_MARKET_BASE_PRICES.water.buyBase * (1 + waveA))),
      sellPerUnit: Math.max(1, Math.round(SYSTEM_MARKET_BASE_PRICES.water.sellBase * (1 + waveA))),
    },
    wheat: {
      buyPerUnit: Math.max(1, Math.round(SYSTEM_MARKET_BASE_PRICES.wheat.buyBase * (1 - waveB))),
      sellPerUnit: Math.max(1, Math.round(SYSTEM_MARKET_BASE_PRICES.wheat.sellBase * (1 - waveB))),
    },
    wood: {
      buyPerUnit: Math.max(1, Math.round(SYSTEM_MARKET_BASE_PRICES.wood.buyBase * (1 + waveB))),
      sellPerUnit: Math.max(1, Math.round(SYSTEM_MARKET_BASE_PRICES.wood.sellBase * (1 + waveB))),
    },
    stone: {
      buyPerUnit: Math.max(1, Math.round(SYSTEM_MARKET_BASE_PRICES.stone.buyBase * (1 - waveA))),
      sellPerUnit: Math.max(1, Math.round(SYSTEM_MARKET_BASE_PRICES.stone.sellBase * (1 - waveA))),
    },
  };
}

export interface BuildingBlueprint {
  kind: BuildingKind;
  labelFa: string;
  labelEn: string;
  roleHint: string;
  woodCost: number;
  stoneCost: number;
  maxHp: number;
  width: number;
  height: number;
  popBonus: number;
  waterPerSec: number;
  wheatPerSec: number;
  woodPerSec: number;
  stonePerSec: number;
}

export const BUILDING_BLUEPRINTS: Record<BuildingKind, BuildingBlueprint> = {
  castle: {
    kind: 'castle',
    labelFa: 'قلعه فرماندهی',
    labelEn: 'Command Castle',
    roleHint: 'مرکز فرماندهی و پرچم قلمرو',
    ...BUILDING_MATERIAL_COSTS.castle,
    maxHp: 1400,
    width: 148,
    height: 112,
    ...BUILDING_PRODUCTION_RATES.castle,
  },
  house: {
    kind: 'house',
    labelFa: 'خانه مسکونی',
    labelEn: 'House',
    roleHint: '+۶ کارگر و کاهش هزینه لجستیک · ساخت با دلار',
    ...BUILDING_MATERIAL_COSTS.house,
    maxHp: 320,
    width: 86,
    height: 62,
    ...BUILDING_PRODUCTION_RATES.house,
  },
  apartment: {
    kind: 'apartment',
    labelFa: 'برج مسکونی',
    labelEn: 'Apartment',
    roleHint: '+۱۴ کارگر و کاهش هزینه لجستیک · ساخت با دلار',
    ...BUILDING_MATERIAL_COSTS.apartment,
    maxHp: 560,
    width: 78,
    height: 120,
    ...BUILDING_PRODUCTION_RATES.apartment,
  },
  barracks: {
    kind: 'barracks',
    labelFa: 'پادگان نظامی',
    labelEn: 'Barracks',
    roleHint: 'اعزام تفنگدار و تانک · سرعت تولید وابسته به کنترل نقشه',
    ...BUILDING_MATERIAL_COSTS.barracks,
    maxHp: 580,
    width: 136,
    height: 82,
    ...BUILDING_PRODUCTION_RATES.barracks,
  },
  farm: {
    kind: 'farm',
    labelFa: 'مزرعه گندم و چاه آب',
    labelEn: 'Wheat & Water Well',
    roleHint: 'تولید غذا · ۳ کارگر · ارزان و بدون دلار',
    ...BUILDING_MATERIAL_COSTS.farm,
    maxHp: 280,
    width: 90,
    height: 68,
    ...BUILDING_PRODUCTION_RATES.farm,
  },
  quarry: {
    kind: 'quarry',
    labelFa: 'کارگاه چوب و سنگ',
    labelEn: 'Timber & Stone Yard',
    roleHint: 'استخراج چوب و سنگ · ۴ کارگر · ارزان و بدون دلار',
    ...BUILDING_MATERIAL_COSTS.quarry,
    maxHp: 340,
    width: 92,
    height: 68,
    ...BUILDING_PRODUCTION_RATES.quarry,
  },
  wall: {
    kind: 'wall',
    labelFa: 'دیوار دفاعی سه‌بعدی',
    labelEn: '3D Fort Wall',
    roleHint: 'ضد گلوله پیاده · فقط با تانک تخریب می‌شود',
    ...BUILDING_MATERIAL_COSTS.wall,
    maxHp: 260,
    width: 52,
    height: 44,
    ...BUILDING_PRODUCTION_RATES.wall,
  },
  trench: {
    kind: 'trench',
    labelFa: 'سنگر جبهه (گونی)',
    labelEn: 'Sandbag Trench',
    roleHint: 'پناهگاه خط مقدم (-۳۵٪ خسارت نیروها)',
    ...BUILDING_MATERIAL_COSTS.trench,
    maxHp: 310,
    width: 64,
    height: 40,
    ...BUILDING_PRODUCTION_RATES.trench,
  },
  planted_flag: {
    kind: 'planted_flag',
    labelFa: 'پرچم ثابت قلمرو',
    labelEn: 'Planted Banner',
    roleHint: 'تثبیت دائمی متراژ زمین تا زمان نابودی توسط دشمن',
    ...BUILDING_MATERIAL_COSTS.planted_flag,
    maxHp: 280,
    width: 44,
    height: 44,
    ...BUILDING_PRODUCTION_RATES.planted_flag,
  },
};

export interface UnitBlueprint {
  kind: UnitKind;
  labelFa: string;
  labelEn: string;
  roleHint: string;
  waterCost: number;
  wheatCost: number;
  woodCost: number;
  stoneCost: number;
  trainTime: number;
  maxHp: number;
  damage: number;
  range: number;
  fireRate: number;
  speed: number;
  radius: number;
}

export const UNIT_BLUEPRINTS: Record<UnitKind, UnitBlueprint> = {
  rifle_square: {
    kind: 'rifle_square',
    labelFa: 'تفنگدار خط مقدم',
    labelEn: 'Line Rifleman',
    roleHint: 'نیروی پیاده تفنگدار متعادل',
    ...UNIT_MATERIAL_COSTS.rifle_square,
    maxHp: 85,
    damage: 31,
    range: 185,
    fireRate: 0.72,
    speed: 78,
    radius: 12,
  },
  rifle_diamond: {
    kind: 'rifle_diamond',
    labelFa: 'تکاور الماس',
    labelEn: 'Diamond Ranger',
    roleHint: 'تیراندازی رگباری · برد بلند',
    ...UNIT_MATERIAL_COSTS.rifle_diamond,
    maxHp: 90,
    damage: 33,
    range: 230,
    fireRate: 0.9,
    speed: 82,
    radius: 12,
  },
  rifle_scout: {
    kind: 'rifle_scout',
    labelFa: 'پیشرو سریع',
    labelEn: 'Scout Rifle',
    roleHint: 'تیراندازی رگباری · یورش سریع',
    ...UNIT_MATERIAL_COSTS.rifle_scout,
    maxHp: 72,
    damage: 26,
    range: 165,
    fireRate: 0.55,
    speed: 108,
    radius: 11,
  },
  rifle_elite: {
    kind: 'rifle_elite',
    labelFa: 'گارد ویژه آبی',
    labelEn: 'Vanguard Elite',
    roleHint: 'زره قوی · شلیک رگباری سنگین',
    ...UNIT_MATERIAL_COSTS.rifle_elite,
    maxHp: 110,
    damage: 40,
    range: 215,
    fireRate: 0.78,
    speed: 76,
    radius: 13,
  },
  bomber: {
    kind: 'bomber',
    labelFa: 'توپ‌انداز (بمب‌افکن)',
    labelEn: 'Bomber',
    roleHint: 'ضدتانک سنگین · نابودی تانک با ۲ شلیک',
    ...UNIT_MATERIAL_COSTS.bomber,
    maxHp: 95,
    damage: 145,
    range: 240,
    fireRate: 1.75,
    speed: 68,
    radius: 14,
  },
  flag_bearer: {
    kind: 'flag_bearer',
    labelFa: 'پرچمدار قلمرو',
    labelEn: 'Flag Bearer',
    roleHint: 'پیشروی = افزایش متراژ زمین · عقب‌نشینی = کاهش متراژ زمین',
    ...UNIT_MATERIAL_COSTS.flag_bearer,
    maxHp: 145,
    damage: 20,
    range: 145,
    fireRate: 0.95,
    speed: 78,
    radius: 13,
  },
  tank: {
    kind: 'tank',
    labelFa: 'تانک زرهی سنگین',
    labelEn: 'Heavy Battle Tank',
    roleHint: 'توپ سنگین · تخریب دیوار، قلعه و صف دشمن',
    ...UNIT_MATERIAL_COSTS.tank,
    maxHp: 340,
    damage: 75,
    range: 265,
    fireRate: 1.65,
    speed: 52,
    radius: 19,
  },
};

export function canAffordBuilding(
  resources: Resources,
  kind: BuildingKind,
  dollars?: number,
  mode: GameMode = 'demo'
): boolean {
  const bp = BUILDING_BLUEPRINTS[kind];
  const hasMaterials = resources.wood >= bp.woodCost && resources.stone >= bp.stoneCost;
  if (!hasMaterials) return false;
  if (dollars === undefined) return true;
  return dollars >= getBuildingDollarCost(kind, mode);
}

export function deductBuildingCost(resources: Resources, kind: BuildingKind): Resources {
  const bp = BUILDING_BLUEPRINTS[kind];
  return {
    ...resources,
    wood: Math.max(0, resources.wood - bp.woodCost),
    stone: Math.max(0, resources.stone - bp.stoneCost),
  };
}

export function deductBuildingFull(
  resources: Resources,
  dollars: number,
  kind: BuildingKind,
  mode: GameMode
): { resources: Resources; dollars: number } {
  const costUsd = getBuildingDollarCost(kind, mode);
  return {
    resources: deductBuildingCost(resources, kind),
    dollars: Math.max(0, Math.round((dollars - costUsd) * 100) / 100),
  };
}

export function canAffordUnit(resources: Resources, kind: UnitKind): boolean {
  const bp = UNIT_BLUEPRINTS[kind];
  return (
    resources.water >= bp.waterCost &&
    resources.wheat >= bp.wheatCost &&
    resources.wood >= bp.woodCost &&
    resources.stone >= bp.stoneCost
  );
}

export function canAffordUnitFull(
  resources: Resources,
  dollars: number,
  kind: UnitKind,
  mode: GameMode
): boolean {
  return canAffordUnit(resources, kind) && dollars >= getUnitDollarCost(kind, mode);
}

export function deductUnitCost(resources: Resources, kind: UnitKind): Resources {
  const bp = UNIT_BLUEPRINTS[kind];
  return {
    water: Math.max(0, resources.water - bp.waterCost),
    wheat: Math.max(0, resources.wheat - bp.wheatCost),
    wood: Math.max(0, resources.wood - bp.woodCost),
    stone: Math.max(0, resources.stone - bp.stoneCost),
  };
}

export function deductUnitFull(
  resources: Resources,
  dollars: number,
  kind: UnitKind,
  mode: GameMode
): { resources: Resources; dollars: number } {
  const costUsd = getUnitDollarCost(kind, mode);
  return {
    resources: deductUnitCost(resources, kind),
    dollars: Math.max(0, Math.round((dollars - costUsd) * 100) / 100),
  };
}

export function computeRationEfficiency(resources: Resources, unitCount: number): number {
  const requiredBuffer = Math.max(
    UPKEEP_CONFIG.rationBufferMin,
    unitCount * UPKEEP_CONFIG.rationBufferPerUnit
  );
  const waterRatio = Math.min(1, resources.water / requiredBuffer);
  const wheatRatio = Math.min(1, resources.wheat / requiredBuffer);
  const combined = (waterRatio + wheatRatio) * 0.5;
  return Number((0.55 + combined * 0.45).toFixed(2));
}
