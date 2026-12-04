/**
 * @file PhysicsSystem.js
 * @description Integrates gravity, velocity, horizontal damping, and arena
 * boundary clamping for all entities with Transform + Physics components.
 */

/**
 * Simulates 2D platformer kinematics per fixed simulation tick.
 */
export class PhysicsSystem {
  /**
   * @param {object} arenaConfig - Arena bounds and gravity constants.
   */
  constructor(arenaConfig) {
    this.arena = arenaConfig;
  }

  /**
   * Update positions and velocities for all kinematic entities.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const entities = world.query('transform', 'physics');

    for (const id of entities) {
      const tr = world.getComponent(id, 'transform');
      const ph = world.getComponent(id, 'physics');
      const combat = world.getComponent(id, 'combat');

      if (ph.dropThroughTimer > 0) {
        ph.dropThroughTimer = Math.max(0, ph.dropThroughTimer - dt);
      }

      // Skip gravity while being reeled by Cledenir's Alligator Grapple
      const beingPulled = combat && combat.grapplePullTimer > 0;
      if (ph.gravityScale > 0 && !beingPulled) {
        ph.vy += this.arena.gravity * ph.gravityScale * dt;
        // Terminal velocity cap prevents tunneling through thin platforms
        if (ph.vy > 1250) ph.vy = 1250;
      }

      tr.x += ph.vx * dt;
      tr.y += ph.vy * dt;

      // Apply frame-rate-independent damping on non-player/idle bodies
      const damp = Math.pow(ph.drag, dt * 60);
      if (ph.grounded || ph.gravityScale === 0) {
        ph.vx *= damp;
        if (Math.abs(ph.vx) < 2) ph.vx = 0;
      }

      // Clamp entities with colliders inside the horizontal server room walls
      const col = world.getComponent(id, 'collider');
      if (col) {
        const halfW = col.width * 0.5;
        if (tr.x < halfW + 12) {
          tr.x = halfW + 12;
          if (ph.vx < 0) ph.vx = 0;
        } else if (tr.x > this.arena.width - halfW - 12) {
          tr.x = this.arena.width - halfW - 12;
          if (ph.vx > 0) ph.vx = 0;
        }
      }
    }
  }
}
