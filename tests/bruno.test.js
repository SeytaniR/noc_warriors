/**
 * @file bruno.test.js
 * @description Integration tests for Bruno (Albion Online Tier 8.4 parody):
 * Full-Loot passive bonus SLA + heal, Cursed Skull DoT application & ticking,
 * Build Versátil T8.4 heal + buff, Black Zone Gank dash-slice, and T8 Ox Stampede Ultimate.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { PlayerInputSystem } from '../src/ecs/systems/PlayerInputSystem.js';
import { ProjectileSystem } from '../src/ecs/systems/ProjectileSystem.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { CollisionSystem } from '../src/ecs/systems/CollisionSystem.js';
import { createPlatform } from '../src/ecs/components/PlatformComponent.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { HEROES } from '../src/data/heroes.js';
import { brunoSkills } from '../src/ecs/skills/brunoSkills.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';

function createBrunoWorld() {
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

test('Bruno Full-Loot passive heals HP and grants bonus SLA score on defeat', () => {
  const { bus, world, combatSystem } = createBrunoWorld();
  const heroId = spawnHero(world, 'bruno', 400, 660);
  const enemyId = spawnEnemy(world, 'field_tech', 460, 660, 1);

  const hHealth = world.getComponent(heroId, 'health');
  const hPc = world.getComponent(heroId, 'playerControl');
  hHealth.current = 100;

  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: enemyId,
    damage: 999,
    knockbackX: 200,
    knockbackY: -100,
    heavy: true
  });
  world.update(1 / 60);

  assert.equal(hHealth.current, 108, 'Full-Loot passive must heal +8 HP');
  assert.ok(hPc.score >= 215, 'Full-Loot passive must award +80 bonus SLA score');
  combatSystem.destroy();
});

test('Bruno Cursed Skull explodes, applies Curse DoT, and DoT ticks damage', () => {
  const { i18n, world, combatSystem } = createBrunoWorld();
  const heroId = spawnHero(world, 'bruno', 400, 660);
  const enemyId = spawnEnemy(world, 'field_tech', 520, 660, 1);

  const eHealth = world.getComponent(enemyId, 'health');
  const eCombat = world.getComponent(enemyId, 'combat');

  brunoSkills.castSkill1({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    combat: world.getComponent(heroId, 'combat'),
    cfg: HEROES.bruno,
    i18n
  });

  // Advance enough ticks for skull impact + first 0.75s Curse DoT tick
  for (let i = 0; i < 65; i++) world.update(1 / 60);

  assert.ok(eCombat.curseTimer > 0, 'Enemy should remain afflicted by Curse DoT');
  assert.ok(
    eHealth.current <= eHealth.max - 24 - 8,
    'Enemy should take initial skull damage plus Curse DoT tick'
  );
  combatSystem.destroy();
});

test('Bruno Build Versatil heals HP and Gank steals Fury while dashing through enemies', () => {
  const { i18n, world, combatSystem } = createBrunoWorld();
  const heroId = spawnHero(world, 'bruno', 400, 660);
  const enemyId = spawnEnemy(world, 'field_tech', 510, 660, 1);

  const hHealth = world.getComponent(heroId, 'health');
  const hCombat = world.getComponent(heroId, 'combat');
  const hTr = world.getComponent(heroId, 'transform');
  const hPh = world.getComponent(heroId, 'physics');
  hHealth.current = 90;

  brunoSkills.castSkill2({
    world,
    heroId,
    tr: hTr,
    health: hHealth,
    combat: hCombat,
    cfg: HEROES.bruno,
    i18n
  });
  assert.equal(hHealth.current, 90 + HEROES.bruno.skills.skill2.heal);
  assert.ok(hCombat.versatileBuffTimer > 0);

  const furyBefore = hCombat.fury;
  brunoSkills.castSkill3({
    world,
    heroId,
    tr: hTr,
    ph: hPh,
    health: hHealth,
    combat: hCombat,
    cfg: HEROES.bruno,
    i18n
  });
  world.update(1 / 60);

  assert.ok(hTr.x > 600, 'Gank should dash forward');
  assert.ok(hCombat.fury > furyBefore, 'Gank should steal Fury from struck enemy');
  combatSystem.destroy();
});

test('Bruno Ultimate A (Atropelo do Boi T8) spawns ox_t8 and tramples enemies across arena', () => {
  const { i18n, world, combatSystem } = createBrunoWorld();
  const heroId = spawnHero(world, 'bruno', 300, 660);
  const enemyId = spawnEnemy(world, 'field_tech', 520, 660, 1);

  const hCombat = world.getComponent(heroId, 'combat');
  const eHealth = world.getComponent(enemyId, 'health');
  hCombat.fury = 100;

  brunoSkills.activateUltimate({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    combat: hCombat,
    cfg: HEROES.bruno,
    i18n
  });

  assert.equal(hCombat.fury, 0);
  assert.equal(world.query('projectile').length, 1);
  assert.equal(world.getComponent(world.query('projectile')[0], 'projectile').kind, 'ox_t8');

  for (let i = 0; i < 65; i++) world.update(1 / 60);

  assert.ok(eHealth.current < eHealth.max, 'T8 Ox Stampede must trample enemies along the floor');
  combatSystem.destroy();
});

test('Bruno ranged mage basic combo shoots cursed_bolt/cursed_orb without melee hitbox and curses distant target', () => {
  const { i18n, world, combatSystem } = createBrunoWorld();
  const held = new Set(['attack']);
  const input = {
    beginTick() {},
    isDown: (a) => held.has(a),
    justPressed: () => false,
    justReleased: () => false
  };
  world.addSystem(new PlayerInputSystem(input, i18n));

  const heroId = spawnHero(world, 'bruno', 300, 660);
  const enemyId = spawnEnemy(world, 'field_tech', 640, 660, 1);
  const hCombat = world.getComponent(heroId, 'combat');
  const eHealth = world.getComponent(enemyId, 'health');
  const eCombat = world.getComponent(enemyId, 'combat');
  eHealth.max = 500;
  eHealth.current = 500;

  world.update(1 / 60);
  assert.equal(hCombat.activeHitbox, null, 'Bruno ranged mage basic attack must not use melee hitbox');
  const firstProjs = world.query('projectile');
  assert.equal(firstProjs.length, 1);
  assert.equal(world.getComponent(firstProjs[0], 'projectile').kind, 'cursed_bolt');

  let sawOrb = false;
  for (let i = 0; i < 65; i++) {
    world.update(1 / 60);
    for (const pid of world.query('projectile')) {
      if (world.getComponent(pid, 'projectile').kind === 'cursed_orb') {
        sawOrb = true;
      }
    }
  }

  assert.equal(sawOrb, true, 'Bruno 3rd ranged combo hit must fire cursed_orb');
  assert.ok(eHealth.current < 500, 'Bruno ranged projectiles must hit distant enemy 340px away');
  assert.ok(eCombat.curseTimer > 0, 'Bruno ranged projectiles must apply Curse DoT');
  combatSystem.destroy();
});
