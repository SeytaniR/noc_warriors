/**
 * @file AgentDroneSystem.js
 * @description Updates Filipe's autonomous AI Subagent drones: orbits smoothly
 * around the owner, acquires the closest living enemy in range, fires aimed
 * cyan `agent_laser` projectiles, and destroys expired drones cleanly.
 */

import { createTransform } from '../components/TransformComponent.js';
import { createPhysics } from '../components/PhysicsComponent.js';
import { createProjectile } from '../components/ProjectileComponent.js';

/**
 * Simulates autonomous AI Subagent helpers summoned by Filipe Cruz.
 */
export class AgentDroneSystem {
  /**
   * Orbit drones, auto-target enemies, and fire laser bolts.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const drones = world.query('agentDrone', 'transform');
    if (drones.length === 0) return;

    const enemies = world.query('ai', 'transform', 'health');

    for (const did of drones) {
      const drone = world.getComponent(did, 'agentDrone');
      const tr = world.getComponent(did, 'transform');

      drone.life -= dt;
      drone.bobPhase += dt * 4.5;
      if (drone.life <= 0) {
        world.destroyEntity(did);
        continue;
      }

      const ownerTr = world.getComponent(drone.ownerId, 'transform');
      const ownerHealth = world.getComponent(drone.ownerId, 'health');
      if (!ownerTr || ownerHealth?.dead) {
        world.destroyEntity(did);
        continue;
      }

      // Smoothly orbit around and slightly above Filipe's shoulders
      const angleOffset = drone.orbitIndex * ((Math.PI * 2) / 3);
      const targetX = ownerTr.x + Math.cos(drone.bobPhase * 0.65 + angleOffset) * 58;
      const targetY =
        ownerTr.y - 118 + Math.sin(drone.bobPhase + angleOffset) * 14;

      const lerp = Math.min(1, dt * 10);
      tr.x += (targetX - tr.x) * lerp;
      tr.y += (targetY - tr.y) * lerp;

      // Auto-acquire nearest living enemy within range
      let closestEnemy = null;
      let bestDist = drone.range;
      for (const eid of enemies) {
        const eh = world.getComponent(eid, 'health');
        if (eh.dead) continue;
        const et = world.getComponent(eid, 'transform');
        const dist = Math.hypot(et.x - tr.x, et.y - 52 - tr.y);
        if (dist < bestDist) {
          bestDist = dist;
          closestEnemy = { eid, et };
        }
      }

      if (closestEnemy) {
        tr.facing = closestEnemy.et.x >= tr.x ? 1 : -1;
      } else {
        tr.facing = ownerTr.facing;
      }

      drone.fireTimer -= dt;
      if (drone.fireTimer <= 0 && closestEnemy) {
        drone.fireTimer = drone.fireInterval;
        const dx = closestEnemy.et.x - tr.x;
        const dy = closestEnemy.et.y - 52 - tr.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const speed = 860;

        const pid = world.createEntity();
        world.addComponent(
          pid,
          'transform',
          createTransform({ x: tr.x, y: tr.y, facing: dx >= 0 ? 1 : -1 })
        );
        world.addComponent(
          pid,
          'physics',
          createPhysics({
            vx: (dx / len) * speed,
            vy: (dy / len) * speed,
            gravityScale: 0,
            drag: 1
          })
        );
        world.addComponent(
          pid,
          'projectile',
          createProjectile({
            kind: 'agent_laser',
            ownerId: drone.ownerId,
            damage: drone.damage,
            radius: 16,
            life: 0.75,
            startX: tr.x
          })
        );
        world.eventBus.emit('sfx:agentLaser');
      }
    }
  }
}
