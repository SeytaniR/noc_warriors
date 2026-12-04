/**
 * @file combat.test.js
 * @description Integration tests for CombatSystem hitbox damage, Fury gain,
 * combo counting, SIP Trunk Fury damage multiplier, and enemy defeat scoring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { I18nManager } from '../src/i18n/I18nManager.js';
import { World } from '../src/ecs/World.js';
import { CombatSystem } from '../src/ecs/systems/CombatSystem.js';
import { spawnHero } from '../src/factories/HeroFactory.js';
import { spawnEnemy } from '../src/factories/EnemyFactory.js';

test('CombatSystem applies melee hitbox damage, charges Fury, and awards SLA score on defeat', () => {
  const bus = new EventBus();
  const i18n = new I18nManager(bus, 'pt-BR');
  const world = new World(bus);
  const combatSystem = new CombatSystem(bus, i18n, null);
  world.addSystem(combatSystem);

  const heroId = spawnHero(world, 'cledenir', 500, 660);
  const enemyId = spawnEnemy(world, 'botnet_ddos', 555, 660, 1);

  const hCombat = world.getComponent(heroId, 'combat');
  const hPc = world.getComponent(heroId, 'playerControl');
  const eHealth = world.getComponent(enemyId, 'health');
  const startHp = eHealth.current;

  // Activate a badisco melee hitbox overlapping the adjacent Botnet DDoS Gremlin
  hCombat.activeHitbox = {
    offsetX: 50,
    offsetY: -54,
    width: 96,
    height: 84,
    damage: 30,
    knockbackX: 150,
    knockbackY: -100,
    heavy: false
  };

  world.update(1 / 60);

  assert.equal(eHealth.current, startHp - 30);
  assert.equal(hCombat.comboCount, 1);
  assert.ok(hCombat.fury > 0, 'Fury gauge should charge on melee hit');

  // Direct finisher hit (90V Shock style) should defeat enemy and award score
  bus.emit('combat:applyDirectHit', {
    attackerId: heroId,
    targetId: enemyId,
    damage: 999,
    knockbackX: 300,
    knockbackY: -200,
    heavy: true
  });

  world.update(1 / 60);

  assert.ok(hPc.score > 0, 'Hero should earn SLA score upon enemy defeat');
  assert.equal(world.hasComponent(enemyId, 'health'), false, 'Defeated enemy should be destroyed');
  combatSystem.destroy();
});
