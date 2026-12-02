import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDING_BLUEPRINTS,
  DEMO_BUILDING_DOLLAR_COSTS,
  DEMO_UNIT_DOLLAR_COSTS,
  MISSILE_BLUEPRINTS,
  WORKERS_PER_FARM,
  WORKERS_PER_QUARRY,
  canAffordBuilding,
  canAffordUnitFull,
  computeRationEfficiency,
  deductBuildingCost,
  deductBuildingFull,
  deductUnitFull,
  getSystemResourcePrices,
} from './economy';
import {
  BUILDING_DOLLAR_COSTS,
  FLAG_CASTLE_COSTS,
  HARVEST_AND_CONTROL_CONFIG,
  MISSILE_DOLLAR_COSTS,
  STARTING_RESOURCES,
  UNIT_DOLLAR_COSTS,
  UPKEEP_CONFIG,
} from './economyConfig';

test('only farm & quarry cost wood/stone ($0 dollars) and stay cheap; other buildings cost dollars only', () => {
  const zeroDollars = 0;
  const starterRes = { water: 100, wheat: 100, wood: 25, stone: 15 };
  // Farm & Quarry require cheap resources only and $0 dollars
  assert.equal(canAffordBuilding(starterRes, 'farm', zeroDollars, 'demo'), true);
  assert.equal(canAffordBuilding(starterRes, 'quarry', zeroDollars, 'demo'), true);
  assert.equal(canAffordBuilding(starterRes, 'house', zeroDollars, 'demo'), false);

  const afterFarm = deductBuildingCost(starterRes, 'farm');
  assert.equal(afterFarm.wood, 10);
  assert.equal(afterFarm.stone, 10);
  assert.equal(canAffordBuilding(afterFarm, 'farm', zeroDollars, 'demo'), false);

  // House/Barracks require dollars and 0 wood/stone
  const zeroRes = { water: 0, wheat: 0, wood: 0, stone: 0 };
  assert.equal(canAffordBuilding(zeroRes, 'house', BUILDING_DOLLAR_COSTS.house, 'demo'), true);
  const afterHouse = deductBuildingFull(zeroRes, 10_000, 'house', 'demo');
  assert.equal(afterHouse.dollars, 10_000 - BUILDING_DOLLAR_COSTS.house);
  assert.equal(afterHouse.resources.wood, 0);
});

test('water and wheat govern ration efficiency up to 100%', () => {
  const full = computeRationEfficiency({ water: 200, wheat: 200, wood: 0, stone: 0 }, 10);
  assert.equal(full, 1);

  const starved = computeRationEfficiency({ water: 0, wheat: 0, wood: 100, stone: 100 }, 10);
  assert.equal(starved, 0.55);
});

test('heavier Randor unit dollar scales and deduction checks from centralized economyConfig', () => {
  assert.equal(DEMO_UNIT_DOLLAR_COSTS.tank, UNIT_DOLLAR_COSTS.tank);
  assert.equal(DEMO_UNIT_DOLLAR_COSTS.tank, 110_000);
  assert.equal(DEMO_UNIT_DOLLAR_COSTS.bomber, 28_000);
  assert.equal(DEMO_UNIT_DOLLAR_COSTS.flag_bearer, 18_000);
  assert.equal(DEMO_UNIT_DOLLAR_COSTS.rifle_scout, 2_500);
  assert.equal(DEMO_UNIT_DOLLAR_COSTS.rifle_square, 5_000);
  assert.equal(DEMO_UNIT_DOLLAR_COSTS.rifle_diamond, 9_000);
  assert.equal(DEMO_UNIT_DOLLAR_COSTS.rifle_elite, 14_000);

  const res = { water: 500, wheat: 500, wood: 500, stone: 500 };
  assert.equal(canAffordUnitFull(res, 109_000, 'tank', 'demo'), false);
  assert.equal(canAffordUnitFull(res, 110_000, 'tank', 'demo'), true);
  const deducted = deductUnitFull(res, 120_000, 'tank', 'demo');
  assert.equal(deducted.dollars, 10_000);
});

test('centralized building dollar costs, cheap farm/quarry, upkeep/control config, and untouched missile costs', () => {
  assert.equal(DEMO_BUILDING_DOLLAR_COSTS.barracks, 1_000_000);
  assert.equal(DEMO_BUILDING_DOLLAR_COSTS.house, 7_500);
  assert.equal(DEMO_BUILDING_DOLLAR_COSTS.apartment, 18_000);
  assert.equal(DEMO_BUILDING_DOLLAR_COSTS.farm, 0);
  assert.equal(DEMO_BUILDING_DOLLAR_COSTS.quarry, 0);
  assert.equal(DEMO_BUILDING_DOLLAR_COSTS.wall, 1_500);
  assert.equal(DEMO_BUILDING_DOLLAR_COSTS.trench, 2_500);

  assert.equal(BUILDING_BLUEPRINTS.house.woodCost, 0);
  assert.equal(BUILDING_BLUEPRINTS.apartment.woodCost, 0);
  assert.equal(BUILDING_BLUEPRINTS.barracks.woodCost, 0);
  assert.equal(BUILDING_BLUEPRINTS.wall.stoneCost, 0);
  assert.equal(BUILDING_BLUEPRINTS.trench.woodCost, 0);
  assert.ok(BUILDING_BLUEPRINTS.farm.woodCost <= 20 && BUILDING_BLUEPRINTS.farm.stoneCost <= 10);
  assert.ok(BUILDING_BLUEPRINTS.quarry.woodCost <= 20 && BUILDING_BLUEPRINTS.quarry.stoneCost <= 15);

  assert.equal(WORKERS_PER_FARM, 3);
  assert.equal(WORKERS_PER_QUARRY, 4);
  assert.ok(STARTING_RESOURCES.water > 0 && UPKEEP_CONFIG.heavyWaterPerSec > UPKEEP_CONFIG.infantryWaterPerSec);
  assert.ok(HARVEST_AND_CONTROL_CONFIG.productionBonusPerControlledNode > 0);
  assert.equal(FLAG_CASTLE_COSTS.dollarCost, 35_000);

  const demoPrices = getSystemResourcePrices('demo', 0);
  assert.ok(demoPrices.wood.sellPerUnit >= 5 && demoPrices.wood.sellPerUnit <= 10, `Got ${demoPrices.wood.sellPerUnit}`);
  assert.ok(demoPrices.stone.buyPerUnit >= 10 && demoPrices.stone.buyPerUnit <= 18, `Got ${demoPrices.stone.buyPerUnit}`);

  // Missile costs strictly untouched (1M, 5M, 10M)
  assert.equal(MISSILE_DOLLAR_COSTS.missile_1, 1_000_000);
  assert.equal(MISSILE_DOLLAR_COSTS.missile_2, 5_000_000);
  assert.equal(MISSILE_DOLLAR_COSTS.missile_3, 10_000_000);
  assert.equal(MISSILE_BLUEPRINTS.missile_1.costDollars, 1_000_000);
  assert.equal(MISSILE_BLUEPRINTS.missile_1.rangeKm, 2000);
  assert.equal(MISSILE_BLUEPRINTS.missile_2.costDollars, 5_000_000);
  assert.equal(MISSILE_BLUEPRINTS.missile_2.rangeKm, 5000);
  assert.equal(MISSILE_BLUEPRINTS.missile_3.costDollars, 10_000_000);
  assert.equal(MISSILE_BLUEPRINTS.missile_3.rangeKm, 10000);
});


