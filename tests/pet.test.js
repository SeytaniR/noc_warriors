/**
 * @file pet.test.js
 * @description Integration tests for NOC Intern Pets (Gilbert & João),
 * off-map energy-drink delivery lifecycle, HP heal vs temporary damage buff,
 * and removal of automatic wave-clear self-healing.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { PetSystem } from '../src/ecs/systems/PetSystem.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { PlayerInputSystem } from '../src/ecs/systems/PlayerInputSystem.js';
import { WaveSpawnerSystem } from '../src/ecs/systems/WaveSpawnerSystem.js';
import { NpcSystem } from '../src/ecs/systems/NpcSystem.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { PETS } from '../src/data/pets.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';
import { spawnPet } from '../src/factories/PetFactory.js';

function createMockInput() {
  return {
    beginTick() {},
    isDown: () => false,
    justPressed: () => false,
    justReleased: () => false
  };
}

test('Joao pet runs off-map, returns with energy drink, heals hero, and loops cleanly', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });
  const petSystem = new PetSystem(NOC_ARENA, i18n, bus);
  world.addSystem(petSystem);

  const sfxEvents = [];
  bus.on('sfx:petRun', () => sfxEvents.push('run'));
  bus.on('sfx:petDeliver', () => sfxEvents.push('deliver'));

  const heroId = spawnHero(world, 'cledenir', 1420, NOC_ARENA.floorY);
  const heroHealth = world.getComponent(heroId, 'health');
  heroHealth.current = 80;

  const petId = spawnPet(world, 'joao', heroId, 1340, NOC_ARENA.floorY);
  const pet = world.getComponent(petId, 'pet');
  const sprite = world.getComponent(petId, 'sprite');

  assert.equal(pet.state, 'leaving');

  // Step until Joao runs off the nearest boundary into 'away'
  for (let i = 0; i < 360 && pet.state === 'leaving'; i++) {
    world.update(1 / 60);
  }
  assert.equal(pet.state, 'away', 'Joao should exit arena into away state');
  assert.equal(sprite.opacity, 0, 'Pet should be invisible while away');
  assert.ok(sfxEvents.includes('run'), 'Leaving should emit sfx:petRun');

  // Step through away duration until Joao returns with energy drink (frame 2)
  const awayTicks = Math.ceil(PETS.joao.awayDuration * 60) + 5;
  for (let i = 0; i < awayTicks && pet.state === 'away'; i++) {
    world.update(1 / 60);
  }
  assert.equal(pet.state, 'returning');
  assert.equal(sprite.frame, 2, 'Returning pose must use frame 2 (carrying drink)');
  assert.equal(sprite.opacity, 1);

  // Step until Joao reaches the hero and delivers the energy drink (frame 3)
  for (let i = 0; i < 360 && pet.state === 'returning'; i++) {
    world.update(1 / 60);
  }
  assert.equal(pet.state, 'delivering');
  assert.equal(sprite.frame, 3, 'Delivering pose must use frame 3');
  assert.equal(
    heroHealth.current,
    80 + PETS.joao.healAmount,
    'Joao energy drink must heal hero HP'
  );
  assert.ok(sfxEvents.includes('deliver'), 'Delivery should emit sfx:petDeliver');

  // Step past delivery pose -> following -> cooldown expiry -> leaving again
  const followTicks = Math.ceil((PETS.joao.deliverDuration + PETS.joao.cooldownDuration) * 60) + 10;
  for (let i = 0; i < followTicks && pet.state !== 'leaving'; i++) {
    world.update(1 / 60);
  }
  assert.equal(pet.state, 'leaving', 'Pet should loop back to leaving after follow cooldown');
});

test('Gilbert pet energy drink grants temporary damage boost in CombatSystem and expires cleanly', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const input = createMockInput();
  const world = new World(bus, { arena: NOC_ARENA });
  const petSystem = new PetSystem(NOC_ARENA, i18n, bus);
  const pis = new PlayerInputSystem(input, i18n);
  const combatSystem = new CombatSystem(bus, i18n, null);

  world.addSystem(petSystem).addSystem(pis).addSystem(combatSystem);

  const heroId = spawnHero(world, 'cledenir', 840, NOC_ARENA.floorY);
  const heroCombat = world.getComponent(heroId, 'combat');
  const petId = spawnPet(world, 'gilbert', heroId, 760, NOC_ARENA.floorY);
  const pet = world.getComponent(petId, 'pet');

  // Fast-forward Gilbert right up to delivering right beside the hero
  pet.state = 'returning';
  const petTr = world.getComponent(petId, 'transform');
  petTr.x = 790;
  world.update(1 / 60);

  assert.equal(pet.state, 'delivering');
  assert.ok(heroCombat.petDamageBuffTimer > 7.5, 'Gilbert must grant 8s damage boost timer');
  assert.equal(heroCombat.petDamageBuffMult, PETS.gilbert.damageMult);

  // Deal a direct 20-damage hit while buff is active -> should scale to 27 (round(20 * 1.35))
  const enemyId = spawnEnemy(world, 'field_tech', 900, NOC_ARENA.floorY, 1);
  const enemyHealth = world.getComponent(enemyId, 'health');
  const hpBeforeBuffHit = enemyHealth.current;

  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: enemyId,
    damage: 20,
    knockbackX: 0,
    knockbackY: 0,
    heavy: false
  });
  world.update(1 / 60);
  assert.equal(
    hpBeforeBuffHit - enemyHealth.current,
    Math.round(20 * PETS.gilbert.damageMult),
    'Enemy should take boosted damage during Gilbert energy drink buff'
  );

  // Expire buff timer via PlayerInputSystem ticks and verify damage returns to base 20
  heroCombat.petDamageBuffTimer = 0.01;
  world.update(1 / 60);
  assert.equal(heroCombat.petDamageBuffTimer, 0);
  assert.equal(heroCombat.petDamageBuffMult, 1);

  const hpBeforeBaseHit = enemyHealth.current;
  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: enemyId,
    damage: 20,
    knockbackX: 0,
    knockbackY: 0,
    heavy: false
  });
  world.update(1 / 60);
  assert.equal(
    hpBeforeBaseHit - enemyHealth.current,
    20,
    'Damage should revert to unbuffed base once Gilbert buff expires'
  );

  combatSystem.destroy();
});

test('Clearing a wave does not automatically self-heal the hero', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const input = createMockInput();
  const world = new World(bus, { arena: NOC_ARENA });

  const waveSystem = new WaveSpawnerSystem(NOC_ARENA, i18n, bus);
  const npcSystem = new NpcSystem(input, bus, i18n);
  world.addSystem(waveSystem).addSystem(npcSystem);

  const heroId = spawnHero(world, 'cledenir', 400, NOC_ARENA.floorY);
  const heroHealth = world.getComponent(heroId, 'health');
  heroHealth.current = 75;

  waveSystem.wave = 1;
  waveSystem.spawnQueue = [];
  world.update(1 / 60);

  assert.equal(waveSystem.awaitingMentor, true);
  assert.equal(
    heroHealth.current,
    75,
    'Wave clear must NOT self-heal HP (healing is handled by Intern Pets or Mentor upgrades)'
  );

  npcSystem.destroy();
  waveSystem.destroy();
});

test('Intern pet assists hero with slow low-damage bonks while still leaving on errand schedule', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus, { arena: NOC_ARENA });
  const petSystem = new PetSystem(NOC_ARENA, i18n, bus);
  const combatSystem = new CombatSystem(bus, i18n, null);
  world.addSystem(petSystem).addSystem(combatSystem);

  const heroId = spawnHero(world, 'cledenir', 500, NOC_ARENA.floorY);
  const enemyId = spawnEnemy(world, 'field_tech', 640, NOC_ARENA.floorY, 1);
  const enemyHealth = world.getComponent(enemyId, 'health');
  const startHp = enemyHealth.current;

  const petId = spawnPet(world, 'gilbert', heroId, 520, NOC_ARENA.floorY);
  const pet = world.getComponent(petId, 'pet');
  pet.state = 'following';
  pet.timer = 1.6;

  // Step until Gilbert trots to the Field Technician and delivers one low-damage bonk
  for (let i = 0; i < 45; i++) world.update(1 / 60);

  assert.equal(
    startHp - enemyHealth.current,
    PETS.gilbert.attackDamage,
    'Gilbert should deal low helper damage to nearby enemy'
  );

  // Immediately stepping another 0.4s must NOT trigger a second bonk due to slow attackCooldown (2.1s)
  for (let i = 0; i < 24; i++) world.update(1 / 60);
  assert.equal(
    startHp - enemyHealth.current,
    PETS.gilbert.attackDamage,
    'Slow attack cooldown must prevent rapid pet spam hits'
  );

  // Finish the remaining following timer -> pet must still break off to fetch energy drinks
  for (let i = 0; i < 40; i++) world.update(1 / 60);
  assert.equal(pet.state, 'leaving', 'Pet must still transition to leaving on errand schedule');

  combatSystem.destroy();
});
