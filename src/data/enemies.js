/**
 * @file enemies.js
 * @description Pure gameplay data & balancing table for NOC incident enemy archetypes.
 */

/**
 * Enemy definitions keyed by archetype ID.
 */
export const ENEMIES = {
  field_tech: {
    id: 'field_tech',
    sheetKey: 'field_tech_sheet',
    maxHp: 96,
    moveSpeed: 168,
    damage: 16,
    attackRange: 112,
    telegraphDuration: 0.44,
    attackDuration: 0.26,
    recoverDuration: 0.72,
    scoreValue: 180,
    collider: { width: 64, height: 112 },
    sprite: { drawWidth: 148, drawHeight: 148 }
  }
};
