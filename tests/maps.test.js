/**
 * @file maps.test.js
 * @description Tests for the expanded 4-map pool (`MAP_POOL`), random map drafting
 * without consecutive repeats, deterministic Coop/PvP room map selection, and
 * atomic active-arena updates across `NocArenaScene` ECS systems.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAP_POOL,
  MAPS_BY_ID,
  NOC_ARENA,
  pickMapForRoomCode,
  pickRandomMap
} from '../src/data/arenaLayout.js';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { NocArenaScene } from '../src/scenes/NocArenaScene.js';

function createStubViewport() {
  return {
    width: 1280,
    height: 720,
    dpr: 1,
    getRecommendedZoom: () => 1
  };
}

function createStubAssets() {
  return { get: () => null };
}

function createStubInput() {
  return {
    beginTick() {},
    isDown: () => false,
    justPressed: () => false,
    justReleased: () => false
  };
}

test('MAP_POOL provides 4 distinct expanded arenas with valid spawns, platforms, and i18n keys', () => {
  assert.equal(MAP_POOL.length, 4);
  const ids = new Set(MAP_POOL.map((m) => m.id));
  assert.equal(ids.size, 4);

  const bus = new EventBus();
  for (const locale of ['pt-BR', 'en', 'es']) {
    const i18n = new I18nManager(bus, locale);
    for (const m of MAP_POOL) {
      assert.ok(m.width >= 2500, `${m.id} must be expanded >= 2500px wide`);
      assert.equal(m.floorY, 660, `${m.id} floorY stays 660 for physics consistency`);
      assert.ok(m.platforms.length >= 6, `${m.id} must include multi-tier platforms`);
      assert.ok(m.spawnPoints.length >= 6, `${m.id} must include distributed spawn points`);
      assert.notEqual(i18n.t(m.nameKey), m.nameKey);
      assert.notEqual(i18n.t(m.subtitleKey), m.subtitleKey);
    }
  }

  assert.equal(NOC_ARENA.id, 'noc_datacenter');
  assert.equal(MAPS_BY_ID.telecom_rooftop.theme, 'rooftop');
  assert.equal(MAPS_BY_ID.fiber_street.theme, 'street');
  assert.equal(MAPS_BY_ID.olt_substation.theme, 'substation');
});

test('pickRandomMap avoids consecutive repeats and covers all 4 maps across rolls', () => {
  const drafted = new Set();
  let last = 'noc_datacenter';
  const rngSteps = [0.05, 0.35, 0.68, 0.95, 0.15, 0.55, 0.85];

  for (const r of rngSteps) {
    const picked = pickRandomMap(last, () => r);
    assert.notEqual(picked.id, last, 'pickRandomMap must not repeat the previous map immediately');
    drafted.add(picked.id);
    last = picked.id;
  }

  assert.equal(drafted.size, 4, 'All 4 maps should be reachable via pickRandomMap');
});

test('pickMapForRoomCode deterministically assigns identical map for shared room code', () => {
  const m1 = pickMapForRoomCode('AB12');
  const m2 = pickMapForRoomCode('AB12');
  assert.equal(m1.id, m2.id);
  assert.ok(MAPS_BY_ID[m1.id]);
});

test('NocArenaScene.draftRandomMap updates shared activeArena reference across all systems', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const scene = new NocArenaScene({
    eventBus: bus,
    input: createStubInput(),
    assets: createStubAssets(),
    viewport: createStubViewport(),
    i18n,
    gameLoop: { triggerHitstop() {} }
  });

  scene.applyMap(MAPS_BY_ID.noc_datacenter);
  scene.draftRandomMap(() => 0.5);
  scene.reset();

  assert.notEqual(scene.activeArena.id, 'noc_datacenter');
  assert.equal(scene.waveSystem.arena, scene.activeArena);
  assert.equal(scene.lpEventSystem.arena, scene.activeArena);
  assert.equal(scene.petSystem.arena, scene.activeArena);
  assert.equal(scene.cameraSystem.arena, scene.activeArena);
  assert.equal(scene.renderSystem.arena, scene.activeArena);
  assert.equal(scene.world.resources.mapId, scene.activeArena.id);

  // Verify hero spawns cleanly centered on drafted map width
  const pTr = scene.world.getComponent(scene.heroId, 'transform');
  assert.equal(pTr.x, scene.activeArena.playerSpawn.x);

  scene.destroy();
});
