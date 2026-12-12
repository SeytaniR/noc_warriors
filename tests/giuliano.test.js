/**
 * @file giuliano.test.js
 * @description Integration tests for Giuliano — O Mercador do Lock Down (RE4 Merchant parody NPC):
 * random wave replacement after Wave 1, localized dialogue offers with decline flow,
 * and all 5 Lock Down risk-reward sacrifice deals including incoming damage multipliers.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { WaveSpawnerSystem } from '../src/ecs/systems/WaveSpawnerSystem.js';
import { NpcSystem } from '../src/ecs/systems/NpcSystem.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { HEROES } from '../src/data/heroes.js';
import { GIULIANO_OFFERS, GIULIANO_QUOTE_KEYS } from '../src/data/upgrades.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';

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

function createGiulianoHarness(waveOpts = {}) {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const input = createMockInput();
  const world = new World(bus, { arena: NOC_ARENA });

  const waveSystem = new WaveSpawnerSystem(NOC_ARENA, i18n, bus, {
    bossRegistry: {},
    giulianoChance: 1,
    giulianoMinWave: 2,
    rng: () => 0.1,
    ...waveOpts
  });
  const npcSystem = new NpcSystem(input, bus, i18n);
  const combatSystem = new CombatSystem(bus, i18n, null);

  world.addSystem(waveSystem).addSystem(npcSystem).addSystem(combatSystem);
  const heroId = spawnHero(world, 'cledenir', 400, NOC_ARENA.floorY);

  return { bus, i18n, input, world, waveSystem, npcSystem, combatSystem, heroId };
}

test('Wave 1 always spawns Fernando, while Wave 2 with giulianoChance=1 spawns Giuliano Merchant', () => {
  const { bus, waveSystem, npcSystem, combatSystem, world } = createGiulianoHarness();

  // Wave 1 cleared -> always Fernando
  waveSystem.wave = 1;
  waveSystem.spawnQueue = [];
  world.update(1 / 60);

  let npcId = world.query('npc')[0];
  assert.equal(world.getComponent(npcId, 'npc').npcId, 'fernando');

  // Dismiss Fernando cleanly to reach Wave 2
  world.destroyEntity(npcId);
  bus.emit('mentor:dismissed', { waveCleared: 1 });
  for (let i = 0; i < 60; i++) world.update(1 / 60);
  assert.equal(waveSystem.wave, 2);

  // Clear Wave 2 -> Giuliano spawns randomly
  waveSystem.spawnQueue = [];
  for (const eid of world.query('ai')) {
    world.destroyEntity(eid);
  }
  world.update(1 / 60);

  const npcs = world.query('npc', 'sprite', 'transform');
  assert.equal(npcs.length, 1);
  npcId = npcs[0];
  assert.equal(world.getComponent(npcId, 'npc').npcId, 'giuliano');
  assert.equal(world.getComponent(npcId, 'sprite').sheetKey, 'giuliano_sheet');

  npcSystem.destroy();
  waveSystem.destroy();
  combatSystem.destroy();
});

test('Interacting with Giuliano opens Lock Down deal modal and declining unlocks next wave untouched', () => {
  const { bus, input, waveSystem, npcSystem, combatSystem, world, heroId } =
    createGiulianoHarness();

  const dialogueEvents = [];
  bus.on('npc:openDialogue', (e) => dialogueEvents.push(e));

  waveSystem.wave = 2;
  waveSystem.mentorSpawnedForWave = 1;
  waveSystem.spawnQueue = [];
  world.update(1 / 60);

  const npcId = world.query('npc')[0];
  const nTr = world.getComponent(npcId, 'transform');
  const hTr = world.getComponent(heroId, 'transform');
  const hStats = world.getComponent(heroId, 'upgradeStats');
  const hHp = world.getComponent(heroId, 'health');

  hTr.x = nTr.x - 40;
  world.update(1 / 60);
  input.trigger('interact');
  world.update(1 / 60);

  assert.equal(dialogueEvents.length, 1);
  const dlg = dialogueEvents[0];
  assert.equal(dlg.npcId, 'giuliano');
  assert.equal(dlg.canDecline, true);
  assert.ok(GIULIANO_QUOTE_KEYS.includes(dlg.quoteKey));
  assert.equal(dlg.upgrades.length, 3);
  assert.ok(dlg.upgrades.every((u) => GIULIANO_OFFERS.some((o) => o.id === u.id)));

  // Decline deal -> zero stat changes & advances wave (0.65s vanish + 0.7s betweenWaveTimer = 1.35s -> ~95 ticks)
  bus.emit('mentor:selectUpgrade', { upgradeId: 'decline_deal' });
  for (let i = 0; i < 100; i++) world.update(1 / 60);

  assert.equal(hStats.level, 0);
  assert.equal(hHp.max, HEROES.cledenir.maxHp);
  assert.equal(world.query('npc').length, 0);
  assert.equal(waveSystem.wave, 3);

  npcSystem.destroy();
  waveSystem.destroy();
  combatSystem.destroy();
});

test('All 5 Lock Down offers apply high benefit + sacrifice rebound cleanly', () => {
  const { bus, world, npcSystem, waveSystem, combatSystem, heroId } = createGiulianoHarness();
  const h = world.getComponent(heroId, 'health');
  const c = world.getComponent(heroId, 'combat');
  const upg = world.getComponent(heroId, 'upgradeStats');

  // 1. Overdose: +55% Damage, -25% Max HP
  npcSystem._applyUpgradeToHero(world, heroId, 'lockdown_overdose');
  assert.ok(Math.abs(upg.damageMult - 1.55) < 1e-6);
  assert.equal(h.max, Math.round(HEROES.cledenir.maxHp * 0.75));

  // 2. Taquicardia: -35% cooldown, +25% speed, +25% incoming damage taken
  npcSystem._applyUpgradeToHero(world, heroId, 'lockdown_taquicardia');
  assert.ok(upg.cooldownMult < 0.7);
  assert.ok(upg.speedMult > 1.24);
  assert.ok(Math.abs(upg.damageTakenMult - 1.25) < 1e-6);

  // Verify incoming enemy damage is amplified by damageTakenMult in CombatSystem
  const enemyId = spawnEnemy(world, 'field_tech', 430, NOC_ARENA.floorY, 1);
  const hpBefore = h.current;
  bus.emit('combat:applyDirectHit', {
    attackerId: enemyId,
    targetId: heroId,
    damage: 20,
    knockbackX: -50,
    knockbackY: -20,
    heavy: false
  });
  world.update(1 / 60);
  assert.equal(hpBefore - h.current, 25, 'damageTakenMult 1.25 should turn 20 into 25 damage');
  h.invulnTimer = 0;

  // 3. Gemini: +40% crit, +50 fury, -35% current HP (safe clamp >= 10) & -1 shield if any
  upg.shieldCharges = 1;
  const currentBeforeGemini = h.current;
  npcSystem._applyUpgradeToHero(world, heroId, 'lockdown_gemini');
  assert.ok(upg.critChance >= 0.4);
  assert.ok(c.fury >= 50);
  assert.equal(upg.shieldCharges, 0);
  assert.equal(h.current, Math.max(10, Math.round(currentBeforeGemini * 0.65)));

  // 4. Generetico: Full HP + 2 shields + 25% speed, -18% Damage
  const dmgBeforeGen = upg.damageMult;
  npcSystem._applyUpgradeToHero(world, heroId, 'lockdown_generetico');
  assert.equal(h.current, h.max);
  assert.equal(upg.shieldCharges, 2);
  assert.ok(Math.abs(upg.damageMult - (dmgBeforeGen - 0.18)) < 1e-4);

  // 5. Madrugada: +45% dmg, 100% fury, -20% speed, -20 max HP
  const maxBeforeMad = h.max;
  npcSystem._applyUpgradeToHero(world, heroId, 'lockdown_madrugada');
  assert.equal(c.fury, c.maxFury);
  assert.equal(h.max, Math.max(40, maxBeforeMad - 20));
  assert.equal(upg.collected.length, 5);

  npcSystem.destroy();
  waveSystem.destroy();
  combatSystem.destroy();
});
