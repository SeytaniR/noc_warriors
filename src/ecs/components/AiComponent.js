/**
 * @file AiComponent.js
 * @description Pure ECS data factory for enemy AI behavior state machines.
 */

/**
 * Create an Ai component.
 * @param {object} [opts={}] - Enemy archetype AI settings.
 * @param {string} [opts.archetype='botnet_ddos'] - Archetype key ('botnet_ddos' | 'switch_loop').
 * @param {number} [opts.moveSpeed=170] - Patrol/chase speed (px/s).
 * @param {number} [opts.attackRange=75] - Horizontal range to trigger attack telegraph.
 * @param {number} [opts.telegraphDuration=0.35] - Windup time before strike.
 * @param {number} [opts.attackDuration=0.22] - Active strike window.
 * @param {number} [opts.recoverDuration=0.6] - Post-attack cooldown.
 * @param {number} [opts.scoreValue=100] - SLA points awarded when defeated.
 * @returns {object} Plain Ai component object.
 */
export function createAi({
  archetype = 'botnet_ddos',
  moveSpeed = 170,
  attackRange = 75,
  telegraphDuration = 0.35,
  attackDuration = 0.22,
  recoverDuration = 0.6,
  scoreValue = 100
} = {}) {
  return {
    archetype,
    moveSpeed,
    attackRange,
    telegraphDuration,
    attackDuration,
    recoverDuration,
    scoreValue,
    state: 'chase',
    stateTimer: 0
  };
}
