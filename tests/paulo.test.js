/**
 * @file paulo.test.js
 * @description Integration tests for Paulo (O Jounin da OLT — Asuma Sarutobi parody):
 * Atenuação -30 dBm passive ash mark + slow, Fūton: Corte GPON twin piercing wind blades,
 * Katon: Fumaça na OLT cloud + 1.5x ignition detonation, Pausa pro Cigarro buff/stun,
 * and Ultimate B: Guardião da OLT (Mil Braços do GPON).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { ProjectileSystem } from '../src/ecs/systems/ProjectileSystem.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { CollisionSystem } from '../src/ecs/systems/CollisionSystem.js';
import { createPlatform } from '../src/ecs/components/PlatformComponent.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { HEROES } from '../src/data/heroes.js';
import { pauloSkills } from '../src/ecs/skills/pauloSkills.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';

function createPauloWorld() {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus);
  const floorId = world.createEntity();
  world.addComponent(floorId, 'platform', createPlatform(NOC_ARENA.platforms[0]));

  const projectileSystem = new ProjectileSystem(NOC_ARENA, i18n);
  const physicsSystem = new PhysicsSystem(NOC_ARENA);
  const collisionSystem = new CollisionSystem();
  const combatSystem = new CombatSystem(bus, i18n, null);

  world
    .addSystem(projectileSystem)
    .addSystem(physicsSystem)
    .addSystem(collisionSystem)
    .addSystem(combatSystem);

  return { bus, i18n, world, combatSystem };
}

test('Paulo Atenuacao -30 dBm passive applies ashMarkTimer and slowTimer on hit', () => {
  const { bus, world, combatSystem } = createPauloWorld();
  const heroId = spawnHero(world, 'paulo', 400, 660);
  const enemyId = spawnEnemy(world, 'switch_loop', 460, 660, 1);

  const eCombat = world.getComponent(enemyId, 'combat');

  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: enemyId,
    damage: 20,
    knockbackX: 120,
    knockbackY: -80,
    heavy: false
  });
  world.update(1 / 60);

  assert.ok(eCombat.ashMarkTimer > 4.0, 'Hit must apply Atenuação ash mark');
  assert.ok(eCombat.slowTimer > 1.0, 'Hit must apply GPON slow');
  combatSystem.destroy();
});

test('Paulo Skill 1 (Futon: Corte GPON) launches 2 piercing wind blades that hit lined enemies', () => {
  const { i18n, world, combatSystem } = createPauloWorld();
  const heroId = spawnHero(world, 'paulo', 300, 660);
  const e1 = spawnEnemy(world, 'switch_loop', 480, 660, 1);
  const e2 = spawnEnemy(world, 'switch_loop', 580, 660, 1);

  const h1 = world.getComponent(e1, 'health');
  const h2 = world.getComponent(e2, 'health');

  pauloSkills.castSkill1({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    combat: world.getComponent(heroId, 'combat'),
    cfg: HEROES.paulo,
    i18n
  });

  assert.equal(world.query('projectile').length, 2);

  for (let i = 0; i < 35; i++) world.update(1 / 60);

  assert.ok(h1.current <= h1.max - 40, 'Both piercing wind blades should hit first enemy');
  assert.ok(h2.current <= h2.max - 40, 'Wind blades must pierce to second enemy');
  combatSystem.destroy();
});

test('Paulo Skill 2 (Katon: Fumaca na OLT) marks/slows inside cloud and ignites for 1.5x damage', () => {
  const { i18n, world, combatSystem } = createPauloWorld();
  const heroId = spawnHero(world, 'paulo', 400, 660);
  const enemyId = spawnEnemy(world, 'switch_loop', 540, 660, 1);

  const eHealth = world.getComponent(enemyId, 'health');
  const eCombat = world.getComponent(enemyId, 'combat');

  pauloSkills.castSkill2({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    combat: world.getComponent(heroId, 'combat'),
    cfg: HEROES.paulo,
    i18n
  });

  // Step through ash cloud duration (~0.95s) until ignition
  for (let i = 0; i < 65; i++) world.update(1 / 60);

  assert.ok(eCombat.ashMarkTimer > 0, 'Cloud should mark enemy prior to blast');
  // 44 * 1.5 = 66 damage on ash-marked target
  assert.equal(eHealth.current, eHealth.max - 66);
  assert.equal(world.query('projectile').length, 0, 'Ash cloud should vanish after ignition');
  combatSystem.destroy();
});

test('Paulo Skill 3 (Pausa pro Cigarro) builds Fury, buffs reach, and Ultimate B summons Guardiao da OLT', () => {
  const { i18n, world, combatSystem } = createPauloWorld();
  const heroId = spawnHero(world, 'paulo', 400, 660);
  const enemyId = spawnEnemy(world, 'switch_loop', 500, 660, 1);

  const hHealth = world.getComponent(heroId, 'health');
  const hCombat = world.getComponent(heroId, 'combat');
  const eHealth = world.getComponent(enemyId, 'health');
  const eCombat = world.getComponent(enemyId, 'combat');

  pauloSkills.castSkill3({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    combat: hCombat,
    cfg: HEROES.paulo,
    i18n
  });
  world.update(1 / 60);

  assert.ok(hCombat.versatileBuffTimer > 4.0, 'Skill 3 must activate Hien extension buff');
  assert.ok(hCombat.fury >= HEROES.paulo.skills.skill3.furyGain);
  assert.ok(eCombat.stunTimer > 0, 'Smoke shockwave must stun adjacent enemy');

  // Test Ultimate B (Guardião da OLT)
  hHealth.current = 100;
  hCombat.fury = 100;
  pauloSkills.activateUltimate({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    health: hHealth,
    combat: hCombat,
    cfg: HEROES.paulo,
    i18n
  });
  world.update(1 / 60);

  assert.equal(hCombat.fury, 0);
  assert.equal(hHealth.current, 130, 'Ultimate B must heal +30 Signal HP');
  assert.ok(hCombat.guardianTimer > 1.5, 'Ultimate B must display Guardian silhouette');
  assert.ok(eHealth.current <= eHealth.max - 14 - 68, 'Ultimate B must deal heavy AoE damage');
  combatSystem.destroy();
});
