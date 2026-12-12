/**
 * @file UpgradeStatsComponent.js
 * @description Pure ECS data component storing cumulative roguelite Knowledge
 * Upgrades granted by Mestre Fernando during a run.
 */

/**
 * Create a hero Knowledge Upgrade multiplier component.
 * @param {Partial<{
 *   damageMult: number,
 *   damageTakenMult: number,
 *   cooldownMult: number,
 *   speedMult: number,
 *   critChance: number,
 *   furyGainMult: number,
 *   shieldCharges: number,
 *   level: number,
 *   collected: string[]
 * }>} [overrides={}] - Optional initial stats.
 * @returns {object} UpgradeStats component data.
 */
export function createUpgradeStats(overrides = {}) {
  return {
    damageMult: 1,
    damageTakenMult: 1,
    cooldownMult: 1,
    speedMult: 1,
    critChance: 0,
    furyGainMult: 1,
    shieldCharges: 0,
    level: 0,
    collected: [],
    ...overrides
  };
}
