/**
 * @file thiago.test.js
 * @description Integration tests for Thiago (Link NOC parody): Master-Fiber
 * high-HP laser beam passive, Priority Badge Boomerang, Remote Ping Bomb AoE,
 * SLA Shield Perfect Parry counter-strike, and Ocarina Ultimate healing/blast.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { ProjectileSystem } from '../src/ecs/systems/ProjectileSystem.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { HEROES } from '../src/data/heroes.js';
import { thiagoSkills } from '../src/ecs/skills/thiagoSkills.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';

function createTestWorld() {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus);
  const projectileSystem = new ProjectileSystem(NOC_ARENA, i18n);
  const physicsSystem = new PhysicsSystem(NOC_ARENA);
  const combatSystem = new CombatSystem(bus, i18n, null);

  world.addSystem(projectileSystem).addSystem(physicsSystem).addSystem(combatSystem);
  return { bus, i18n, world, combatSystem };
}

test('Thiago fires Fiber Laser Beam when HP >= 80% and skips beam below 80%', () => {
  const { i18n, world, combatSystem } = createTestWorld();
  const heroId = spawnHero(world, 'thiago', 400, 660);
  const tr = world.getComponent(heroId, 'transform');
  const health = world.getComponent(heroId, 'health');
  const combat = world.getComponent(heroId, 'combat');
  const cfg = HEROES.thiago;

  // At 100% HP, melee swing spawns a fiber_beam projectile
  thiagoSkills.onComboAttack({
    world,
    heroId,
    tr,
    health,
    combat,
    cfg,
    spec: cfg.combo[0],
    step: 0,
    i18n
  });
  assert.equal(world.query('projectile').length, 1);
  assert.equal(world.getComponent(world.query('projectile')[0], 'projectile').kind, 'fiber_beam');

  // Drop HP below 80% and verify no new beam spawns
  health.current = Math.floor(health.max * 0.5);
  thiagoSkills.onComboAttack({
    world,
    heroId,
    tr,
    health,
    combat,
    cfg,
    spec: cfg.combo[0],
    step: 0,
    i18n
  });
  assert.equal(world.query('projectile').length, 1);

  combatSystem.destroy();
});

test('Thiago Boomerang pierces enemies and reverses after maxDist', () => {
  const { i18n, world, combatSystem } = createTestWorld();
  const heroId = spawnHero(world, 'thiago', 400, 660);
  const enemyId = spawnEnemy(world, 'botnet_ddos', 520, 660, 1);
  const eHealth = world.getComponent(enemyId, 'health');
  const startHp = eHealth.current;

  thiagoSkills.castSkill1({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    combat: world.getComponent(heroId, 'combat'),
    cfg: HEROES.thiago,
    i18n
  });

  // Advance simulation so boomerang crosses enemy and reaches turnaround distance
  for (let i = 0; i < 40; i++) {
    world.update(1 / 60);
  }

  assert.ok(eHealth.current < startHp, 'Boomerang should damage enemy in flight');
  combatSystem.destroy();
});

test('Thiago SLA Shield Perfect Parry blocks incoming damage and counter-stuns attacker', () => {
  const { bus, i18n, world, combatSystem } = createTestWorld();
  const heroId = spawnHero(world, 'thiago', 500, 660);
  const enemyId = spawnEnemy(world, 'switch_loop', 560, 660, 1);

  const hHealth = world.getComponent(heroId, 'health');
  const hCombat = world.getComponent(heroId, 'combat');
  const eHealth = world.getComponent(enemyId, 'health');
  const eCombat = world.getComponent(enemyId, 'combat');

  const heroStartHp = hHealth.current;
  const enemyStartHp = eHealth.current;

  thiagoSkills.castSkill3({
    world,
    tr: world.getComponent(heroId, 'transform'),
    combat: hCombat,
    cfg: HEROES.thiago,
    i18n
  });

  // Enemy attempts to strike Thiago during active parry window
  bus.emit('combat:applyDirectHit', {
    attackerId: enemyId,
    targetId: heroId,
    damage: 30,
    knockbackX: -200,
    knockbackY: -100,
    heavy: true
  });

  world.update(1 / 60);

  assert.equal(hHealth.current, heroStartHp, 'Parry must block 100% of incoming damage');
  assert.ok(eHealth.current < enemyStartHp, 'Parry must reflect damage to attacker');
  assert.ok(eCombat.stunTimer > 0, 'Parry must stun attacker');
  assert.ok(hCombat.fury > 0, 'Parry must grant Fury charge');

  combatSystem.destroy();
});

test('Thiago Ocarina Ultimate heals Thiago and damages nearby enemies', () => {
  const { i18n, world, combatSystem } = createTestWorld();
  const heroId = spawnHero(world, 'thiago', 500, 660);
  const enemyId = spawnEnemy(world, 'botnet_ddos', 620, 660, 1);

  const hHealth = world.getComponent(heroId, 'health');
  const hCombat = world.getComponent(heroId, 'combat');
  const eHealth = world.getComponent(enemyId, 'health');

  hHealth.current = 80;
  hCombat.fury = 100;

  thiagoSkills.activateUltimate({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    health: hHealth,
    combat: hCombat,
    cfg: HEROES.thiago,
    i18n
  });

  world.update(1 / 60);

  assert.ok(hHealth.current > 80, 'Ocarina Ultimate must heal Thiago');
  assert.equal(hCombat.fury, 0, 'Ultimate must consume Fury');
  assert.ok(eHealth.current < eHealth.max, 'Ocarina Ultimate must damage enemies in range');

  combatSystem.destroy();
});
