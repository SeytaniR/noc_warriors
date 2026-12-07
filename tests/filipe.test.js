/**
 * @file filipe.test.js
 * @description Integration tests for Filipe Cruz (Batman / Vibe Code parody):
 * 3-way Bot-arangue spread, autonomous AI Subagent drone targeting & laser fire,
 * Smoke Bomb / git revert blink & stun, and Bat-Signal /swarm Ultimate.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { AgentDroneSystem } from '../src/ecs/systems/AgentDroneSystem.js';
import { ProjectileSystem } from '../src/ecs/systems/ProjectileSystem.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { CollisionSystem } from '../src/ecs/systems/CollisionSystem.js';
import { createPlatform } from '../src/ecs/components/PlatformComponent.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { HEROES } from '../src/data/heroes.js';
import { filipeSkills } from '../src/ecs/skills/filipeSkills.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';

function createFilipeWorld() {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus);
  const droneSystem = new AgentDroneSystem();
  const projectileSystem = new ProjectileSystem(NOC_ARENA, i18n);
  const physicsSystem = new PhysicsSystem(NOC_ARENA);
  const collisionSystem = new CollisionSystem();
  const combatSystem = new CombatSystem(bus, i18n, null);

  const floorId = world.createEntity();
  world.addComponent(floorId, 'platform', createPlatform(NOC_ARENA.platforms[0]));

  world
    .addSystem(droneSystem)
    .addSystem(projectileSystem)
    .addSystem(physicsSystem)
    .addSystem(collisionSystem)
    .addSystem(combatSystem);

  return { bus, i18n, world, combatSystem };
}

test('Filipe Bot-arangue launches 3 spread batarangs that damage enemies', () => {
  const { i18n, world, combatSystem } = createFilipeWorld();
  const heroId = spawnHero(world, 'filipe', 400, 660);
  const enemyId = spawnEnemy(world, 'botnet_ddos', 520, 660, 1);
  const eHealth = world.getComponent(enemyId, 'health');
  const startHp = eHealth.current;

  filipeSkills.castSkill1({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    combat: world.getComponent(heroId, 'combat'),
    cfg: HEROES.filipe,
    i18n
  });

  assert.equal(world.query('projectile').length, 3, 'Should spawn 3 batarangs');

  for (let i = 0; i < 15; i++) world.update(1 / 60);

  assert.ok(eHealth.current < startHp, 'Center batarang should damage enemy');
  combatSystem.destroy();
});

test('Filipe AI Subagent orbits hero and auto-fires aimed lasers at enemies', () => {
  const { i18n, world, combatSystem } = createFilipeWorld();
  const heroId = spawnHero(world, 'filipe', 400, 660);
  const enemyId = spawnEnemy(world, 'switch_loop', 580, 660, 1);
  const eHealth = world.getComponent(enemyId, 'health');
  const startHp = eHealth.current;

  filipeSkills.castSkill2({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    combat: world.getComponent(heroId, 'combat'),
    cfg: HEROES.filipe,
    i18n
  });

  assert.equal(world.query('agentDrone').length, 1);

  for (let i = 0; i < 35; i++) world.update(1 / 60);

  assert.ok(eHealth.current < startHp, 'AI Subagent laser should damage nearby enemy');
  combatSystem.destroy();
});

test('Filipe Smoke Bomb (git revert) stuns nearby enemies, grants invuln, and blinks behind target', () => {
  const { i18n, world, combatSystem } = createFilipeWorld();
  const heroId = spawnHero(world, 'filipe', 400, 660);
  const enemyId = spawnEnemy(world, 'botnet_ddos', 500, 660, 1);

  const hTr = world.getComponent(heroId, 'transform');
  const hPh = world.getComponent(heroId, 'physics');
  const hHealth = world.getComponent(heroId, 'health');
  const hCombat = world.getComponent(heroId, 'combat');
  const eTr = world.getComponent(enemyId, 'transform');
  const eCombat = world.getComponent(enemyId, 'combat');

  eTr.facing = -1; // Enemy facing left toward Filipe

  filipeSkills.castSkill3({
    world,
    heroId,
    tr: hTr,
    ph: hPh,
    health: hHealth,
    combat: hCombat,
    cfg: HEROES.filipe,
    i18n
  });

  assert.ok(hHealth.invulnTimer > 0, 'Smoke Bomb must grant invulnerability frames');
  assert.ok(eCombat.stunTimer > 0, 'Smoke Bomb must stun nearby enemies');
  assert.ok(hTr.x > eTr.x, 'Filipe should blink behind the left-facing enemy');

  combatSystem.destroy();
});

test('Filipe Bat-Signal /swarm Ultimate deploys 3 AI swarm drones and blasts enemies', () => {
  const { i18n, world, combatSystem } = createFilipeWorld();
  const heroId = spawnHero(world, 'filipe', 500, 660);
  const enemyId = spawnEnemy(world, 'botnet_ddos', 650, 660, 1);

  const hCombat = world.getComponent(heroId, 'combat');
  const eHealth = world.getComponent(enemyId, 'health');
  hCombat.fury = 100;

  filipeSkills.activateUltimate({
    world,
    heroId,
    tr: world.getComponent(heroId, 'transform'),
    combat: hCombat,
    cfg: HEROES.filipe,
    i18n
  });

  world.update(1 / 60);

  assert.equal(hCombat.fury, 0);
  assert.equal(world.query('agentDrone').length, 3, 'Swarm Ultimate must deploy 3 AI drones');
  assert.ok(eHealth.current < eHealth.max, 'Swarm Ultimate must damage enemies in radius');

  combatSystem.destroy();
});
