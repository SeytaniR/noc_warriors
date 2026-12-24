/**
 * @file ParticleSystem.js
 * @description Advances VFX bursts, electric sparks, expanding sonic rings,
 * and comic callout popups, destroying expired particle entities cleanly.
 */

import { spawnSparks } from '../../factories/VfxFactory.js';

/**
 * Updates particle lifetimes, debris spin/trails, and recycles expired entities.
 */
export class ParticleSystem {
  /**
   * Tick all active particle entities.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const particles = world.query('particle');
    for (const id of particles) {
      const p = world.getComponent(id, 'particle');
      p.life -= dt;
      if (p.spinRate) {
        p.angle += p.spinRate * dt;
      }
      if (p.kind === 'debris' && p.life > 0.2 && Math.random() < 0.38) {
        const tr = world.getComponent(id, 'transform');
        if (tr) {
          spawnSparks(world, tr.x, tr.y, Math.random() < 0.55 ? '#94a3b8' : '#ff6b4a', 1);
        }
      }
      if (p.life <= 0) {
        world.destroyEntity(id);
      }
    }
  }
}
