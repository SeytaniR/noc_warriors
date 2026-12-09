/**
 * @file HeroFactory.js
 * @description Entity factory assembling playable NOC Warriors heroes from data tables.
 */

import { HEROES } from '../data/heroes.js';
import { createTransform } from '../ecs/components/TransformComponent.js';
import { createPhysics } from '../ecs/components/PhysicsComponent.js';
import { createCollider } from '../ecs/components/ColliderComponent.js';
import { createHealth } from '../ecs/components/HealthComponent.js';
import { createCombat } from '../ecs/components/CombatComponent.js';
import { createSprite } from '../ecs/components/SpriteComponent.js';
import { createPlayerControl } from '../ecs/components/PlayerControlComponent.js';
import { createCableChain } from '../ecs/components/CableChainComponent.js';
import { createUpgradeStats } from '../ecs/components/UpgradeStatsComponent.js';

/**
 * Spawn a playable hero entity into the given ECS World.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {string} [heroId='cledenir'] - Hero template key from `HEROES`.
 * @param {number} [x=840] - Initial spawn X.
 * @param {number} [y=660] - Initial spawn Y.
 * @returns {number} Newly created hero entity ID.
 */
export function spawnHero(world, heroId = 'cledenir', x = 840, y = 660) {
  const cfg = HEROES[heroId] ?? HEROES.cledenir;
  const id = world.createEntity();

  world.addComponent(id, 'transform', createTransform({ x, y, facing: 1 }));
  world.addComponent(id, 'physics', createPhysics({ drag: 0.84 }));
  world.addComponent(
    id,
    'collider',
    createCollider({
      width: cfg.collider.width,
      height: cfg.collider.height,
      layer: 'player'
    })
  );
  world.addComponent(id, 'health', createHealth({ max: cfg.maxHp }));
  world.addComponent(
    id,
    'combat',
    createCombat({ team: 'player', baseDamage: cfg.baseDamage })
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
    'playerControl',
    createPlayerControl({
      heroId: cfg.id,
      moveSpeed: cfg.moveSpeed,
      jumpVelocity: cfg.jumpVelocity
    })
  );

  if (cfg.hasCables) {
    world.addComponent(id, 'cableChain', createCableChain());
  }

  world.addComponent(id, 'upgradeStats', createUpgradeStats());

  return id;
}
