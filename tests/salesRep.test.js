/**
 * @file salesRep.test.js
 * @description Integration tests for the short-range Internet Sales Rep (`sales_rep`)
 * enemy archetype, verifying ranged telegraphing, `os_sheet` projectile damage
 * against heroes, short-range expiration, and mixed wave composition.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { CollisionSystem } from '../src/ecs/systems/CollisionSystem.js';
import { AiSystem } from '../src/ecs/systems/AiSystem.js';
import { ProjectileSystem } from '../src/ecs/systems/ProjectileSystem.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { WaveSpawnerSystem } from '../src/ecs/systems/WaveSpawnerSystem.js';
import { createPlatform } from '../src/ecs/components/PlatformComponent.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';

function createSalesRepWorld() {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus);
  world.addSystem(new PhysicsSystem(NOC_ARENA));
  world.addSystem(new CollisionSystem());
  world.addSystem(new AiSystem(i18n));
  world.addSystem(new ProjectileSystem(NOC_ARENA, i18n));
  const combatSystem = new CombatSystem(bus, i18n, null);
  world.addSystem(combatSystem);

  const floorId = world.createEntity();
  world.addComponent(
    floorId,
    'platform',
    createPlatform({ x: 0, y: NOC_ARENA.floorY, width: NOC_ARENA.width, height: 80, oneWay: false })
  );

  return { bus, i18n, world, combatSystem };
}

test('sales_rep enters short-range telegraph, throws O.S sheet projectile, and damages hero', () => {
  const { world, combatSystem } = createSalesRepWorld();
  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const salesId = spawnEnemy(world, 'sales_rep', 710, NOC_ARENA.floorY, 1);

  const heroHealth = world.getComponent(heroId, 'health');
  const startHp = heroHealth.current;
  const salesAi = world.getComponent(salesId, 'ai');

  // Step slightly to transition from chase into ranged telegraph (distance 210 <= 270)
  world.update(0.05);
  assert.equal(salesAi.state, 'telegraph');

  let launchedOsSheet = false;
  for (let i = 0; i < 60; i++) {
    world.update(1 / 60);
    const projectiles = world.query('projectile');
    for (const pid of projectiles) {
      const proj = world.getComponent(pid, 'projectile');
      if (proj.kind === 'os_sheet' && proj.team === 'enemy') {
        launchedOsSheet = true;
      }
    }
    if (heroHealth.current < startHp) break;
  }

  assert.ok(launchedOsSheet, 'Sales Rep should launch an os_sheet enemy projectile');
  assert.equal(heroHealth.current, startHp - 12, 'O.S sheet projectile should deal 12 damage on impact');
  combatSystem.destroy();
});

test('sales_rep O.S sheet projectile has short range and expires before crossing arena', () => {
  const { world, combatSystem } = createSalesRepWorld();
  // Place hero far away horizontally after spawning close? No, keep hero 240px away,
  // let Sales Rep launch, then teleport hero out of trajectory so we verify natural expiry.
  const heroId = spawnHero(world, 'thiago', 300, NOC_ARENA.floorY);
  const salesId = spawnEnemy(world, 'sales_rep', 540, NOC_ARENA.floorY, 1);

  const hTr = world.getComponent(heroId, 'transform');
  let spawnedPos = null;
  let despawnedAt = null;

  for (let i = 0; i < 40; i++) {
    world.update(1 / 60);
    const projs = world.query('projectile', 'transform');
    if (projs.length > 0 && !spawnedPos) {
      const ptr = world.getComponent(projs[0], 'transform');
      spawnedPos = ptr.x;
      // Move hero above trajectory so the O.S flies unimpeded to max range
      hTr.y = 140;
      world.getComponent(heroId, 'physics').gravityScale = 0;
    }
  }

  for (let i = 0; i < 55; i++) {
    const projs = world.query('projectile', 'transform');
    if (projs.length > 0) {
      despawnedAt = world.getComponent(projs[0], 'transform').x;
    }
    world.update(1 / 60);
  }

  assert.ok(spawnedPos !== null, 'O.S projectile should spawn');
  const travelDist = Math.abs(despawnedAt - spawnedPos);
  assert.ok(travelDist > 120 && travelDist < 360, `Expected short-range flight (got ${Math.round(travelDist)}px)`);
  assert.equal(world.query('projectile').length, 0, 'O.S sheet should expire cleanly after short range');
  combatSystem.destroy();
});

test('WaveSpawnerSystem mixes field_tech and sales_rep starting on Wave 1', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus);
  const spawner = new WaveSpawnerSystem(NOC_ARENA, i18n);
  world.addSystem(spawner);

  spawnHero(world, 'cledenir', 400, NOC_ARENA.floorY);
  // Advance past initial betweenWaveTimer (0.6s) so Wave 1 initializes & spawns
  for (let i = 0; i < 20; i++) {
    world.update(0.05);
  }

  const spawnedArchetypes = new Set(
    world.query('ai').map((eid) => world.getComponent(eid, 'ai').archetype)
  );
  const queuedArchetypes = new Set(spawner.spawnQueue);
  const allWave1 = new Set([...spawnedArchetypes, ...queuedArchetypes]);

  assert.ok(allWave1.has('field_tech'), 'Wave 1 must include field_tech');
  assert.ok(allWave1.has('sales_rep'), 'Wave 1 must include sales_rep');
});
