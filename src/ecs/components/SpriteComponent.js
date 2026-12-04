/**
 * @file SpriteComponent.js
 * @description Pure ECS data factory describing 2x2 sprite sheet frame selection and size.
 */

/**
 * Create a Sprite component referencing a 512x512 (2x2 of 256x256) sprite sheet.
 * @param {object} [opts={}] - Sprite rendering parameters.
 * @param {string} [opts.sheetKey='cledenir_sheet'] - AssetLoader key.
 * @param {number} [opts.frame=0] - Current quadrant index (0..3).
 * @param {number} [opts.drawWidth=132] - Rendered width in world pixels.
 * @param {number} [opts.drawHeight=132] - Rendered height in world pixels.
 * @param {number} [opts.opacity=1] - Render alpha (0..1).
 * @returns {object} Plain Sprite component object.
 */
export function createSprite({
  sheetKey = 'cledenir_sheet',
  frame = 0,
  drawWidth = 132,
  drawHeight = 132,
  opacity = 1
} = {}) {
  return {
    sheetKey,
    frame,
    drawWidth,
    drawHeight,
    opacity,
    animTime: 0
  };
}
