import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LANGUAGE, t } from '../i18n/translations';
import { extractDemoSaveMetadata } from '../utils/demoStorage';
import {
  createInitialMatchState,
  creditVaultCoinsToMatch,
  deployVaultUnitNearCastle,
  deserializeDemoMatchState,
  grantVaultMissilePad,
  serializeDemoMatchState,
  stepSimulation,
} from './rtsEngine';

test('default language is English with complete Demo save and Donate translations', () => {
  assert.equal(DEFAULT_LANGUAGE, 'en');
  const en = t(DEFAULT_LANGUAGE);
  assert.equal(en.saveDemoGameBtn, 'Save Game');
  assert.equal(en.donateBtn, 'Donate (10+ POL)');
  assert.equal(en.demoVaultTab, 'Demo Vault');
});

test('Demo match save/restore round-trip preserves battle state and burned Demo Vault deployments', () => {
  const match = createInitialMatchState('playing', 'demo', 'Alex_Commander', 4);
  match.activeBuildMode = 'farm';
  match.selectedUnitIds = ['temp_sel'];

  for (let i = 0; i < 50; i++) {
    stepSimulation(match, 0.05);
  }
  const startDollars = match.factionDollars.player;
  creditVaultCoinsToMatch(match, 15000);
  const tankDeploy = deployVaultUnitNearCastle(match, 'tank');
  assert.equal(tankDeploy.ok, true);
  const padRes = grantVaultMissilePad(match, 'missile_2');
  assert.equal(padRes.ok, true);

  const snapshot = serializeDemoMatchState(match);
  assert.equal(snapshot.mode, 'demo');
  assert.equal(snapshot.activeBuildMode, null);
  assert.deepEqual(snapshot.selectedUnitIds, []);

  const meta = extractDemoSaveMetadata(snapshot);
  assert.equal(meta.playerName, 'Alex_Commander');
  assert.equal(meta.enemyCount, 4);
  assert.ok(meta.elapsedSeconds >= 2);
  assert.equal(meta.playerDollars, startDollars + 15000);

  const restored = deserializeDemoMatchState(JSON.parse(JSON.stringify(snapshot)));
  assert.ok(restored);
  assert.equal(restored.mode, 'demo');
  assert.equal(restored.outcome, 'none');
  assert.equal(restored.activeEnemyFactions.length, 4);
  assert.equal(restored.factionDollars.player, startDollars + 15000);
  assert.equal(
    restored.units.some((u) => u.faction === 'player' && u.kind === 'tank' && !u.isDead),
    true
  );
  assert.equal(
    restored.placedMissiles.some((m) => m.faction === 'player' && m.kind === 'missile_2'),
    true
  );
});

test('deserializeDemoMatchState rejects tournament matches and finished matches', () => {
  const tourney = createInitialMatchState('playing', 'tournament', 'TourneyPlayer', 2);
  assert.equal(deserializeDemoMatchState(JSON.parse(JSON.stringify(tourney))), null);

  const finishedDemo = createInitialMatchState('playing', 'demo', 'Winner', 1);
  finishedDemo.phase = 'gameover';
  finishedDemo.outcome = 'victory';
  assert.equal(deserializeDemoMatchState(JSON.parse(JSON.stringify(finishedDemo))), null);
});
