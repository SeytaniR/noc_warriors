/**
 * @file controls.test.js
 * @description Verifies intuitive battle controls: hold-to-combo, attack input
 * buffering, one-tap elevated platform drop-through, Digit1-4 / KeyR bindings,
 * and clickable HUD pulse actions.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { InputManager } from '../src/core/InputManager.js';
import { World } from '../src/ecs/World.js';
import { PlayerInputSystem } from '../src/ecs/systems/PlayerInputSystem.js';
import { NOC_ARENA } from '../src/data/arenaLayout.js';
import { spawnHero } from '../src/factories/HeroFactory.js';

function createStubInput() {
  const held = new Set();
  const pressed = new Set();
  return {
    beginTick() {},
    isDown: (a) => held.has(a),
    justPressed: (a) => pressed.delete(a),
    justReleased: () => false,
    hold(a) {
      held.add(a);
    },
    release(a) {
      held.delete(a);
    },
    tap(a) {
      pressed.add(a);
    }
  };
}

test('PlayerInputSystem supports hold-to-combo and attack input buffering', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const input = createStubInput();
  const world = new World(bus, { arena: NOC_ARENA });
  const pis = new PlayerInputSystem(input, i18n);
  world.addSystem(pis);

  const heroId = spawnHero(world, 'cledenir', 840, NOC_ARENA.floorY);
  const combat = world.getComponent(heroId, 'combat');
  const pc = world.getComponent(heroId, 'playerControl');

  // Hold attack -> first swing begins immediately
  input.hold('attack');
  world.update(1 / 60);
  assert.equal(combat.attackKind, 'combo_0');

  // Keep holding through combo_0 duration -> chains automatically into combo_1
  for (let i = 0; i < 16 && combat.attackKind === 'combo_0'; i++) {
    world.update(1 / 60);
  }
  assert.equal(combat.attackKind, 'combo_1', 'Holding attack must auto-chain next combo step');

  // Release hold, buffer a tap 0.08s before combo_1 ends -> should fire combo_2 automatically
  input.release('attack');
  combat.attackTimer = 0.06;
  input.tap('attack');
  world.update(1 / 60);
  assert.ok(pc.attackBufferTimer > 0, 'Early tap should buffer attack input');

  for (let i = 0; i < 6; i++) {
    world.update(1 / 60);
  }
  assert.equal(combat.attackKind, 'combo_2', 'Buffered attack must trigger combo_2 when ready');
});

test('One-tap down drops through elevated rack platforms but stays solid on floor', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const input = createStubInput();
  const world = new World(bus, { arena: NOC_ARENA });
  const pis = new PlayerInputSystem(input, i18n);
  world.addSystem(pis);

  const heroId = spawnHero(world, 'thiago', 340, 485);
  const tr = world.getComponent(heroId, 'transform');
  const ph = world.getComponent(heroId, 'physics');
  ph.grounded = true;

  // On elevated platform (y = 485 < floorY = 660): single tap 'down' drops through
  input.tap('down');
  world.update(1 / 60);
  assert.ok(ph.dropThroughTimer > 0, 'One-tap down on elevated platform must trigger drop-through');
  assert.equal(ph.grounded, false);

  // On solid floor (y = 660): single tap 'down' must NOT drop through floor
  tr.y = NOC_ARENA.floorY;
  ph.dropThroughTimer = 0;
  ph.grounded = true;
  input.tap('down');
  world.update(1 / 60);
  assert.equal(ph.dropThroughTimer, 0, 'Solid main floor must not drop through on tap down');
});

test('InputManager maps Digit1-4 and KeyR shortcuts and pulses HUD actions', () => {
  const prevWindow = globalThis.window;
  const listeners = new Map();
  globalThis.window = {
    addEventListener: (ev, fn) => listeners.set(ev, fn),
    removeEventListener: (ev) => listeners.delete(ev)
  };

  try {
    const bus = new EventBus();
    const im = new InputManager(bus);

    im._handleKeyDown({ code: 'Digit1', repeat: false, preventDefault() {} });
    im._handleKeyDown({ code: 'Digit2', repeat: false, preventDefault() {} });
    im._handleKeyDown({ code: 'Digit3', repeat: false, preventDefault() {} });
    im._handleKeyDown({ code: 'KeyR', repeat: false, preventDefault() {} });
    im.beginTick();

    assert.equal(im.justPressed('grapple'), true);
    assert.equal(im.justPressed('shock90v'), true);
    assert.equal(im.justPressed('holdMusic'), true);
    assert.equal(im.justPressed('sipFury'), true);

    im.pulseVirtualAction('dash', 40);
    im.beginTick();
    assert.equal(im.justPressed('dash'), true);

    im.destroy();
  } finally {
    globalThis.window = prevWindow;
  }
});
