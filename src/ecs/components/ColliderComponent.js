/**
 * @file ColliderComponent.js
 * @description Pure ECS data factory for bottom-center aligned AABB bounding boxes.
 */

/**
 * Create a Collider component.
 * @param {object} [opts={}] - Collider dimensions and faction tag.
 * @param {number} [opts.width=56] - Bounding box width in world pixels.
 * @param {number} [opts.height=104] - Bounding box height in world pixels.
 * @param {'player' | 'enemy' | 'platform'} [opts.layer='enemy'] - Collision layer tag.
 * @returns {object} Plain Collider component object.
 */
export function createCollider({
  width = 56,
  height = 104,
  layer = 'enemy'
} = {}) {
  return { width, height, layer };
}
