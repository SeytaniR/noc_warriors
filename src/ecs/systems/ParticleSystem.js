/**
 * @file ParticleSystem.js
 * @description Advances VFX bursts, electric sparks, expanding sonic rings,
 * and comic callout popups, destroying expired particle entities cleanly.
 */

/**
 * Updates particle lifetimes and recycles expired entities.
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
      if (p.life <= 0) {
        world.destroyEntity(id);
      }
    }
  }
}
