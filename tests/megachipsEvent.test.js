/**
 * @file megachipsEvent.test.js
 * @description Integration tests for the random Cliente Megachips falling ping packet-loss event:
 * pausing regular waves, clearing mobs, oscillating ICMP ping packets with fluctuating latency,
 * catch reward + victory at <=25% loss, immediate defeat (>25% loss -> `megachips_lost`),
 * and mutual exclusion with the LP Internet BGP Heist event.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { WaveSpawnerSystem } from '../src/ecs/systems/WaveSpawnerSystem.js';
import { LpBgpEventSystem } from '../src/ecs/systems/LpBgpEventSystem.js';
import { MegachipsPingEventSystem } from '../src/ecs/systems/MegachipsPingEventSystem.js';
import { AiSystem } from '../src/ecs/systems/AiSystem.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { CollisionSystem } from '../src/ecs/systems/CollisionSystem.js';
import { AnimationSystem } from '../src/ecs/systems/AnimationSystem.js';
import { createPlatform } from '../src/ecs/components/PlatformComponent.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { spawnHero } from '../src/factories/HeroFactory.js';

function createMegachipsHarness(opts = {}, lpOpts = {}) {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });

  const waveSystem = new WaveSpawnerSystem(NOC_ARENA, i18n, bus, { bossRegistry: {} });
  const lpEventSystem = new LpBgpEventSystem(NOC_ARENA, waveSystem, i18n, bus, {
    rng: () => 0.0,
    ...lpOpts
  });
  const megachipsEventSystem = new MegachipsPingEventSystem(NOC_ARENA, waveSystem, i18n, bus, {
    rng: () => 0.1,
    ...opts
  });
  const aiSystem = new AiSystem(i18n);
  const combatSystem = new CombatSystem(bus, i18n, null);
  const physicsSystem = new PhysicsSystem(NOC_ARENA);
  const collisionSystem = new CollisionSystem();
  const animSystem = new AnimationSystem();

  world
    .addSystem(aiSystem)
    .addSystem(waveSystem)
    .addSystem(lpEventSystem)
    .addSystem(megachipsEventSystem)
    .addSystem(combatSystem)
    .addSystem(physicsSystem)
    .addSystem(collisionSystem)
    .addSystem(animSystem);

  const floorId = world.createEntity();
  world.addComponent(
    floorId,
    'platform',
    createPlatform({ x: 0, y: NOC_ARENA.floorY, width: NOC_ARENA.width, height: 120, oneWay: false, style: 'floor' })
  );

  const heroId = spawnHero(world, 'cledenir', 520, NOC_ARENA.floorY);
  return { bus, i18n, world, waveSystem, lpEventSystem, megachipsEventSystem, combatSystem, heroId };
}

test('Triggering Megachips Event pauses wave, stashes queue, clears mobs and sets 25% threshold', () => {
  const { world, waveSystem, megachipsEventSystem, combatSystem } = createMegachipsHarness();

  // Start Wave 1 with enemies present
  for (let i = 0; i < 45; i++) world.update(1 / 60);
  assert.equal(waveSystem.wave, 1);
  const stashedBefore = waveSystem.spawnQueue.length;

  megachipsEventSystem.triggerEvent(world);
  world.update(1 / 60);

  assert.equal(waveSystem.pausedByEvent, true, 'Wave spawner must pause during Megachips event');
  assert.equal(waveSystem.spawnQueue.length, 0, 'Wave queue must be stashed during event');
  assert.equal(megachipsEventSystem.savedQueue.length, stashedBefore);
  assert.equal(world.query('ai', 'health').length, 0, 'Active regular mobs must be cleared');
  assert.equal(megachipsEventSystem.state, 'active');
  assert.equal(megachipsEventSystem.maxAllowedLost, 5, '25% of 20 packets allows up to 5 lost');
  assert.equal(world.resources.megachipsEvent?.active, true);
  assert.equal(world.resources.megachipsEvent?.maxLossRatio, 0.25);

  waveSystem.destroy();
  combatSystem.destroy();
});

test('Catching oscillating ping packets awards SLA and finishes with victory bonus + wave resume', () => {
  const { bus, world, waveSystem, megachipsEventSystem, combatSystem, heroId } =
    createMegachipsHarness({ totalPackets: 4, spawnInterval: 0.2, minFallSpeed: 280, maxFallSpeed: 300 });

  const wonEvents = [];
  bus.on('megachipsEvent:won', (e) => wonEvents.push(e));

  for (let i = 0; i < 45; i++) world.update(1 / 60);
  const stashedBefore = waveSystem.spawnQueue.length;

  const pHp = world.getComponent(heroId, 'health');
  const pPc = world.getComponent(heroId, 'playerControl');
  const pTr = world.getComponent(heroId, 'transform');
  pHp.current = Math.max(10, pHp.max - 50);
  const hpBefore = pHp.current;
  const scoreBefore = pPc.score;

  megachipsEventSystem.triggerEvent(world);

  // Move hero directly under the first packet as it falls so we verify horizontal oscillation & latency jitter
  let sawJitter = false;
  let initialX = null;
  for (let i = 0; i < 360 && wonEvents.length === 0; i++) {
    if (megachipsEventSystem.packets.length > 0) {
      const pkt = megachipsEventSystem.packets[0];
      if (initialX === null) initialX = pkt.x;
      else if (Math.abs(pkt.x - initialX) > 1) sawJitter = true;
      pTr.x = pkt.x;
    }
    world.update(1 / 60);
  }

  assert.equal(sawJitter, true, 'Ping packets should oscillate horizontally while falling');
  assert.equal(wonEvents.length, 1, 'Resolving all packets with 0% loss must win the event');
  assert.equal(wonEvents[0].caught, 4);
  assert.equal(wonEvents[0].lost, 0);
  assert.equal(megachipsEventSystem.state, 'inactive');
  assert.equal(waveSystem.pausedByEvent, false);
  assert.equal(waveSystem.spawnQueue.length, stashedBefore);
  assert.equal(world.resources.megachipsEvent, null);
  assert.ok(pHp.current > hpBefore, 'Victory must restore hero HP');
  assert.equal(pPc.score, scoreBefore + 4 * 15 + 550, '4 caught packets (+15) + 550 victory bonus');

  waveSystem.destroy();
  combatSystem.destroy();
});

test('Exactly 25% packet loss still wins the Megachips ticket', () => {
  const { bus, world, waveSystem, megachipsEventSystem, combatSystem, heroId } =
    createMegachipsHarness({ totalPackets: 4, spawnInterval: 0.2, minFallSpeed: 320, maxFallSpeed: 320 });

  const wonEvents = [];
  const gameOvers = [];
  bus.on('megachipsEvent:won', (e) => wonEvents.push(e));
  bus.on('game:over', (e) => gameOvers.push(e));

  for (let i = 0; i < 45; i++) world.update(1 / 60);
  const pTr = world.getComponent(heroId, 'transform');

  megachipsEventSystem.triggerEvent(world);
  // Pre-record 1 lost packet (exactly 25% of 4), then catch the remaining 3
  megachipsEventSystem.spawnedCount = 1;
  megachipsEventSystem.lostCount = 1;

  for (let i = 0; i < 360 && wonEvents.length === 0 && gameOvers.length === 0; i++) {
    if (megachipsEventSystem.packets.length > 0) {
      pTr.x = megachipsEventSystem.packets[0].x;
    }
    world.update(1 / 60);
  }

  assert.equal(gameOvers.length, 0, '25% exact loss must NOT trigger defeat');
  assert.equal(wonEvents.length, 1, '25% exact loss must still allow victory');
  assert.equal(wonEvents[0].lost, 1);
  assert.equal(wonEvents[0].caught, 3);

  waveSystem.destroy();
  combatSystem.destroy();
});

test('Exceeding 25% packet loss immediately triggers defeat with reason megachips_lost', () => {
  const { bus, world, waveSystem, megachipsEventSystem, combatSystem, heroId } =
    createMegachipsHarness({ totalPackets: 4, spawnInterval: 0.12, minFallSpeed: 420, maxFallSpeed: 420 });

  const lostEvents = [];
  const gameOvers = [];
  bus.on('megachipsEvent:lost', (e) => lostEvents.push(e));
  bus.on('game:over', (e) => gameOvers.push(e));

  for (let i = 0; i < 45; i++) world.update(1 / 60);
  // Keep hero far off to the side so packets hit the floor
  const pTr = world.getComponent(heroId, 'transform');
  pTr.x = 60;

  megachipsEventSystem.triggerEvent(world);
  // Force packets to drop far from hero
  megachipsEventSystem.anchorX = 1800;

  for (let i = 0; i < 420 && gameOvers.length === 0; i++) {
    pTr.x = 60;
    world.update(1 / 60);
  }

  assert.equal(lostEvents.length, 1);
  assert.equal(gameOvers.length, 1);
  assert.equal(gameOvers[0].reason, 'megachips_lost');
  assert.ok(lostEvents[0].lost >= 2, 'More than 25% (2/4) lost triggers defeat');
  assert.equal(world.getComponent(heroId, 'health').dead, true);
  assert.equal(world.resources.megachipsEvent, null);
  assert.equal(waveSystem.pausedByEvent, false);

  waveSystem.destroy();
  combatSystem.destroy();
});

test('LP BGP event does not trigger while Megachips event is active (mutual exclusion)', () => {
  const { world, waveSystem, lpEventSystem, megachipsEventSystem, combatSystem } =
    createMegachipsHarness({ minWave: 2 }, { minWave: 2, eventChance: 1.0, triggerDelay: 0.1 });

  waveSystem.wave = 2;
  waveSystem.stagePhase = 'enemies';
  waveSystem.awaitingMentor = false;

  megachipsEventSystem.triggerEvent(world);
  assert.equal(world.resources.megachipsEvent?.active, true);

  for (let i = 0; i < 60; i++) {
    lpEventSystem.update(world, 1 / 60);
  }
  assert.equal(lpEventSystem.state, 'inactive', 'LP event must stay inactive during Megachips event');

  // Reverse check: Megachips must stay inactive while LP event resource is active
  megachipsEventSystem.reset(world);
  megachipsEventSystem.eventChance = 1.0;
  megachipsEventSystem.triggerDelay = 0.1;
  world.resources.lpEvent = { active: true };
  for (let i = 0; i < 60; i++) {
    megachipsEventSystem.update(world, 1 / 60);
  }
  assert.equal(
    megachipsEventSystem.state,
    'inactive',
    'Megachips event must stay inactive during LP event'
  );

  waveSystem.destroy();
  combatSystem.destroy();
});
