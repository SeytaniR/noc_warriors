/**
 * @file CollisionSystem.js
 * @description Resolves landing on solid arena floors and one-way server-rack platforms.
 * Uses swept vertical foot checks so fast-falling characters never tunnel through catwalks.
 */

/**
 * Handles character-vs-platform landing and one-way drop-through mechanics.
 */
export class CollisionSystem {
  /**
   * Resolve platform collisions for all grounded/falling entities.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const platforms = world
      .query('platform')
      .map((pid) => world.getComponent(pid, 'platform'));

    const actors = world.query('transform', 'physics', 'collider');

    for (const id of actors) {
      const tr = world.getComponent(id, 'transform');
      const ph = world.getComponent(id, 'physics');
      const col = world.getComponent(id, 'collider');
      const pc = world.getComponent(id, 'playerControl');

      // Zero-gravity flying units (G.I Audit Drones) cruise freely over platforms
      if (ph.gravityScale === 0) {
        ph.grounded = false;
        continue;
      }

      // Previous Y before this tick's vertical displacement
      const prevY = tr.y - ph.vy * dt;
      const halfW = col.width * 0.45;
      let landed = false;

      if (ph.vy >= 0) {
        for (const plat of platforms) {
          if (plat.oneWay && ph.dropThroughTimer > 0) continue;

          const withinX =
            tr.x + halfW > plat.x && tr.x - halfW < plat.x + plat.width;
          if (!withinX) continue;

          // Swept foot crossing check against platform top surface
          const tolerance = plat.oneWay ? 10 : 28;
          if (prevY <= plat.y + tolerance && tr.y >= plat.y) {
            tr.y = plat.y;
            ph.vy = 0;
            landed = true;
            break;
          }
        }
      }

      ph.grounded = landed;
      if (landed && pc) {
        pc.jumpsRemaining = pc.maxJumps;
        pc.coyoteTimer = 0.11;
      }
    }
  }
}
