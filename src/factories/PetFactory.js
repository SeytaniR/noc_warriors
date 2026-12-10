/**
 * @file PetFactory.js
 * @description Pure ECS factory spawning an Intern Pet companion entity.
 * Deliberately omits `physics`, `health`, and `combat` so gravity and enemy
 * hitboxes do not interfere with the pet's off-map errand and delivery loop.
 */

import { PETS, DEFAULT_PET_ID } from '../data/pets.js';
import { createTransform } from '../ecs/components/TransformComponent.js';
import { createSprite } from '../ecs/components/SpriteComponent.js';
import { createPet } from '../ecs/components/PetComponent.js';

/**
 * Spawn an Intern Pet companion in the arena.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {string} petId - Pet identifier (`'gilbert'` | `'joao'`).
 * @param {number} ownerId - Hero entity ID.
 * @param {number} x - Initial world X coordinate.
 * @param {number} y - Arena floor Y coordinate.
 * @returns {number} Created pet entity ID.
 */
export function spawnPet(world, petId, ownerId, x, y) {
  const cfg = PETS[petId] ?? PETS[DEFAULT_PET_ID];
  const exitDir = x < 840 ? -1 : 1;
  const id = world.createEntity();

  world.addComponent(id, 'transform', createTransform({ x, y, facing: exitDir }));
  world.addComponent(
    id,
    'sprite',
    createSprite({
      sheetKey: cfg.sheetKey,
      frame: 1,
      drawWidth: cfg.drawWidth,
      drawHeight: cfg.drawHeight,
      opacity: 1
    })
  );
  world.addComponent(
    id,
    'pet',
    createPet({
      petId: cfg.id,
      ownerId,
      state: 'leaving',
      exitDir,
      timer: 0
    })
  );

  return id;
}
