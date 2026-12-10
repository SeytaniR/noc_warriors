/**
 * @file mentor.test.js
 * @description Integration tests for Mestre Fernando (idle in-map NPC mentor),
 * proximity detection, dialogue opening, all 8 Knowledge Upgrades, Auto-Failover
 * shield absorption, mystical vanish, and next-wave unlocking.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { WaveSpawnerSystem } from '../src/ecs/systems/WaveSpawnerSystem.js';
import { NpcSystem } from '../src/ecs/systems/NpcSystem.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { PlayerInputSystem } from '../src/ecs/systems/PlayerInputSystem.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { HEROES } from '../src/data/heroes.js';
import { FERNANDO_QUOTE_KEYS, KNOWLEDGE_UPGRADES } from '../src/data/upgrades.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';

/** Minimal deterministic input stub for headless tests. */
function createMockInput() {
  const pressed = new Set();
  return {
    beginTick() {},
    isDown: () => false,
    justPressed: (action) => pressed.delete(action),
    justReleased: () => false,
    trigger(action) {
      pressed.add(action);
    }
  };
}

function createMentorHarness() {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const input = createMockInput();
  const world = new World(bus, { arena: NOC_ARENA });

  const waveSystem = new WaveSpawnerSystem(NOC_ARENA, i18n, bus, { bossRegistry: {} });
  const npcSystem = new NpcSystem(input, bus, i18n);
  const combatSystem = new CombatSystem(bus, i18n, null);

  world.addSystem(waveSystem).addSystem(npcSystem).addSystem(combatSystem);
  const heroId = spawnHero(world, 'cledenir', 400, NOC_ARENA.floorY);

  return { bus, i18n, input, world, waveSystem, npcSystem, combatSystem, heroId };
}

test('WaveSpawnerSystem summons idle Mestre Fernando after Wave 1 clears and pauses Wave 2', () => {
  const { waveSystem, npcSystem, combatSystem, world } = createMentorHarness();

  // Start Wave 1 cleanly
  for (let i = 0; i < 45; i++) world.update(1 / 60);
  assert.equal(waveSystem.wave, 1);

  // Clear queued + active enemies for Wave 1
  waveSystem.spawnQueue = [];
  for (const eid of world.query('ai')) {
    world.destroyEntity(eid);
  }

  world.update(1 / 60);

  assert.equal(waveSystem.awaitingMentor, true, 'Wave 2 must wait for Mestre Fernando');
  const npcs = world.query('npc', 'transform', 'sprite');
  assert.equal(npcs.length, 1, 'Exactly one Mestre Fernando NPC should spawn');
  const npc = world.getComponent(npcs[0], 'npc');
  assert.equal(npc.npcId, 'fernando');
  assert.equal(npc.state, 'idle');

  // Ensure Wave 2 does not start while awaitingMentor is true
  for (let i = 0; i < 120; i++) world.update(1 / 60);
  assert.equal(waveSystem.wave, 1);

  npcSystem.destroy();
  waveSystem.destroy();
  combatSystem.destroy();
});

