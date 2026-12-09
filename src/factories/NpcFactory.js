/**
 * @file NpcFactory.js
 * @description Entity factory spawning interactive in-map NPC mentors such as
 * Mestre Fernando with animated sprite rendering and proximity state.
 */

import { createTransform } from '../ecs/components/TransformComponent.js';
import { createSprite } from '../ecs/components/SpriteComponent.js';
import { createNpc } from '../ecs/components/NpcComponent.js';

/**
 * Spawn Mestre Fernando in the arena in idle mentor state.
 * Deliberately omits `physics`, `health`, and `combat` so combat/gravity
 * systems never interfere with the NPC.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {number} x - World X position on the arena floor.
 * @param {number} y - World floor Y position.
 * @param {number} [waveCleared=1] - Completed wave number for context.
 * @returns {number} Newly created NPC entity ID.
 */
export function spawnMentorFernando(world, x, y, waveCleared = 1) {
  const id = world.createEntity();

  world.addComponent(id, 'transform', createTransform({ x, y, facing: 1 }));
  world.addComponent(
    id,
    'sprite',
    createSprite({
      sheetKey: 'fernando_sheet',
      frame: 0,
      drawWidth: 124,
      drawHeight: 148,
      opacity: 1
    })
  );
  world.addComponent(
    id,
    'npc',
    createNpc({
      npcId: 'fernando',
      waveCleared
    })
  );

  return id;
}
