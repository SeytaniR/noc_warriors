/**
 * @file EnemyFactory.js
 * @description Entity factory assembling NOC incident enemy entities from data tables.
 */

import { ENEMIES } from '../data/enemies.js';
import { createTransform } from '../ecs/components/TransformComponent.js';
import { createPhysics } from '../ecs/components/PhysicsComponent.js';
import { createCollider } from '../ecs/components/ColliderComponent.js';
import { createHealth } from '../ecs/components/HealthComponent.js';
import { createCombat } from '../ecs/components/CombatComponent.js';
import { createSprite } from '../ecs/components/SpriteComponent.js';
import { createAi } from '../ecs/components/AiComponent.js';

/**
 * Spawn an enemy entity into the given ECS World with optional wave scaling.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {string} archetype - Enemy key ('botnet_ddos' | 'switch_loop').
 * @param {number} x - Spawn X coordinate.
 * @param {number} y - Spawn Y coordinate.
 * @param {number} [wave=1] - Current wave number for gentle HP scaling.
 * @returns {number} Newly created enemy entity ID.
 */
export function spawnEnemy(world, archetype, x, y, wave = 1) {
  const cfg = ENEMIES[archetype] ?? ENEMIES.botnet_ddos;
  // Scale HP gently (+12% per wave after Wave 1) so late waves feel heroic yet fair
  const hpScale = 1 + Math.max(0, wave - 1) * 0.12;
  const maxHp = Math.round(cfg.maxHp * hpScale);
  const id = world.createEntity();

  world.addComponent(id, 'transform', createTransform({ x, y, facing: -1 }));
  world.addComponent(id, 'physics', createPhysics({ drag: 0.86 }));
  world.addComponent(
    id,
    'collider',
    createCollider({
      width: cfg.collider.width,
      height: cfg.collider.height,
      layer: 'enemy'
    })
  );
  world.addComponent(id, 'health', createHealth({ max: maxHp }));
  world.addComponent(
    id,
    'combat',
    createCombat({ team: 'enemy', baseDamage: cfg.damage })
  );
  world.addComponent(
    id,
    'sprite',
    createSprite({
      sheetKey: cfg.sheetKey,
      frame: 0,
      drawWidth: cfg.sprite.drawWidth,
      drawHeight: cfg.sprite.drawHeight
    })
  );
  world.addComponent(
    id,
    'ai',
    createAi({
      archetype: cfg.id,
      moveSpeed: cfg.moveSpeed,
      attackRange: cfg.attackRange,
      telegraphDuration: cfg.telegraphDuration,
      attackDuration: cfg.attackDuration,
      recoverDuration: cfg.recoverDuration,
      scoreValue: cfg.scoreValue
    })
  );

  return id;
}
