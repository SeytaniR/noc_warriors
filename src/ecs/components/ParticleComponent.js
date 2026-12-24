/**
 * @file ParticleComponent.js
 * @description Pure ECS data factory for VFX sprite bursts, comic sparks,
 * sonic rings, and floating comic-book onomatopoeia text popups.
 */

/**
 * Create a Particle component.
 * @param {object} [opts={}] - Particle visual and lifetime settings.
 * @param {'vfx' | 'spark' | 'ring' | 'text'} [opts.kind='spark'] - Render style.
 * @param {number} [opts.life=0.4] - Remaining lifetime in seconds.
 * @param {number} [opts.maxLife=0.4] - Initial lifetime for alpha fade ratio.
 * @param {number} [opts.size=64] - Visual radius or width in world pixels.
 * @param {string} [opts.color='#ffd400'] - Accent hex color.
 * @param {number} [opts.vfxFrame=0] - Quadrant index on `vfx_sheet` when kind === 'vfx'.
 * @param {string} [opts.text=''] - Localized comic callout string when kind === 'text'.
 * @param {boolean} [opts.additive=false] - Whether to draw with lighter/additive blending.
 * @returns {object} Plain Particle component object.
 */
export function createParticle({
  kind = 'spark',
  life = 0.4,
  maxLife = life,
  size = 64,
  color = '#ffd400',
  vfxFrame = 0,
  text = '',
  additive = false,
  sheetKey = null,
  srcX = 0,
  srcY = 0,
  srcW = 0,
  srcH = 0,
  spinRate = 0,
  angle = 0
} = {}) {
  return {
    kind,
    life,
    maxLife,
    size,
    color,
    vfxFrame,
    text,
    additive,
    sheetKey,
    srcX,
    srcY,
    srcW,
    srcH,
    spinRate,
    angle
  };
}
