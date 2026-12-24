/**
 * @file VfxFactory.js
 * @description Entity factory for comic-book VFX bursts, sparks, sonic rings,
 * and floating comic-book onomatopoeia callout popups.
 */

import { createTransform } from '../ecs/components/TransformComponent.js';
import { createPhysics } from '../ecs/components/PhysicsComponent.js';
import { createParticle } from '../ecs/components/ParticleComponent.js';

/**
 * Spawn a VFX quadrant burst from `vfx_sheet` (0: 90V lightning, 1: slash arc, 2: hold ring, 3: fury flame).
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {object} opts - Burst parameters.
 * @param {number} opts.x - World X.
 * @param {number} opts.y - World Y.
 * @param {number} [opts.vfxFrame=1] - Sheet quadrant 0..3.
 * @param {1 | -1} [opts.facing=1] - Orientation flip.
 * @param {number} [opts.size=130] - Draw diameter in world pixels.
 * @param {number} [opts.life=0.22] - Lifetime in seconds.
 * @returns {number} Particle entity ID.
 */
export function spawnVfxBurst(
  world,
  { x, y, vfxFrame = 1, facing = 1, size = 130, life = 0.22 }
) {
  const id = world.createEntity();
  world.addComponent(id, 'transform', createTransform({ x, y, facing }));
  world.addComponent(id, 'physics', createPhysics({ gravityScale: 0, drag: 1 }));
  world.addComponent(
    id,
    'particle',
    createParticle({
      kind: 'vfx',
      vfxFrame,
      size,
      life,
      maxLife: life,
      additive: true
    })
  );
  return id;
}

/**
 * Spawn a radial burst of small comic sparks on hit or enemy defeat.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {number} x - Origin X.
 * @param {number} y - Origin Y.
 * @param {string} [color='#ffd400'] - Spark color.
 * @param {number} [count=7] - Number of sparks.
 */
export function spawnSparks(world, x, y, color = '#ffd400', count = 7) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const speed = 150 + Math.random() * 260;
    const life = 0.22 + Math.random() * 0.18;
    const id = world.createEntity();
    world.addComponent(id, 'transform', createTransform({ x, y }));
    world.addComponent(
      id,
      'physics',
      createPhysics({
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        gravityScale: 0.45,
        drag: 0.96
      })
    );
    world.addComponent(
      id,
      'particle',
      createParticle({
        kind: 'spark',
        size: 7 + Math.random() * 6,
        color,
        life,
        maxLife: life
      })
    );
  }
}

/**
 * Spawn an expanding comic-book shockwave ring.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {number} x - Center X.
 * @param {number} y - Center Y.
 * @param {number} [size=220] - Target max radius.
 * @param {string} [color='#00e5ff'] - Ring stroke color.
 * @param {number} [life=0.38] - Expansion duration in seconds.
 * @returns {number} Particle entity ID.
 */
export function spawnShockRing(
  world,
  x,
  y,
  size = 220,
  color = '#00e5ff',
  life = 0.38
) {
  const id = world.createEntity();
  world.addComponent(id, 'transform', createTransform({ x, y }));
  world.addComponent(id, 'physics', createPhysics({ gravityScale: 0, drag: 1 }));
  world.addComponent(
    id,
    'particle',
    createParticle({
      kind: 'ring',
      size,
      color,
      life,
      maxLife: life
    })
  );
  return id;
}

/**
 * Spawn a bold outlined comic-book callout or damage number popup.
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {number} x - World X.
 * @param {number} y - World Y.
 * @param {string} text - Callout or number string.
 * @param {string} [color='#ffd400'] - Text fill color.
 * @param {number} [size=26] - Font pixel size.
 * @returns {number} Particle entity ID.
 */
export function spawnComicPopup(
  world,
  x,
  y,
  text,
  color = '#ffd400',
  size = 26
) {
  const id = world.createEntity();
  world.addComponent(id, 'transform', createTransform({ x, y }));
  world.addComponent(
    id,
    'physics',
    createPhysics({
      vx: (Math.random() - 0.5) * 45,
      vy: -95,
      gravityScale: 0,
      drag: 0.94
    })
  );
  world.addComponent(
    id,
    'particle',
    createParticle({
      kind: 'text',
      text,
      color,
      size,
      life: 0.72,
      maxLife: 0.72
    })
  );
  return id;
}

/**
 * Spawn spinning sprite debris (e.g., blown-off G.I-9000 robot head flying through the air).
 * @param {import('../ecs/World.js').World} world - Active ECS World.
 * @param {object} opts - Debris parameters.
 * @returns {number} Particle entity ID.
 */
export function spawnSpriteDebris(
  world,
  {
    x,
    y,
    vx = -220,
    vy = -540,
    sheetKey,
    srcX = 0,
    srcY = 0,
    srcW = 64,
    srcH = 64,
    size = 62,
    spinRate = -10,
    life = 1.55
  }
) {
  const id = world.createEntity();
  world.addComponent(id, 'transform', createTransform({ x, y, facing: 1 }));
  world.addComponent(
    id,
    'physics',
    createPhysics({
      vx,
      vy,
      gravityScale: 0.9,
      drag: 0.99
    })
  );
  world.addComponent(
    id,
    'particle',
    createParticle({
      kind: 'debris',
      sheetKey,
      srcX,
      srcY,
      srcW,
      srcH,
      size,
      spinRate,
      angle: 0,
      life,
      maxLife: life
    })
  );
  return id;
}
