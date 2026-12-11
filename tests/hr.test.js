/**
 * @file hr.test.js
 * @description Integration tests for HR Analyst (`hr_analyst`) support/disruptor
 * mechanics ("Dinâmica de Grupo" slow + ally heal) and João Lopes HR Manager
 * (`hr_manager`) boss patterns, Phase 2 Enrage, and localized battle speech bubbles.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { BOSSES, ENEMIES, getEligibleBossPool, getEligibleEnemyPool } from '../src/data/enemies.js';
import { createPlatform } from '../src/ecs/components/PlatformComponent.js';
import { spawnBoss, spawnEnemy } from '../src/factories/EnemyFactory.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { AiSystem } from '../src/ecs/systems/AiSystem.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { CollisionSystem } from '../src/ecs/systems/CollisionSystem.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { PlayerInputSystem } from '../src/ecs/systems/PlayerInputSystem.js';
import { ProjectileSystem } from '../src/ecs/systems/ProjectileSystem.js';

function createHrHarness(holdRight = false) {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });
  const input = {
    beginTick() {},
    isDown: (action) => (holdRight && action === 'moveRight'),
    justPressed: () => false,
    justReleased: () => false
  };

  const pis = new PlayerInputSystem(input, i18n);
  world.addSystem(pis);
  world.addSystem(new AiSystem(i18n));
  world.addSystem(new ProjectileSystem(NOC_ARENA, i18n));
  world.addSystem(new PhysicsSystem(NOC_ARENA));
  world.addSystem(new CollisionSystem());
  const combatSystem = new CombatSystem(bus, i18n, null);
  world.addSystem(combatSystem);

  const floorId = world.createEntity();
  world.addComponent(
    floorId,
    'platform',
    createPlatform({
      x: 0,
      y: NOC_ARENA.floorY,
      width: NOC_ARENA.width,
      height: 80,
      oneWay: false
    })
  );

  return { bus, i18n, world, combatSystem, pis };
}

test('hr_analyst is registered in ENEMIES pool, slows hero via Dinâmica de Grupo, and heals damaged allies', () => {
  assert.ok(getEligibleEnemyPool(1, ENEMIES).some((e) => e.id === 'hr_analyst'));

  const { world, combatSystem } = createHrHarness(true);
  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const hrId = spawnEnemy(world, 'hr_analyst', 620, NOC_ARENA.floorY, 1);
  const techId = spawnEnemy(world, 'field_tech', 700, NOC_ARENA.floorY, 1);

  const hHealth = world.getComponent(heroId, 'health');
  const hCombat = world.getComponent(heroId, 'combat');
  const hPhys = world.getComponent(heroId, 'physics');
  const tHealth = world.getComponent(techId, 'health');
  const hrAi = world.getComponent(hrId, 'ai');

  tHealth.current = 40;
  const startHeroHp = hHealth.current;

  // Measure normal run speed first before Dinâmica de Grupo hits
  world.update(1 / 60);
  const normalVx = Math.abs(hPhys.vx);
  assert.equal(hrAi.state, 'telegraph');

  for (let i = 0; i < 45; i++) {
    world.getComponent(heroId, 'transform').x = 520;
    world.update(1 / 60);
    if (hCombat.slowTimer > 0) break;
  }

  assert.ok(hHealth.current < startHeroHp, 'Dinâmica de Grupo should damage nearby hero');
  assert.ok(hCombat.slowTimer > 1.0, 'Dinâmica de Grupo must slow nearby hero');
  assert.equal(tHealth.current, 54, 'hr_analyst must heal nearby injured ally by +14 HP');

  world.update(1 / 60);
  const slowedVx = Math.abs(hPhys.vx);
  assert.ok(slowedVx < normalVx, `Slowed speed (${slowedVx}) must be lower than normal (${normalVx})`);

  combatSystem.destroy();
});

test('hr_manager (João Lopes) is registered in BOSSES pool and cycles hr_stamp, hr_meeting, and hr_summon', () => {
  assert.ok(getEligibleBossPool(1, BOSSES).some((b) => b.id === 'hr_manager'));

  const { world, combatSystem } = createHrHarness(false);
  const heroId = spawnHero(world, 'cledenir', 460, NOC_ARENA.floorY);
  const bossId = spawnBoss(world, 'hr_manager', 760, NOC_ARENA.floorY, 1);

  assert.ok(bossId !== null);
  const bSpr = world.getComponent(bossId, 'sprite');
  const bAi = world.getComponent(bossId, 'ai');
  const bHealth = world.getComponent(bossId, 'health');
  const bCombat = world.getComponent(bossId, 'combat');

  assert.equal(bAi.isBoss, true);
  assert.ok(bSpr.drawWidth >= 200);
  assert.ok(bHealth.max > 300);

  // Pattern 1: hr_stamp heavy hitbox
  world.update(1 / 60);
  assert.equal(bAi.state, 'telegraph');
  assert.equal(bAi.attackPattern, 'hr_stamp');
  for (let i = 0; i < 45; i++) world.update(1 / 60);
  assert.ok(bCombat.activeHitbox !== null || bAi.state === 'recover' || bAi.state === 'chase');

  // Pattern 2: hr_meeting launches 3 hr_memo projectiles that slow hero on impact
  for (let i = 0; i < 110 && bAi.attackPattern !== 'hr_meeting'; i++) {
    world.getComponent(heroId, 'transform').x = world.getComponent(bossId, 'transform').x - 240;
    world.update(1 / 60);
  }
  assert.equal(bAi.attackPattern, 'hr_meeting');

  let memosSpawned = 0;
  for (let i = 0; i < 60; i++) {
    world.update(1 / 60);
    const memos = world
      .query('projectile')
      .filter((pid) => world.getComponent(pid, 'projectile').kind === 'hr_memo');
    if (memos.length > 0) {
      memosSpawned = memos.length;
      break;
    }
  }
  assert.equal(memosSpawned, 3, 'Phase 1 hr_meeting must fire 3 hr_memo projectiles');

  // Pattern 3: hr_summon spawns hr_analyst backup
  for (let i = 0; i < 120 && bAi.attackPattern !== 'hr_summon'; i++) {
    world.getComponent(heroId, 'transform').x = world.getComponent(bossId, 'transform').x - 240;
    world.update(1 / 60);
  }
  assert.equal(bAi.attackPattern, 'hr_summon');

  for (let i = 0; i < 60; i++) {
    world.update(1 / 60);
    const analysts = world
      .query('ai')
      .filter((eid) => world.getComponent(eid, 'ai').archetype === 'hr_analyst');
    if (analysts.length > 0) break;
  }
  const spawnedAnalysts = world
    .query('ai')
    .filter((eid) => world.getComponent(eid, 'ai').archetype === 'hr_analyst');
  assert.ok(spawnedAnalysts.length >= 1, 'hr_summon must summon hr_analyst reinforcement');

  combatSystem.destroy();
});

test('hr_manager enters Phase 2 Enraged at <=50% HP and fires 5 slowing hr_memo cards', () => {
  const { bus, world, combatSystem } = createHrHarness(false);
  const heroId = spawnHero(world, 'cledenir', 460, NOC_ARENA.floorY);
  const bossId = spawnBoss(world, 'hr_manager', 760, NOC_ARENA.floorY, 1);
  const bAi = world.getComponent(bossId, 'ai');

  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: bossId,
    damage: 190,
    knockbackX: 0,
    knockbackY: 0,
    heavy: true
  });
  world.update(1 / 60);
  world.update(1 / 60);

  assert.equal(bAi.bossPhase, 2);
  assert.equal(bAi.enragedAnnounced, true);

  bAi.patternIndex = 1;
  bAi.state = 'chase';
  world.getComponent(heroId, 'transform').x = world.getComponent(bossId, 'transform').x - 240;
  world.update(1 / 60);
  assert.equal(bAi.attackPattern, 'hr_meeting');

  let phase2Memos = 0;
  for (let i = 0; i < 60; i++) {
    world.update(1 / 60);
    const memos = world
      .query('projectile')
      .filter((pid) => world.getComponent(pid, 'projectile').kind === 'hr_memo');
    if (memos.length > 0) {
      phase2Memos = memos.length;
      break;
    }
  }
  assert.equal(phase2Memos, 5, 'Phase 2 Enraged hr_meeting must fire 5 hr_memo projectiles');

  combatSystem.destroy();
});

test('hr_manager cycles through all 4 localized João Lopes battle speech bubbles', () => {
  const { i18n, world, combatSystem } = createHrHarness(false);
  spawnHero(world, 'cledenir', 450, NOC_ARENA.floorY);
  const bossId = spawnBoss(world, 'hr_manager', 850, NOC_ARENA.floorY, 1);
  const bAi = world.getComponent(bossId, 'ai');

  const expectedPhrases = new Set(
    BOSSES.hr_manager.tauntKeys.map((k) => i18n.t(k))
  );
  assert.equal(expectedPhrases.size, 4);

  const seenIndices = new Set();
  for (let i = 0; i < 1400; i++) {
    world.update(0.05);
    if (bAi.activeTauntTimer > 0 && bAi.activeTauntText) {
      assert.ok(expectedPhrases.has(bAi.activeTauntText));
      seenIndices.add(bAi.lastTauntIdx);
    }
    if (seenIndices.size >= 4) break;
  }

  assert.equal(seenIndices.size, 4, 'All 4 João Lopes speech bubble phrases must cycle in battle');
  combatSystem.destroy();
});
