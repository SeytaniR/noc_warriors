/**
 * @file TransformComponent.js
 * @description Pure ECS data factory representing world position, orientation, and scale.
 */

/**
 * Create a Transform component (bottom-center anchor convention for characters).
 * @param {object} [opts={}] - Initial transform values.
 * @param {number} [opts.x=0] - World X coordinate in pixels.
 * @param {number} [opts.y=0] - World Y coordinate in pixels.
 * @param {1 | -1} [opts.facing=1] - Horizontal facing direction (1 = right, -1 = left).
 * @param {number} [opts.scaleX=1] - Procedural horizontal squash/stretch multiplier.
 * @param {number} [opts.scaleY=1] - Procedural vertical squash/stretch multiplier.
 * @param {number} [opts.rotation=0] - Visual tilt/rotation angle in radians.
 * @returns {object} Plain Transform component object.
 */
export function createTransform({
  x = 0,
  y = 0,
  facing = 1,
  scaleX = 1,
  scaleY = 1,
  rotation = 0
} = {}) {
  return { x, y, facing, scaleX, scaleY, rotation };
}
