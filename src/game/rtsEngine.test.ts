import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createInitialMatchState,
  creditVaultCoinsToMatch,
  deployVaultUnitNearCastle,
  deserializeTournamentMatchState,
  extractRemainingPlayerAssetsForVault,
  grantVaultMissilePad,
  serializeTournamentMatchState,
  stepSimulation,
} from './rtsEngine';

test('extractRemainingPlayerAssetsForVault captures troops, tanks, placed missiles, and coins even on defeat', () => {
  const match = createInitialMatchState('playing', 'tournament', 'Tester', 1);
  match.tournamentId = 'a1111111-1111-4111-8111-111111111101';
  match.factionDollars.player = 8500;

  const tankDeploy = deployVaultUnitNearCastle(match, 'tank');
  assert.equal(tankDeploy.ok, true);

  const padRes = grantVaultMissilePad(match, 'missile_2');
  assert.equal(padRes.ok, true);

  // Force defeat by bringing player castle HP to 0 before stepSimulation runs fallen-faction cleanup
  const playerCastle = match.buildings.find((b) => b.faction === 'player' && b.kind === 'castle');
  assert.ok(playerCastle);
  playerCastle.hp = 0;

  stepSimulation(match, 0.05);
  assert.equal(match.phase, 'gameover');
  assert.equal(match.outcome, 'defeat');

  // Fallen cleanup stripped live pads, yet snapshot saved before cleanup still keeps missiles, troops, tank, coins
  const snapshot = extractRemainingPlayerAssetsForVault(match);
  assert.equal(snapshot.coinsAmount, 8500);
  const tankEntry = snapshot.units.find((u) => u.unitKind === 'tank');
  assert.ok(tankEntry && tankEntry.count >= 1);
  const missileEntry = snapshot.missiles.find((m) => m.missileKind === 'missile_2');
  assert.ok(missileEntry && missileEntry.count === 1);
});

test('in-match Vault deployment & tournament match save/restore round-trip preserve state cleanly', () => {
  const match = createInitialMatchState('playing', 'tournament', 'Commander', 2);
  match.tournamentId = 'a1111111-1111-4111-8111-111111111102';
  match.activeBuildMode = 'farm';
  match.selectedUnitIds = ['u_fake'];

  const startCoins = match.factionDollars.player;
  creditVaultCoinsToMatch(match, 25000);
  assert.equal(match.factionDollars.player, startCoins + 25000);

  const uRes = deployVaultUnitNearCastle(match, 'rifle_elite');
  assert.equal(uRes.ok, true);

  const mRes = grantVaultMissilePad(match, 'missile_3');
  assert.equal(mRes.ok, true);

  const serialized = serializeTournamentMatchState(match);
  assert.deepEqual(serialized.selectedUnitIds, []);
  assert.equal(serialized.activeBuildMode, null);

  const restored = deserializeTournamentMatchState(JSON.parse(JSON.stringify(serialized)));
  assert.ok(restored);
  assert.equal(restored.mode, 'tournament');
  assert.equal(restored.tournamentId, match.tournamentId);
  assert.equal(restored.factionDollars.player, startCoins + 25000);
  assert.equal(restored.placedMissiles.some((m) => m.kind === 'missile_3' && m.faction === 'player'), true);
});
