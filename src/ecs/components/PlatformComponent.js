/**
 * @file PlatformComponent.js
 * @description Pure ECS data factory for arena floor and one-way server-rack platforms.
 */

/**
 * Create a Platform component.
 * @param {object} [opts={}] - Platform geometry and visual style.
 * @param {number} [opts.x=0] - Left edge world X.
 * @param {number} [opts.y=600] - Top surface world Y.
 * @param {number} [opts.width=400] - Platform width in world pixels.
 * @param {number} [opts.height=28] - Visual thickness in world pixels.
 * @param {boolean} [opts.oneWay=true] - If true, entities can jump up from below and drop down.
 * @param {string} [opts.style='rack'] - Visual motif ('floor' | 'rack').
 * @returns {object} Plain Platform component object.
 */
export function createPlatform({
  x = 0,
  y = 600,
  width = 400,
  height = 28,
  oneWay = true,
  style = 'rack'
} = {}) {
  return { x, y, width, height, oneWay, style };
}
