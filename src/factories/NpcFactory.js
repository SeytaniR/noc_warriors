/**
 * @file NpcFactory.js
 * @description Entity factory spawning interactive in-map NPC mentors such as
 * Mestre Fernando with animated sprite rendering and proximity state.
 */

import { createTransform } from '../ecs/components/TransformComponent.js';
import { createSprite } from '../ecs/components/SpriteComponent.js';
import { createNpc } from '../ecs/components/NpcComponent.js';

/**
 * Internal shared builder for interactive in-map NPCs (omits physics/health/combat
 * so gravity and enemy hitboxes never interfere with the NPC).
 */
function spawnInteractiveNpc(world, { x, y, sheetKey, drawWidth, drawHeight, npcId, waveCleared }) {
  const id = world.createEntity();

  world.addComponent(id, 'transform', createTransform({ x, y, facing: 1 }));
  world.addComponent(
    id,
    'sprite',
    createSprite({
      sheetKey,
      frame: 0,
      drawWidth,
      drawHeight,
      opacity: 1
    })
  );
  world.addComponent(
    id,
    'npc',
    createNpc({
      npcId,
      waveCleared
    })
  );

  return id;
}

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
  return spawnInteractiveNpc(world, {
    x,
    y,
    sheetKey: 'fernando_sheet',
    drawWidth: 124,
    drawHeight: 148,
    npcId: 'fernando',
    waveCleared
  });
}

/**
 * Spawn Giuliano — O Mercador do Lock Down (Resident Evil Merchant parody NPC)
 * offering risk-reward supplement deals in place of Mestre Fernando.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {number} x - World X position on the arena floor.
 * @param {number} y - World floor Y position.
 * @param {number} [waveCleared=1] - Completed wave number for context.
 * @returns {number} Newly created NPC entity ID.
 */
export function spawnMerchantGiuliano(world, x, y, waveCleared = 1) {
  return spawnInteractiveNpc(world, {
    x,
    y,
    sheetKey: 'giuliano_sheet',
    drawWidth: 128,
    drawHeight: 152,
    npcId: 'giuliano',
    waveCleared
  });
}
