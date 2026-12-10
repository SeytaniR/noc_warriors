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
  },
  sales_rep: {
    id: 'sales_rep',
    sheetKey: 'sales_rep_sheet',
    maxHp: 68,
    moveSpeed: 185,
    damage: 12,
    attackRange: 270,
    ranged: true,
    projectileSpeed: 470,
    projectileLife: 0.68,
    telegraphDuration: 0.42,
    attackDuration: 0.24,
    recoverDuration: 0.95,
    scoreValue: 160,
    collider: { width: 54, height: 108 },
    sprite: { drawWidth: 142, drawHeight: 142 }
  }
};