test('Walking near Mestre Fernando emits npc:proximity, interacting opens dialogue, and vanish unlocks Wave 2', () => {
  const { bus, input, waveSystem, npcSystem, combatSystem, world, heroId } = createMentorHarness();

  const proximityEvents = [];
  const dialogueEvents = [];
  bus.on('npc:proximity', (e) => proximityEvents.push(e));
  bus.on('npc:openDialogue', (e) => dialogueEvents.push(e));

  // Fast-forward Wave 1 clear to spawn Fernando
  waveSystem.wave = 1;
  waveSystem.spawnQueue = [];
  world.update(1 / 60);

  const npcId = world.query('npc')[0];
  const npc = world.getComponent(npcId, 'npc');
  const nTr = world.getComponent(npcId, 'transform');
  const hTr = world.getComponent(heroId, 'transform');

  // Move hero far away -> out of range
  hTr.x = nTr.x > 600 ? 120 : 1500;
  world.update(1 / 60);
  assert.equal(npc.playerInRange, false);

  // Walk close to Mestre Fernando -> enters range & emits proximity true
  hTr.x = nTr.x - 60;
  world.update(1 / 60);
  assert.equal(npc.playerInRange, true);
  assert.ok(proximityEvents.some((e) => e.inRange === true));

  // Press interact -> opens dialogue with valid quote & 3 unique upgrades
  input.trigger('interact');
  world.update(1 / 60);
  assert.equal(npc.state, 'talking');
  assert.equal(dialogueEvents.length, 1);
  const dlg = dialogueEvents[0];
  assert.ok(FERNANDO_QUOTE_KEYS.includes(dlg.quoteKey));
  assert.equal(dlg.upgrades.length, 3);
  assert.equal(new Set(dlg.upgrades.map((u) => u.id)).size, 3);

  // Select upgrade -> Fernando enters vanishing, then vanishes & unlocks Wave 2
  bus.emit('mentor:selectUpgrade', { upgradeId: 'backbone_overclock' });
  world.update(1 / 60);
  assert.equal(npc.state, 'vanishing');

  for (let i = 0; i < 90; i++) world.update(1 / 60);
  assert.equal(world.query('npc').length, 0, 'Fernando entity must be destroyed after vanish');
  assert.equal(waveSystem.awaitingMentor, false);
  assert.equal(waveSystem.wave, 2, 'Wave 2 must start after Mestre Fernando vanishes');

  npcSystem.destroy();
  waveSystem.destroy();
  combatSystem.destroy();
});

test('All 8 Fernando Knowledge Upgrades mutate hero stats accurately and Auto-Failover blocks 1 hit', () => {
  const { bus, world, npcSystem, waveSystem, combatSystem, heroId } = createMentorHarness();
  const h = world.getComponent(heroId, 'health');
  const c = world.getComponent(heroId, 'combat');
  const upg = world.getComponent(heroId, 'upgradeStats');

  h.current = 40;
  for (const spec of KNOWLEDGE_UPGRADES) {
    npcSystem._applyUpgradeToHero(world, heroId, spec.id);
  }

  assert.equal(upg.level, 8);
  assert.equal(upg.collected.length, 8);
  assert.ok(Math.abs(upg.damageMult - 1.32) < 1e-6, 'Overclock + Cuca gives +32% damage');
  assert.equal(h.max, HEROES.cledenir.maxHp + 30, 'Redundant Link increases max HP by +30');
  assert.equal(h.current, h.max, 'Cuca restores full HP');
  assert.ok(upg.cooldownMult < 0.86, 'Low Latency reduces cooldown multiplier');
  assert.ok(upg.speedMult > 1.13, 'Fiber Turbo boosts speed');
  assert.ok(upg.critChance >= 0.18, 'Senior Cert grants crit chance');
  assert.ok(upg.furyGainMult >= 1.35 && c.fury >= 35, 'Shift Fury boosts gain + instant fury');
  assert.equal(upg.shieldCharges, 1, 'Auto-Failover grants +1 shield charge');

  // Spawn an enemy attacker and verify Auto-Failover absorbs the hit completely
  const enemyId = spawnEnemy(world, 'field_tech', 440, NOC_ARENA.floorY, 1);
  const hpBeforeHit = h.current;
  bus.emit('combat:applyDirectHit', {
    attackerId: enemyId,
    targetId: heroId,
    damage: 45,
    knockbackX: -120,
    knockbackY: -80,
    heavy: true
  });
  world.update(1 / 60);

  assert.equal(upg.shieldCharges, 0, 'Shield charge must be consumed');
  assert.equal(h.current, hpBeforeHit, 'Hero HP must remain intact when Auto-Failover absorbs hit');

  // Verify PlayerInputSystem applies speedMult & cooldownMult
  const input = createMockInput();
  const pis = new PlayerInputSystem(input, { t: (k) => k });
  input.trigger('dash');
  pis.update(world, 1 / 60);
  assert.ok(
    c.cooldowns.dash < HEROES.cledenir.skills.dash.cooldown,
    'Low Latency cooldown multiplier must scale skill cooldowns'
  );

  npcSystem.destroy();
  waveSystem.destroy();
  combatSystem.destroy();
});
