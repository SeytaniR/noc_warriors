/**
 * @file PhysicsComponent.js
 * @description Pure ECS data factory for 2D platformer kinematics and jump state.
 */

/**
 * Create a Physics component.
 * @param {object} [opts={}] - Initial physics settings.
 * @param {number} [opts.vx=0] - Horizontal velocity (px/s).
 * @param {number} [opts.vy=0] - Vertical velocity (px/s).
 * @param {number} [opts.gravityScale=1] - Gravity multiplier (0 for floating particles).
 * @param {number} [opts.drag=0.86] - Horizontal ground damping multiplier.
 * @param {boolean} [opts.grounded=false] - Whether entity is currently standing on a surface.
 * @param {number} [opts.dropThroughTimer=0] - Remaining seconds ignoring one-way platforms.
 * @returns {object} Plain Physics component object.
 */
export function createPhysics({
  vx = 0,
  vy = 0,
  gravityScale = 1,
  drag = 0.86,
  grounded = false,
  dropThroughTimer = 0
} = {}) {
  return {
    vx,
    vy,
    gravityScale,
    drag,
    grounded,
    dropThroughTimer
  };
}
