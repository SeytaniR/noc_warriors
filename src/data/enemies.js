/**
 * @file enemies.js
 * @description Pure gameplay data & balancing table for NOC incident enemy archetypes.
 */

/**
 * Enemy definitions keyed by archetype ID.
 */
export const ENEMIES = {
  botnet_ddos: {
    id: 'botnet_ddos',
    sheetKey: 'enemy_drone_sheet',
    maxHp: 64,
    moveSpeed: 215,
    damage: 12,
    attackRange: 84,
    telegraphDuration: 0.32,
    attackDuration: 0.22,
    recoverDuration: 0.55,
    scoreValue: 120,
    collider: { width: 52, height: 84 },
    sprite: { drawWidth: 112, drawHeight: 112 }
  },
  switch_loop: {
    id: 'switch_loop',
    sheetKey: 'enemy_switch_sheet',
    maxHp: 145,
    moveSpeed: 122,
    damage: 24,
    attackRange: 108,
    telegraphDuration: 0.56,
    attackDuration: 0.28,
    recoverDuration: 0.85,
    scoreValue: 260,
    collider: { width: 76, height: 122 },
    sprite: { drawWidth: 158, drawHeight: 158 }
  }
};
