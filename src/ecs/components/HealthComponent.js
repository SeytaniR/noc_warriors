/**
 * @file HealthComponent.js
 * @description Pure ECS data factory for hit points, invulnerability frames, and hit flash.
 */

/**
 * Create a Health component.
 * @param {object} [opts={}] - Health configuration.
 * @param {number} [opts.max=100] - Maximum hit points.
 * @param {number} [opts.current] - Starting hit points (defaults to max).
 * @param {number} [opts.invulnTimer=0] - Remaining invulnerability seconds.
 * @param {number} [opts.hitFlashTimer=0] - Remaining white comic hit-flash seconds.
 * @returns {object} Plain Health component object.
 */
export function createHealth({
  max = 100,
  current = max,
  invulnTimer = 0,
  hitFlashTimer = 0
} = {}) {
  return {
    max,
    current,
    invulnTimer,
    hitFlashTimer,
    dead: false
  };
}
