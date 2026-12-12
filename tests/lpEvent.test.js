/**
 * @file lpEvent.test.js
 * @description Integration tests for the random LP Internet Blue Goblin BGP Heist event:
 * clearing regular waves, stealing center RL NET BGP, 30-second evasive chase with
 * 6 localized LP phrases, BGP recovery victory reward, and 30s timeout Game Over (`bgp_lost`).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { WaveSpawnerSystem } from '../src/ecs/systems/WaveSpawnerSystem.js';
import { LpBgpEventSystem } from '../src/ecs/systems/LpBgpEventSystem.js';
import { AiSystem } from '../src/ecs/systems/AiSystem.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { PhysicsSystem } from '../src/ecs/systems/PhysicsSystem.js';
import { AnimationSystem } from '../src/ecs/systems/AnimationSystem.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { EVENT_ENEMIES } from '../src/data/enemies.js';
import { spawnHero } from '../src/factories/HeroFactory.js';

function createLpEventHarness(opts = {}) {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });

  const waveSystem = new WaveSpawnerSystem(NOC_ARENA, i18n, bus, { bossRegistry: {} });
  const lpEventSystem = new LpBgpEventSystem(NOC_ARENA, waveSystem, i18n, bus, {
    rng: () => 0.1,
    ...opts
  });
  const aiSystem = new AiSystem(i18n);
  const combatSystem = new CombatSystem(bus, i18n, null);
  const physicsSystem = new PhysicsSystem(NOC_ARENA);
  const animSystem = new AnimationSystem();

  world
    .addSystem(aiSystem)
    .addSystem(waveSystem)
    .addSystem(lpEventSystem)
    .addSystem(combatSystem)
    .addSystem(physicsSystem)
    .addSystem(animSystem);

  const heroId = spawnHero(world, 'cledenir', 400, NOC_ARENA.floorY);
  return { bus, i18n, world, waveSystem, lpEventSystem, combatSystem, heroId };
}

test('Triggering LP Event pauses wave, clears regular mobs, spawns center BGP and LP Blue Goblin', () => {
  const { world, waveSystem, lpEventSystem, combatSystem } = createLpEventHarness();

  // Start Wave 1 with enemies present
  for (let i = 0; i < 45; i++) world.update(1 / 60);
  assert.equal(waveSystem.wave, 1);

  lpEventSystem.triggerEvent(world);
  world.update(1 / 60);

  assert.equal(waveSystem.pausedByEvent, true, 'Wave spawner must pause during LP event');
  assert.equal(waveSystem.spawnQueue.length, 0, 'Wave queue must be stashed while event runs');

  const activeEnemies = world.query('ai', 'health');
  assert.equal(activeEnemies.length, 1, 'Only LP Blue Goblin should exist on the map');
  const ai = world.getComponent(activeEnemies[0], 'ai');
  assert.equal(ai.archetype, 'lp_goblin');
  assert.equal(lpEventSystem.state, 'approaching');
  assert.equal(world.resources.lpEvent?.active, true);
  assert.equal(world.resources.lpEvent?.bgpX, NOC_ARENA.width * 0.5);

  waveSystem.destroy();
  combatSystem.destroy();
});

test('Goblin steals center BGP, cycles LP phrases, and recovers BGP cleanly when defeated in <30s', () => {
  const { bus, i18n, world, waveSystem, lpEventSystem, combatSystem, heroId } =
    createLpEventHarness();

  const wonEvents = [];
  bus.on('lpEvent:won', (e) => wonEvents.push(e));

  for (let i = 0; i < 45; i++) world.update(1 / 60);
  const stashedBefore = waveSystem.spawnQueue.length;
  lpEventSystem.triggerEvent(world);

  // Advance until goblin reaches center and steals BGP
  for (let i = 0; i < 180 && lpEventSystem.state === 'approaching'; i++) {
    world.update(1 / 60);
  }
  assert.equal(lpEventSystem.state, 'chasing');
  assert.equal(lpEventSystem.bgpStolen, true);
  assert.ok(lpEventSystem.timeLeft > 25 && lpEventSystem.timeLeft <= 30);

  // Verify Goblin speech bubble pops with one of the 6 exact LP phrases
  const gAi = world.getComponent(lpEventSystem.goblinId, 'ai');
  for (let i = 0; i < 60 && !gAi.activeTauntText; i++) world.update(1 / 60);
  const validPhrases = EVENT_ENEMIES.lp_goblin.tauntKeys.map((k) => i18n.t(k));
  assert.ok(validPhrases.includes(gAi.activeTauntText), 'Goblin must say localized LP taunt');

  // Hurt hero slightly so we verify BGP recovery heal + SLA score reward
  const pHp = world.getComponent(heroId, 'health');
  const pPc = world.getComponent(heroId, 'playerControl');
  pHp.current = Math.max(10, pHp.max - 40);
  const hpBefore = pHp.current;
  const scoreBefore = pPc.score;

  // Defeat LP Goblin cleanly before 30s runs out
  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: lpEventSystem.goblinId,
    damage: 9999,
    knockbackX: 80,
    knockbackY: -50,
    heavy: true
  });
  world.update(1 / 60);
  world.update(1 / 60);

  assert.equal(wonEvents.length, 1);
  assert.equal(lpEventSystem.state, 'inactive');
  assert.equal(waveSystem.pausedByEvent, false);
  assert.equal(world.resources.lpEvent, null);
  assert.equal(waveSystem.spawnQueue.length, stashedBefore);
  assert.ok(pHp.current > hpBefore, 'Defeating LP Goblin must restore hero HP');
  assert.ok(pPc.score >= scoreBefore + 500, 'Defeating LP Goblin must grant +500 BGP bonus');

  waveSystem.destroy();
  combatSystem.destroy();
});

test('If 30s countdown expires without killing LP Goblin, BGP is lost and game:over triggers', () => {
  const { bus, world, waveSystem, lpEventSystem, combatSystem, heroId } =
    createLpEventHarness({ chaseDuration: 1.5 });

  const gameOvers = [];
  bus.on('game:over', (e) => gameOvers.push(e));

  for (let i = 0; i < 45; i++) world.update(1 / 60);
  lpEventSystem.triggerEvent(world);

  // Reach chasing state then let timer expire completely
  for (let i = 0; i < 240 && gameOvers.length === 0; i++) {
    world.update(1 / 60);
  }

  assert.equal(gameOvers.length, 1);
  assert.equal(gameOvers[0].reason, 'bgp_lost');
  assert.equal(world.getComponent(heroId, 'health').dead, true);
  assert.equal(world.resources.lpEvent, null);

  waveSystem.destroy();
  combatSystem.destroy();
});
