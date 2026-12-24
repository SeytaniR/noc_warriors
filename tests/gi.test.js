/**
 * @file gi.test.js
 * @description Integration tests for Setor G.I (Gestão Inteligente) enemies:
 * flying evasive kiting ranged `gi_drone` units and the towering `gi_boss`
 * (Unidade G.I-9000) with 4 automated audit patterns, Phase 2 Enrage, and
 * 6 localized ironic bureaucracy speech bubbles.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

test('gi_boss transforms at 0 HP into Tatiane Stage 2 Final Boss with flying robot head debris and upgraded kit', () => {
  const { bus, i18n, world, combatSystem } = createGiHarness();
  const heroId = spawnHero(world, 'cledenir', 450, NOC_ARENA.floorY);
  const hHp = world.getComponent(heroId, 'health');
  hHp.max = 9999;
  hHp.current = 9999;
  const bossId = spawnBoss(world, 'gi_boss', 820, NOC_ARENA.floorY, 1);

  const bHp = world.getComponent(bossId, 'health');
  const bAi = world.getComponent(bossId, 'ai');
  const bCombat = world.getComponent(bossId, 'combat');
  const bSpr = world.getComponent(bossId, 'sprite');
  const stage1MaxHp = bHp.max;
  const stage1Dmg = bCombat.baseDamage;

  // At 45% HP, Stage 1 does NOT prematurely enter Phase 2 Enrage anymore
  bHp.current = Math.floor(bHp.max * 0.45);
  world.update(1 / 60);
  assert.equal(bAi.bossPhase, 1, 'gi_boss must stay Stage 1 until 0 HP');
  assert.equal(bAi.secondStageTriggered, false);

  // Deal lethal damage to Stage 1 -> triggers explosion + flying robot head + Tatiane reveal!
  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: bossId,
    damage: 9999,
    knockbackX: 0,
    knockbackY: 0,
    heavy: true
  });
  world.update(1 / 60);

  assert.equal(bHp.dead, false, 'Lethal Stage 1 hit must reveal Tatiane instead of killing boss');
  assert.equal(bAi.secondStageTriggered, true);
  assert.equal(bAi.bossPhase, 2);
  assert.equal(bAi.state, 'transforming');
  assert.equal(bSpr.sheetKey, 'gi_boss_tatiane_sheet');
  assert.ok(bHp.max > stage1MaxHp, 'Tatiane Stage 2 HP must scale higher than Stage 1');
  assert.equal(bHp.current, bHp.max, 'Tatiane Stage 2 must refill to full HP');
  assert.ok(bCombat.baseDamage > stage1Dmg, 'Tatiane Stage 2 damage must scale higher');

  const debris = world
    .query('particle')
    .filter((pid) => world.getComponent(pid, 'particle').kind === 'debris');
  assert.equal(debris.length, 1, 'Flying G.I-9000 robot head debris must spawn on reveal');

  // All 6 furious Tatiane quotes cycle cleanly
  const expectedQuotes = BOSSES.gi_boss.secondStageTauntKeys.map((k) => i18n.t(k));
  const observedQuotes = new Set();
  for (let cycle = 0; cycle < 8; cycle++) {
    if (bAi.activeTauntText) observedQuotes.add(bAi.activeTauntText);
    bAi.activeTauntTimer = 0;
    bAi.tauntTimer = 0;
    world.update(1 / 60);
    assert.ok(
      expectedQuotes.includes(bAi.activeTauntText),
      `Unexpected Tatiane Boss quote: ${bAi.activeTauntText}`
    );
    observedQuotes.add(bAi.activeTauntText);
  }
  assert.equal(observedQuotes.size, 6, 'All 6 furious Tatiane G.I quotes must cycle');

  // Wait for transformation to end -> execute upgraded Stage 2 attacks
  bAi.state = 'chase';
  bAi.rangedSnipeCooldown = 0;
  bAi.patternIndex = 0;
  bHp.invulnTimer = 0;

  // Upgraded gi_laser_barrage fires 5 lasers
  world.update(1 / 60);
  for (let i = 0; i < 40 && world.query('projectile').length === 0; i++) world.update(1 / 60);
  const barrageCount = world
    .query('projectile')
    .filter((pid) => world.getComponent(pid, 'projectile').kind === 'gi_laser').length;
  assert.equal(barrageCount, 5, 'Tatiane Stage 2 laser barrage must fire 5 lasers');

  // Clear projectiles & test upgraded gi_protocol_slam firing 2 ground lasers
  for (const pid of world.query('projectile')) world.destroyEntity(pid);
  world.flushDestroyed();
  bAi.state = 'chase';
  bAi.patternIndex = 1;
  world.update(1 / 60);
  for (let i = 0; i < 40 && world.query('projectile').length === 0; i++) world.update(1 / 60);
  const slamLasers = world
    .query('projectile')
    .filter((pid) => world.getComponent(pid, 'projectile').kind === 'gi_laser').length;
  assert.equal(slamLasers, 2, 'Tatiane Stage 2 protocol slam must emit twin ground lasers');

  // Clear projectiles & test upgraded gi_audit_sweep launching 7 orbs
  for (const pid of world.query('projectile')) world.destroyEntity(pid);
  world.flushDestroyed();
  bAi.state = 'chase';
  bAi.patternIndex = 3;
  world.update(1 / 60);
  for (let i = 0; i < 40 && world.query('projectile').length === 0; i++) world.update(1 / 60);
  const sweepOrbs = world
    .query('projectile')
    .filter((pid) => world.getComponent(pid, 'projectile').kind === 'gi_audit_orb').length;
  assert.equal(sweepOrbs, 7, 'Tatiane Stage 2 audit sweep must launch 7 orbs');

  // Dealing lethal damage to Stage 2 Tatiane finally defeats & destroys the boss
  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: bossId,
    damage: 9999,
    knockbackX: 0,
    knockbackY: 0,
    heavy: true
  });
  world.update(1 / 60);
  assert.equal(world.hasComponent(bossId, 'health'), false, 'Defeating Tatiane Stage 2 must destroy boss');

  combatSystem.destroy();
});

test('Tatiane Stage 2 G.I Boss sprite sheet exists and is non-empty', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const pathPng = path.join(root, 'assets', 'gi_boss_tatiane_sheet.png');
  const stat = fs.statSync(pathPng);
  assert.ok(stat.size > 10000, 'assets/gi_boss_tatiane_sheet.png must be a real packed PNG sprite sheet');
});
