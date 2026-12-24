/**
 * @file controls_and_balance.test.js
 * @description Tests hero balance buffs (keeping Paulo unchanged), customizable
 * Desktop keybindings (rebind/swap/escape/reset/persistence + InputManager integration),
 * and per-layout Mobile/Desktop touch control position/scale customization.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EventBus } from '../src/core/EventBus.js';
import {
  CONTROLS_STORAGE_KEY,
  ControlsConfigManager,
  formatKeyLabel
} from '../src/core/ControlsConfigManager.js';
import { InputManager } from '../src/core/InputManager.js';
import { HEROES } from '../src/data/heroes.js';

function withMockStorage(fn) {
  const prevStorage = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  try {
    fn(store);
  } finally {
    globalThis.localStorage = prevStorage;
  }
}

test('All heroes except Paulo are buffed while Paulo stays completely unchanged', () => {
  // Paulo MUST remain untouched at exact baseline stats
  assert.equal(HEROES.paulo.maxHp, 145);
  assert.equal(HEROES.paulo.moveSpeed, 430);
  assert.equal(HEROES.paulo.baseDamage, 22);
  assert.equal(HEROES.paulo.skills.skill1.damage, 20);
  assert.equal(HEROES.paulo.skills.skill2.damage, 44);
  assert.equal(HEROES.paulo.skills.ultimate.damage, 68);

  // Other 4 heroes are buffed across HP, damage, speed, and skills
  for (const id of ['cledenir', 'thiago', 'filipe', 'bruno']) {
    const h = HEROES[id];
    assert.ok(h.maxHp >= 165, `${id} maxHp must be >= 165`);
    assert.ok(h.baseDamage >= 26, `${id} baseDamage must be >= 26`);
  }
  assert.equal(HEROES.bruno.rangedBasicAttack, true, 'Bruno must be flagged as ranged mage');
  assert.equal(HEROES.bruno.combo[0].projectileKind, 'cursed_bolt');
  assert.equal(HEROES.bruno.combo[2].projectileKind, 'cursed_orb');
});

test('ControlsConfigManager rebinds keys with conflict swap, rejects Escape, persists, and resets', () => {
  withMockStorage((store) => {
    const bus = new EventBus();
    const cfg = new ControlsConfigManager(bus);

    assert.equal(cfg.getPrimaryKey('attack'), 'KeyJ');
    assert.equal(cfg.getPrimaryKey('dash'), 'KeyQ');

    // Reject Escape so pause/cancel stays accessible
    assert.equal(cfg.rebindAction('attack', 'Escape'), false);
    assert.equal(cfg.getPrimaryKey('attack'), 'KeyJ');

    // Rebinding attack to KeyQ swaps KeyJ onto dash so neither action is left unbound
    assert.equal(cfg.rebindAction('attack', 'KeyQ'), true);
    assert.equal(cfg.getPrimaryKey('attack'), 'KeyQ');
    assert.equal(cfg.getPrimaryKey('dash'), 'KeyJ');
    assert.equal(formatKeyLabel('KeyQ'), 'Q');
    assert.ok(store.has(CONTROLS_STORAGE_KEY), 'Controls must persist to localStorage');

    // New instance reloads saved bindings cleanly
    const reloaded = new ControlsConfigManager(new EventBus());
    assert.equal(reloaded.getPrimaryKey('attack'), 'KeyQ');
    assert.equal(reloaded.getPrimaryKey('dash'), 'KeyJ');

    // Reset restores defaults
    reloaded.resetKeyBindings();
    assert.equal(reloaded.getPrimaryKey('attack'), 'KeyJ');
    assert.equal(reloaded.getPrimaryKey('dash'), 'KeyQ');
  });
});

test('InputManager honors custom rebound keys and suspends capture during listening', () => {
  withMockStorage(() => {
    const prevWindow = globalThis.window;
    globalThis.window = {
      addEventListener() {},
      removeEventListener() {}
    };

    try {
      const bus = new EventBus();
      const cfg = new ControlsConfigManager(bus);
      cfg.rebindAction('grapple', 'KeyG');

      const im = new InputManager(bus, cfg);
      im._handleKeyDown({ code: 'KeyG', repeat: false, preventDefault() {} });
      im.beginTick();
      assert.equal(im.justPressed('grapple'), true, 'Rebound KeyG must trigger grapple');

      im._handleKeyUp({ code: 'KeyG' });
      im.setCaptureSuspended(true);
      im._handleKeyDown({ code: 'KeyG', repeat: false, preventDefault() {} });
      im.beginTick();
      assert.equal(im.isDown('grapple'), false, 'Capture suspension must ignore key input');
      im.destroy();
    } finally {
      globalThis.window = prevWindow;
    }
  });
});

test('ControlsConfigManager clamps, persists, restores, and resets per-layout touch controls', () => {
  withMockStorage(() => {
    const bus = new EventBus();
    const cfg = new ControlsConfigManager(bus);

    const before = cfg.getTouchLayout('mobile-portrait');
    cfg.setTouchItem('mobile-portrait', 'attack', { dx: -24, dy: 12, scale: 9.0 });
    cfg.setTouchGlobalScale('mobile-portrait', 0.2);

    const after = cfg.getTouchLayout('mobile-portrait');
    assert.equal(after.items.attack.dx, -24);
    assert.equal(after.items.attack.dy, 12);
    assert.equal(after.items.attack.scale, 1.55, 'Item scale must clamp to max 1.55');
    assert.equal(after.globalScale, 0.7, 'Global scale must clamp to min 0.7');

    // Other layouts remain isolated
    assert.equal(cfg.getTouchLayout('mobile-landscape').items.attack.dx, 0);

    // Cancel rollback restores snapshot cleanly
    cfg.restoreTouchLayout('mobile-portrait', before);
    assert.equal(cfg.getTouchLayout('mobile-portrait').items.attack.dx, 0);
    assert.equal(cfg.getTouchLayout('mobile-portrait').globalScale, 1);

    // Reset clears customized state
    cfg.setTouchItem('mobile-landscape', 'jump', { dx: 30, dy: -15, scale: 1.25 });
    cfg.resetTouchLayout('mobile-landscape');
    assert.deepEqual(cfg.getTouchLayout('mobile-landscape').items.jump, { dx: 0, dy: 0, scale: 1 });
  });
});

test('Bruno T8 Ox animated sprite sheet exists and is non-empty', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const oxPath = path.join(root, 'assets', 'bruno_ox_sheet.png');
  const stat = fs.statSync(oxPath);
  assert.ok(stat.size > 10000, 'assets/bruno_ox_sheet.png must be a real packed PNG sprite sheet');
});
