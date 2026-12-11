/**
 * @file stages.test.js
 * @description Unit and integration tests for procedural stage generation,
 * progressive stage difficulty scaling, end-of-stage Boss Pool triggering,
 * Mestre Fernando progression flow, and SLA score/combo preservation.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { ENEMIES, BOSSES, getEligibleBossPool, getEligibleEnemyPool } from '../src/data/enemies.js';
import { computeStageDifficulty, generateStagePlan } from '../src/data/stages.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { NpcSystem } from '../src/ecs/systems/NpcSystem.js';
import { WaveSpawnerSystem } from '../src/ecs/systems/WaveSpawnerSystem.js';

function createSeededRng(seed = 12345) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createNoopInput() {
  return {
    beginTick() {},
    isDown: () => false,
    justPressed: () => false,
    justReleased: () => false
  };
}

test('computeStageDifficulty keeps 1.0x Stage 1 baseline and scales monotonically through Stage 10', () => {
  const s1 = computeStageDifficulty(1);
  assert.equal(s1.stage, 1);
  assert.equal(s1.tier, 'normal');
  assert.equal(s1.hpMult, 1);
  assert.equal(s1.damageMult, 1);
  assert.equal(s1.speedMult, 1);
  assert.equal(s1.telegraphMult, 1);
  assert.equal(s1.recoverMult, 1);
  assert.equal(s1.scoreMult, 1);
  assert.equal(s1.enemyCount, 3);

  let prev = s1;
  for (let stage = 2; stage <= 10; stage++) {
    const curr = computeStageDifficulty(stage);
    assert.ok(curr.hpMult > prev.hpMult, `Stage ${stage} HP should scale up`);
    assert.ok(curr.damageMult >= prev.damageMult, `Stage ${stage} damage should scale`);
    assert.ok(curr.speedMult >= prev.speedMult, `Stage ${stage} speed should scale`);
    assert.ok(curr.scoreMult > prev.scoreMult, `Stage ${stage} score multiplier should grow`);
    assert.ok(curr.telegraphMult >= 0.72 && curr.telegraphMult <= prev.telegraphMult);
    assert.ok(curr.recoverMult >= 0.68 && curr.recoverMult <= prev.recoverMult);
    assert.ok(curr.enemyCount >= prev.enemyCount);
    assert.ok(curr.maxConcurrent >= prev.maxConcurrent);
    prev = curr;
  }

  assert.equal(computeStageDifficulty(10).tier, 'catastrophic');
});

test('generateStagePlan drafts eligible enemies procedurally and returns null bossId when boss pool is empty', () => {
  assert.deepEqual(getEligibleBossPool(1, {}), []);
  const enemyPool = getEligibleEnemyPool(1, ENEMIES);
  assert.ok(enemyPool.some((e) => e.id === 'hr_analyst'));
  const bossPool = getEligibleBossPool(1, BOSSES);
  assert.ok(bossPool.some((b) => b.id === 'field_supervisor'));
  assert.ok(bossPool.some((b) => b.id === 'sales_supervisor'));
  assert.ok(bossPool.some((b) => b.id === 'hr_manager'));

  const planA = generateStagePlan(3, {
    enemyPool: getEligibleEnemyPool(3, ENEMIES),
    bossPool: getEligibleBossPool(3, {}),
    rng: createSeededRng(42)
  });
  const planB = generateStagePlan(3, {
    enemyPool: getEligibleEnemyPool(3, ENEMIES),
    bossPool: getEligibleBossPool(3, BOSSES),
    rng: createSeededRng(9999)
  });

  assert.equal(planA.stage, 3);
  assert.equal(planA.bossId, null);
  assert.equal(planA.hasBoss, false);
  assert.ok(['field_supervisor', 'sales_supervisor', 'hr_manager'].includes(planB.bossId));
  assert.equal(planB.hasBoss, true);
  assert.equal(planA.enemyQueue.length, planA.difficulty.enemyCount);
  assert.ok(planA.enemyQueue.includes('field_tech'), 'Stage 3 should include field_tech');
  assert.ok(planA.enemyQueue.includes('sales_rep'), 'Stage 3 should include sales_rep');

  // Check minStage filtering when a late-unlock enemy & boss are present
  const extendedEnemies = {
    ...ENEMIES,
    rack_sniper: { id: 'rack_sniper', sheetKey: 'sales_rep_sheet', minStage: 4, spawnWeight: 1, isBoss: false }
  };
  const stage2Plan = generateStagePlan(2, {
    enemyPool: getEligibleEnemyPool(2, extendedEnemies),
    bossPool: getEligibleBossPool(2, {}),
    rng: createSeededRng(7)
  });
  assert.equal(stage2Plan.enemyQueue.includes('rack_sniper'), false);
});

test('spawnEnemy scales HP, damage, speed, telegraph, recover, and SLA scoreValue per stage', () => {
  const bus = new EventBus();
  const world = new World(bus);

  const stage1Id = spawnEnemy(world, 'field_tech', 600, NOC_ARENA.floorY, 1);
  const stage5Id = spawnEnemy(world, 'field_tech', 700, NOC_ARENA.floorY, 5);

  const h1 = world.getComponent(stage1Id, 'health');
  const h5 = world.getComponent(stage5Id, 'health');
  const c1 = world.getComponent(stage1Id, 'combat');
  const c5 = world.getComponent(stage5Id, 'combat');
  const a1 = world.getComponent(stage1Id, 'ai');
  const a5 = world.getComponent(stage5Id, 'ai');

  assert.equal(h1.max, ENEMIES.field_tech.maxHp);
  assert.equal(c1.baseDamage, ENEMIES.field_tech.damage);
  assert.ok(h5.max > h1.max, 'Stage 5 enemy must have higher max HP');
  assert.ok(c5.baseDamage > c1.baseDamage, 'Stage 5 enemy must deal more damage');
  assert.ok(a5.moveSpeed > a1.moveSpeed, 'Stage 5 enemy must move faster');
  assert.ok(a5.telegraphDuration < a1.telegraphDuration, 'Stage 5 enemy must telegraph faster');
  assert.ok(a5.scoreValue > a1.scoreValue, 'Stage 5 enemy must grant higher SLA score');
  assert.equal(a5.isBoss, false);
});

test('WaveSpawnerSystem drafts boss at end of stage, holds Fernando until boss defeated, then advances stage', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });
  const mockBosses = {
    firewall_titan: {
      id: 'firewall_titan',
      sheetKey: 'field_tech_sheet',
      isBoss: true,
      minStage: 1,
      spawnWeight: 1,
      maxHp: 320,
      moveSpeed: 150,
      damage: 25,
      attackRange: 130,
      telegraphDuration: 0.5,
      attackDuration: 0.25,
      recoverDuration: 0.8,
      scoreValue: 900,
      collider: { width: 92, height: 140 },
      sprite: { drawWidth: 210, drawHeight: 210 }
    }
  };

  const bossSpawnEvents = [];
  const enemyDefeatedEvents = [];
  bus.on('stage:bossSpawn', (e) => bossSpawnEvents.push(e));
  bus.on('combat:enemyDefeated', (e) => enemyDefeatedEvents.push(e));

  const spawner = new WaveSpawnerSystem(NOC_ARENA, i18n, bus, {
    bossRegistry: mockBosses,
    rng: createSeededRng(101)
  });
  const npcSystem = new NpcSystem(createNoopInput(), bus, i18n);
  const combatSystem = new CombatSystem(bus, i18n, null);

  world.addSystem(spawner).addSystem(npcSystem).addSystem(combatSystem);
  const heroId = spawnHero(world, 'cledenir', 420, NOC_ARENA.floorY);

  // Advance past initial betweenWaveTimer to start Stage 1
  for (let i = 0; i < 25; i++) world.update(0.05);
  assert.equal(spawner.wave, 1);
  assert.equal(spawner.stagePhase, 'enemies');
  assert.equal(spawner.pendingBossId, 'firewall_titan');

  // Clear Stage 1 regular enemies
  spawner.spawnQueue = [];
  for (const eid of world.query('ai')) world.destroyEntity(eid);
  world.update(1 / 60);

  // End-of-stage boss should spawn BEFORE Mestre Fernando
  assert.equal(spawner.stagePhase, 'boss');
  assert.equal(spawner.awaitingMentor, false);
  assert.equal(bossSpawnEvents.length, 1);
  assert.equal(bossSpawnEvents[0].bossId, 'firewall_titan');
  assert.equal(world.query('npc').length, 0);

  const bosses = world.query('ai').filter((eid) => world.getComponent(eid, 'ai').isBoss);
  assert.equal(bosses.length, 1, 'Exactly one end-of-stage boss entity must exist');

  // Defeat the boss via CombatSystem (preserving combo & SLA score)
  const bossId = bosses[0];
  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: bossId,
    damage: 9999,
    knockbackX: 0,
    knockbackY: 0,
    heavy: true
  });
  world.update(1 / 60);

  assert.equal(enemyDefeatedEvents.some((e) => e.isBoss === true && e.archetype === 'firewall_titan'), true);

  // Next tick should now summon Mestre Fernando
  world.update(1 / 60);
  assert.equal(spawner.stagePhase, 'mentor');
  assert.equal(spawner.awaitingMentor, true);
  assert.equal(world.query('npc').length, 1);

  // Walk near Fernando, talk, pick an upgrade, and verify Stage 2 starts
  const npcEid = world.query('npc')[0];
  const nTr = world.getComponent(npcEid, 'transform');
  const hTr = world.getComponent(heroId, 'transform');
  hTr.x = nTr.x - 40;
  world.update(1 / 60);
  bus.emit('ui:interactNpc');
  world.update(1 / 60);
  bus.emit('mentor:selectUpgrade', { upgradeId: 'backbone_overclock' });
  for (let i = 0; i < 90; i++) world.update(1 / 60);
  assert.equal(spawner.wave, 2, 'Stage 2 should begin after boss defeat + Fernando upgrade');

  npcSystem.destroy();
  spawner.destroy();
  combatSystem.destroy();
});

test('Scaled higher stages preserve combo counter, enemiesDefeated, and SLA score math', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });
  const combatSystem = new CombatSystem(bus, i18n, null);
  world.addSystem(combatSystem);

  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const pc = world.getComponent(heroId, 'playerControl');
  const combat = world.getComponent(heroId, 'combat');

  const e1 = spawnEnemy(world, 'sales_rep', 620, NOC_ARENA.floorY, 4);
  const expectedScore1 = world.getComponent(e1, 'ai').scoreValue;

  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: e1,
    damage: 999,
    knockbackX: 0,
    knockbackY: 0,
    heavy: false
  });
  world.update(1 / 60);

  assert.equal(combat.comboCount, 1);
  assert.equal(combat.bestCombo, 1);
  assert.equal(pc.enemiesDefeated, 1);
  assert.equal(pc.score, expectedScore1 + 15);
  assert.ok(expectedScore1 > ENEMIES.sales_rep.scoreValue, 'Stage 4 SLA points must exceed Stage 1 base');

  combatSystem.destroy();
});
