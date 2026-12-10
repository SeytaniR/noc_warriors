/**
 * @file PlayerControlComponent.js
 * @description Pure ECS data factory for player platformer responsiveness
 * (hero identity, coyote time, jump buffer, double jump, cable dash, and score tracking).
 */

/**
 * Create a PlayerControl component.
 * @param {object} [opts={}] - Hero movement tuning parameters.
 * @param {string} [opts.heroId='cledenir'] - Selected playable hero ID.
 * @param {number} [opts.moveSpeed=410] - Horizontal run speed (px/s).
 * @param {number} [opts.jumpVelocity=740] - Initial upward jump speed (px/s).
 * @returns {object} Plain PlayerControl component object.
 */
export function createPlayerControl({
  heroId = 'cledenir',
  moveSpeed = 410,
  jumpVelocity = 740
} = {}) {
  return {
    heroId,
    moveSpeed,
    jumpVelocity,
    jumpsRemaining: 2,
    maxJumps: 2,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    attackBufferTimer: 0,
    dashTimer: 0,
    dashDir: 1,
    score: 0,
    enemiesDefeated: 0
  };
}
