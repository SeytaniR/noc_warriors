/**
 * @file ecs.test.js
 * @description Unit tests verifying pure ECS World entity CRUD, component queries,
 * safe deferred entity destruction, and EventBus pub/sub semantics.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../src/core/EventBus.js';
import { World } from '../src/ecs/World.js';
import { createTransform } from '../src/ecs/components/TransformComponent.js';
import { createPhysics } from '../src/ecs/components/PhysicsComponent.js';

test('EventBus dispatches payloads and supports clean unsubscription', () => {
  const bus = new EventBus();
  const received = [];
  const unsub = bus.on('combat:hit', (p) => received.push(p.damage));

  bus.emit('combat:hit', { damage: 24 });
  unsub();
  bus.emit('combat:hit', { damage: 40 });

  assert.deepEqual(received, [24]);
});

test('World creates entities, queries multi-component signatures, and flushes destroyed entities', () => {
  const bus = new EventBus();
  const world = new World(bus);

  const e1 = world.createEntity();
  world.addComponent(e1, 'transform', createTransform({ x: 100, y: 200 }));
  world.addComponent(e1, 'physics', createPhysics({ vx: 50 }));

  const e2 = world.createEntity();
  world.addComponent(e2, 'transform', createTransform({ x: 300, y: 200 }));

  assert.deepEqual(world.query('transform'), [e1, e2]);
  assert.deepEqual(world.query('transform', 'physics'), [e1]);

  // Destroy e1 and verify it is excluded immediately from queries and purged on flush
  world.destroyEntity(e1);
  assert.deepEqual(world.query('transform'), [e2]);

  world.flushDestroyed();
  assert.equal(world.hasComponent(e1, 'transform'), false);
});
