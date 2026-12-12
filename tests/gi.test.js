/**
 * @file gi.test.js
 * @description Integration tests for Setor G.I (Gestão Inteligente) enemies:
 * flying evasive kiting ranged `gi_drone` units and the towering `gi_boss`
 * (Unidade G.I-9000) with 4 automated audit patterns, Phase 2 Enrage, and
 * 6 localized ironic bureaucracy speech bubbles.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { AiSystem } from '../src/ecs/systems/AiSystem.js';
import { ProjectileSystem } from '../src/ecs/systems/ProjectileSystem.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { CollisionSystem } from '../src/ecs/systems/CollisionSystem.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { AnimationSystem } from '../src/ecs/systems/AnimationSystem.js';
import { createPlatform } from '../src/ecs/components/PlatformComponent.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { BOSSES, ENEMIES, getEligibleBossPool, getEligibleEnemyPool } from '../src/data/enemies.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnBoss, spawnEnemy } from '../src/factories/EnemyFactory.js';

function createGiHarness() {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });
  const combatSystem = new CombatSystem(bus, i18n, null);

  world
    .addSystem(new AiSystem(i18n))
    .addSystem(new ProjectileSystem(NOC_ARENA, i18n))
    .addSystem(new PhysicsSystem(NOC_ARENA))
    .addSystem(new CollisionSystem())
    .addSystem(combatSystem)
    .addSystem(new AnimationSystem());

  const floorId = world.createEntity();
  world.addComponent(floorId, 'platform', createPlatform(NOC_ARENA.platforms[0]));

  return { bus, i18n, world, combatSystem };
}

test('gi_drone is in ENEMIES pool, spawns airborne, flees when approached, and snipes hero with gi_laser', () => {
  assert.ok(getEligibleEnemyPool(2, ENEMIES).some((e) => e.id === 'gi_drone'));

  const { i18n, world, combatSystem } = createGiHarness();
  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const droneId = spawnEnemy(world, 'gi_drone', 840, NOC_ARENA.floorY, 1);

  const dTr = world.getComponent(droneId, 'transform');
  const dPh = world.getComponent(droneId, 'physics');
  const dAi = world.getComponent(droneId, 'ai');
  const hTr = world.getComponent(heroId, 'transform');
  const hHp = world.getComponent(heroId, 'health');

  assert.equal(dPh.gravityScale, 0, 'G.I Drone must fly with zero gravity');
  assert.ok(dTr.y < NOC_ARENA.floorY - 100, 'G.I Drone must spawn airborne');

  // Within long attack range (~340px) -> enters telegraph and shoots gi_laser hitting hero
  const hpBefore = hHp.current;
  for (let i = 0; i < 90 && hHp.current === hpBefore; i++) {
    world.update(1 / 60);
  }
  assert.ok(hHp.current < hpBefore, 'G.I Drone long-range audit laser must damage hero');

  // Reset AI state & walk hero very close -> drone must flee away horizontally
  dAi.state = 'chase';
  hTr.x = dTr.x - 100;
  const xBeforeFlee = dTr.x;
  for (let i = 0; i < 15; i++) world.update(1 / 60);
  assert.ok(dTr.x > xBeforeFlee + 20, 'G.I Drone must evade/flee rightward when hero closes in on left');

  combatSystem.destroy();
  assert.ok(i18n.t('enemies.gi_drone').length > 0);
});

test('gi_boss is in BOSSES pool and cycles all 4 audit patterns including gi_drone deployment', () => {
  assert.ok(getEligibleBossPool(1, BOSSES).some((b) => b.id === 'gi_boss'));

  const { world, combatSystem } = createGiHarness();
  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const hHp = world.getComponent(heroId, 'health');
  hHp.max = 9999;
  hHp.current = 9999;
  const bossId = spawnBoss(world, 'gi_boss', 860, NOC_ARENA.floorY, 1);

  const bAi = world.getComponent(bossId, 'ai');
  const seenPatterns = [];

  for (let i = 0; i < 650 && seenPatterns.length < 4; i++) {
    world.update(1 / 60);
    if (bAi.state === 'telegraph' && bAi.attackPattern && !seenPatterns.includes(bAi.attackPattern)) {
      seenPatterns.push(bAi.attackPattern);
    }
  }

  assert.deepEqual(seenPatterns, [
    'gi_laser_barrage',
    'gi_protocol_slam',
    'gi_drone_deploy',
    'gi_audit_sweep'
  ]);

  // Continue long enough for gi_drone_deploy execution to spawn airborne gi_drone minion
  for (let i = 0; i < 60; i++) world.update(1 / 60);
  const spawnedDrones = world
    .query('ai')
    .filter((eid) => world.getComponent(eid, 'ai').archetype === 'gi_drone');
  assert.ok(spawnedDrones.length >= 1, 'gi_drone_deploy must summon airborne gi_drone allies');

  combatSystem.destroy();
});

test('gi_boss enters Phase 2 Enrage at <=50% HP and cycles all 6 bureaucracy speech bubbles', () => {
  const { i18n, world, combatSystem } = createGiHarness();
  spawnHero(world, 'cledenir', 450, NOC_ARENA.floorY);
  const bossId = spawnBoss(world, 'gi_boss', 820, NOC_ARENA.floorY, 1);

  const bHp = world.getComponent(bossId, 'health');
  const bAi = world.getComponent(bossId, 'ai');
  bHp.current = Math.floor(bHp.max * 0.45);
  world.update(1 / 60);

  assert.equal(bAi.bossPhase, 2, 'G.I-9000 Boss must enter Phase 2 Enrage at <=50% HP');

  const expectedQuotes = BOSSES.gi_boss.tauntKeys.map((k) => i18n.t(k));
  const observedQuotes = new Set();
  for (let cycle = 0; cycle < 8; cycle++) {
    bAi.activeTauntTimer = 0;
    bAi.tauntTimer = 0;
    world.update(1 / 60);
    assert.ok(
      expectedQuotes.includes(bAi.activeTauntText),
      `Unexpected G.I Boss quote: ${bAi.activeTauntText}`
    );
    observedQuotes.add(bAi.activeTauntText);
  }
  assert.equal(observedQuotes.size, 6, 'All 6 ironic bureaucracy G.I Boss quotes must cycle');

  combatSystem.destroy();
});
