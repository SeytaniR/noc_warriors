/**
 * @file EnemyFactory.js
 * @description Entity factory assembling NOC incident enemy and end-of-stage boss
 * entities from data tables with procedural stage difficulty scaling.
 */

import { BOSSES, ENEMIES, EVENT_ENEMIES } from '../data/enemies.js';
import { computeStageDifficulty } from '../data/stages.js';
import { createTransform } from '../ecs/components/TransformComponent.js';
import { createPhysics } from '../ecs/components/PhysicsComponent.js';
import { createCollider } from '../ecs/components/ColliderComponent.js';
import { createHealth } from '../ecs/components/HealthComponent.js';
import { createCombat } from '../ecs/components/CombatComponent.js';
import { createSprite } from '../ecs/components/SpriteComponent.js';
import { createAi } from '../ecs/components/AiComponent.js';

/**
 * Shared ECS assembly helper for regular enemies and end-of-stage bosses.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {object} cfg - Enemy or boss configuration entry.
 * @param {number} x - Spawn X coordinate.
 * @param {number} y - Spawn Y coordinate.
 * @param {number | import('../data/stages.js').StageDifficulty} [stageOrDifficulty=1] - Stage number or precomputed difficulty object.
 * @param {boolean} [isBossOverride=false] - Force boss flag when spawned via `spawnBoss`.
 * @returns {number} Newly created entity ID.
 */
function assembleHostileEntity(
  world,
  cfg,
  x,
  y,
  stageOrDifficulty = 1,
  isBossOverride = false
) {
  const diff =
    typeof stageOrDifficulty === 'number'
      ? computeStageDifficulty(stageOrDifficulty)
      : stageOrDifficulty ?? computeStageDifficulty(1);

  const maxHp = Math.max(1, Math.round(cfg.maxHp * (diff.hpMult ?? 1)));
  const damage = Math.max(1, Math.round(cfg.damage * (diff.damageMult ?? 1)));
  const moveSpeed = Math.max(40, Math.round(cfg.moveSpeed * (diff.speedMult ?? 1)));
  const telegraphDuration = Number(
    (cfg.telegraphDuration * (diff.telegraphMult ?? 1)).toFixed(3)
  );
  const recoverDuration = Number(
    (cfg.recoverDuration * (diff.recoverMult ?? 1)).toFixed(3)
  );
  const scoreValue = Math.max(
    1,
    Math.round(cfg.scoreValue * (diff.scoreMult ?? 1))
  );
  const isBoss = Boolean(isBossOverride || cfg.isBoss);
  const isFlying = Boolean(cfg.flying);
  const spawnY = isFlying ? Math.min(y, 430) : y;

  const id = world.createEntity();

  world.addComponent(id, 'transform', createTransform({ x, y: spawnY, facing: -1 }));
  world.addComponent(
    id,
    'physics',
    createPhysics({
      drag: isFlying ? 0.90 : 0.86,
      gravityScale: isFlying ? 0 : 1
    })
  );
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
    createCombat({ team: 'enemy', baseDamage: damage })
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
      isBoss,
      moveSpeed,
      attackRange: cfg.attackRange,
      telegraphDuration,
      attackDuration: cfg.attackDuration,
      recoverDuration,
      scoreValue,
      tauntKeys: Array.isArray(cfg.tauntKeys) ? [...cfg.tauntKeys] : []
    })
  );

  return id;
}

/**
 * Spawn an enemy entity into the given ECS World with progressive stage scaling.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {string} archetype - Enemy key from `ENEMIES`.
 * @param {number} x - Spawn X coordinate.
 * @param {number} y - Spawn Y coordinate.
 * @param {number | import('../data/stages.js').StageDifficulty} [stageOrDifficulty=1] - Current stage number or difficulty snapshot.
 * @param {Record<string, object>} [registry=ENEMIES] - Enemy definition map.
 * @returns {number} Newly created enemy entity ID.
 */
export function spawnEnemy(
  world,
  archetype,
  x,
  y,
  stageOrDifficulty = 1,
  registry = ENEMIES
) {
  const cfg = registry[archetype] ?? ENEMIES[archetype] ?? ENEMIES.field_tech;
  return assembleHostileEntity(world, cfg, x, y, stageOrDifficulty, false);
}

/**
 * Spawn a special random-event enemy (such as the LP Internet Blue Goblin BGP thief).
 * Returns `null` if `archetype` is not registered.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {string} archetype - Event entity key from `EVENT_ENEMIES`.
 * @param {number} x - Spawn X coordinate.
 * @param {number} y - Spawn Y coordinate.
 * @param {number | import('../data/stages.js').StageDifficulty} [stageOrDifficulty=1] - Current stage or difficulty.
 * @param {Record<string, object>} [registry=EVENT_ENEMIES] - Event registry.
 * @returns {number | null} Newly created entity ID or null.
 */
export function spawnEventEnemy(
  world,
  archetype,
  x,
  y,
  stageOrDifficulty = 1,
  registry = EVENT_ENEMIES
) {
  const cfg = registry?.[archetype];
  if (!cfg) return null;
  const id = assembleHostileEntity(world, cfg, x, y, stageOrDifficulty, false);
  const ai = world.getComponent(id, 'ai');
  if (ai) {
    ai.state = 'approach_bgp';
    ai.tauntTimer = 0.7;
  }
  return id;
}

/**
 * Spawn an end-of-stage Boss entity from `BOSSES` (or an injected boss registry).
 * Returns `null` safely if `bossId` is missing from the registry.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {string} bossId - Boss key from `BOSSES`.
 * @param {number} x - Spawn X coordinate.
 * @param {number} y - Spawn Y coordinate.
 * @param {number | import('../data/stages.js').StageDifficulty} [stageOrDifficulty=1] - Current stage number or difficulty snapshot.
 * @param {Record<string, import('../data/enemies.js').BossDefinition>} [bossRegistry=BOSSES] - Boss definition map.
 * @returns {number | null} Newly created boss entity ID, or null if unavailable.
 */
export function spawnBoss(
  world,
  bossId,
  x,
  y,
  stageOrDifficulty = 1,
  bossRegistry = BOSSES
) {
  const cfg = bossRegistry?.[bossId];
  if (!cfg) return null;
  return assembleHostileEntity(world, cfg, x, y, stageOrDifficulty, true);
}
