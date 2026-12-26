/**
 * @file cabelo.test.js
 * @description Integration tests for the "Bar do Cabelo (King Dog)" Upside Down
 * second-chance event: first lethal hit opens the portal once per campaign,
 * shuffled R$ 8,00 snacks cover all 3 outcomes, full heal & stomach ache slow work
 * accurately, food poisoning fires game:over, and second death ends the run normally.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { PlayerInputSystem } from '../src/ecs/systems/PlayerInputSystem.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import {
  CABELO_OUTCOMES,
  CABELO_STOMACH_ACHE_SPEED_MULT,
  applyCabeloOutcome,
  shuffleCabeloOutcomes
} from '../src/data/cabelo.js';

function createFakeInput(downSet = new Set()) {
  return {
    beginTick() {},
    isDown: (a) => downSet.has(a),
    justPressed: () => false,
    justReleased: () => false
  };
}

test('Bar do Cabelo assets (portrait, Upside Down King Dog BG, snack icon & 4 MP3 voices) exist', () => {
  const root = process.cwd();
  const requiredFiles = [
    'assets/cabelo_portrait.png',
    'assets/kingdog_upside_down.png',
    'assets/salgado_8reais.png',
    'assets/voices/cabelo_offer.mp3',
    'assets/voices/cabelo_full.mp3',
    'assets/voices/cabelo_sick.mp3',
    'assets/voices/cabelo_dead.mp3'
  ];
  for (const rel of requiredFiles) {
    const full = path.join(root, rel);
    assert.ok(fs.existsSync(full), `Missing asset: ${rel}`);
    assert.ok(fs.statSync(full).size > 2000, `Asset unexpectedly small: ${rel}`);
  }
});

test('shuffleCabeloOutcomes always produces exactly one of each outcome and distributes evenly', () => {
  const seeds = [() => 0.0, () => 0.49, () => 0.75, () => 0.99];
  for (const rng of seeds) {
    const shuffled = shuffleCabeloOutcomes(rng);
    assert.equal(shuffled.length, 3);
    assert.deepEqual([...shuffled].sort(), [...CABELO_OUTCOMES].sort());
  }

  // Statistical uniformity check across 3,000 runs (each slot should hold full_heal ~1/3 of the time)
  const fullHealCounts = [0, 0, 0];
  for (let i = 0; i < 3000; i++) {
    const shuffled = shuffleCabeloOutcomes();
    fullHealCounts[shuffled.indexOf('full_heal')] += 1;
  }
  for (const count of fullHealCounts) {
    assert.ok(count > 850 && count < 1150, `Slot distribution skewed: ${JSON.stringify(fullHealCounts)}`);
  }

  // Consecutive anti-repeat guarantee when avoidFullHealIndex is passed
  for (const avoid of [0, 1, 2]) {
    const next = shuffleCabeloOutcomes(() => 0.99, avoid);
    assert.notEqual(next.indexOf('full_heal'), avoid, 'Must not repeat full_heal on same slot');
  }
});

test('First lethal combat hit triggers Cabelo portal once; second death triggers game:over', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });
  world.resources.cabeloAvailable = true;

  const combatSystem = new CombatSystem(bus, i18n, null);
  world.addSystem(combatSystem);

  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const portals = [];
  const gameOvers = [];
  bus.on('cabelo:triggerPortal', (e) => portals.push(e));
  bus.on('game:over', (e) => gameOvers.push(e));

  // First fatal blow -> intercepted by Cabelo portal!
  bus.emit('combat:applyDirectHit', {
    attackerId: 9999,
    targetId: heroId,
    damage: 9999,
    knockbackX: 0,
    knockbackY: 0,
    heavy: true
  });
  world.update(1 / 60);

  assert.equal(portals.length, 1, 'First death must trigger Bar do Cabelo portal');
  assert.equal(gameOvers.length, 0, 'First death must NOT fire game:over yet');
  assert.equal(world.resources.cabeloAvailable, false, 'Event must consume its one-time flag');

  // Revive via full heal and suffer a second fatal blow -> straight to game:over!
  const h = world.getComponent(heroId, 'health');
  const c = world.getComponent(heroId, 'combat');
  applyCabeloOutcome('full_heal', h, c);
  h.invulnTimer = 0;

  bus.emit('combat:applyDirectHit', {
    attackerId: 9999,
    targetId: heroId,
    damage: 9999,
    knockbackX: 0,
    knockbackY: 0,
    heavy: true
  });
  world.update(1 / 60);

  assert.equal(portals.length, 1, 'Second death must NOT reopen Cabelo portal');
  assert.equal(gameOvers.length, 1, 'Second death must trigger game:over normally');
  combatSystem.destroy();
});

test('Cabelo outcomes apply 100% heal, 50% HP + slow stomach ache, and instant food poisoning', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });
  const inputSystem = new PlayerInputSystem(createFakeInput(new Set(['moveRight'])), i18n);
  world.addSystem(inputSystem);

  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const h = world.getComponent(heroId, 'health');
  const c = world.getComponent(heroId, 'combat');
  const ph = world.getComponent(heroId, 'physics');
  const pc = world.getComponent(heroId, 'playerControl');

  // 1) Full Heal
  h.current = 0;
  h.dead = true;
  const full = applyCabeloOutcome('full_heal', h, c);
  assert.equal(full.revived, true);
  assert.equal(h.dead, false);
  assert.equal(h.current, h.max);
  assert.equal(c.stomachAcheTimer, 0);

  // Measure normal move speed
  world.update(1 / 60);
  const normalSpeed = ph.vx;
  assert.ok(normalSpeed > 100);

  // 2) Stomach Ache: 50% HP + slower movement
  const sick = applyCabeloOutcome('stomach_ache', h, c);
  assert.equal(sick.revived, true);
  assert.equal(h.current, Math.round(h.max * 0.5));
  assert.ok(c.stomachAcheTimer > 15);
  world.update(1 / 60);
  const expectedSlow = pc.moveSpeed * CABELO_STOMACH_ACHE_SPEED_MULT;
  assert.ok(Math.abs(ph.vx - expectedSlow) < 1, 'Stomach ache must slow movement speed');

  // 3) Food Poisoning: instant death
  const dead = applyCabeloOutcome('food_poisoning', h, c);
  assert.equal(dead.revived, false);
  assert.equal(dead.reason, 'food_poisoning');
  assert.equal(h.dead, true);
  assert.equal(h.current, 0);
});
