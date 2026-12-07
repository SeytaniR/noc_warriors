/**
 * @file ProjectileSystem.js
 * @description Simulates hero projectiles: Thiago's piercing Fiber Laser Beam,
 * returning Priority Badge Boomerang, and bouncing Remote Ping Bomb explosions.
 */

import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';

/**
 * Updates active projectile trajectories, collisions, and AoE detonations.
 */
export class ProjectileSystem {
  /**
   * @param {object} arenaConfig - Arena layout bounds & floor Y.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized callout strings.
   */
  constructor(arenaConfig, i18n) {
    this.arena = arenaConfig;
    this.i18n = i18n;
  }

  /**
   * Advance all active projectile entities.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const projectiles = world.query('projectile', 'transform', 'physics');
    const targets = world.query('ai', 'transform', 'collider', 'health');

    for (const pid of projectiles) {
      const proj = world.getComponent(pid, 'projectile');
      const tr = world.getComponent(pid, 'transform');
      const ph = world.getComponent(pid, 'physics');

      proj.life -= dt;
      proj.spinAngle += dt * 16;

      if (proj.kind === 'boomerang') {
        this._updateBoomerang(world, proj, tr, ph);
      } else if (proj.kind === 'ping_bomb') {
        // Bounce smoothly on main floor
        if (tr.y >= this.arena.floorY - 12 && ph.vy > 0) {
          tr.y = this.arena.floorY - 12;
          ph.vy = -ph.vy * 0.48;
          ph.vx *= 0.72;
        }
      }

      // Check hits against opposing living enemies
      for (const eid of targets) {
        const eh = world.getComponent(eid, 'health');
        if (eh.dead) continue;
        if (proj.hitIds.includes(eid)) continue;

        const et = world.getComponent(eid, 'transform');
        const ecol = world.getComponent(eid, 'collider');
        const dist = Math.hypot(et.x - tr.x, et.y - ecol.height * 0.5 - tr.y);

        if (dist <= proj.radius + ecol.width * 0.45) {
          if (proj.kind === 'ping_bomb') {
            this._detonatePingBomb(world, pid, proj, tr, targets);
            break;
          }

          proj.hitIds.push(eid);
          world.eventBus.emit('combat:applyDirectHit', {
            attackerId: proj.ownerId,
            targetId: eid,
            damage: proj.damage,
            knockbackX: Math.sign(ph.vx || tr.facing) * 190,
            knockbackY: -90,
            heavy: false
          });

          // Single-target bolts (agent_laser) consume on impact; batarangs/beams pierce
          if (proj.kind === 'agent_laser') {
            proj.life = 0;
            break;
          }
        }
      }

      // Detonate ping bomb on timer expiry if not yet exploded
      if (proj.kind === 'ping_bomb' && !proj.exploded && proj.life <= 0) {
        this._detonatePingBomb(world, pid, proj, tr, targets);
        continue;
      }

      if (proj.life <= 0) {
        world.destroyEntity(pid);
      }
    }
  }

  /**
   * Steer boomerang outward up to `maxDist`, then smoothly home back to its owner.
   */
  _updateBoomerang(world, proj, tr, ph) {
    if (!proj.returning && Math.abs(tr.x - proj.startX) >= proj.maxDist) {
      proj.returning = true;
      // Clear hit history once on turnaround so it can hit enemies both ways!
      proj.hitIds = [];
    }

    if (proj.returning) {
      const ownerTr = world.getComponent(proj.ownerId, 'transform');
      if (!ownerTr) {
        proj.life = 0;
        return;
      }
      const dx = ownerTr.x - tr.x;
      const dy = ownerTr.y - 56 - tr.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 42) {
        proj.life = 0;
        return;
      }
      const speed = 780;
      ph.vx = (dx / dist) * speed;
      ph.vy = (dy / dist) * speed;
    }
  }

  /**
   * Trigger Ping Bomb AoE explosion and "REQUEST TIMED OUT!" comic callout.
   */
  _detonatePingBomb(world, pid, proj, tr, targets) {
    if (proj.exploded) return;
    proj.exploded = true;

    world.eventBus.emit('sfx:bombExplode');
    world.eventBus.emit('camera:shake', { amount: 0.44 });
    spawnShockRing(world, tr.x, tr.y, proj.explosionRadius, '#00e5ff', 0.36);
    spawnSparks(world, tr.x, tr.y, '#00e5ff', 12);
    spawnComicPopup(world, tr.x, tr.y - 45, this.i18n.t('callouts.pingBomb'), '#00e5ff', 24);

    for (const eid of targets) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      const dy = et.y - 45 - tr.y;
      if (Math.hypot(dx, dy) <= proj.explosionRadius) {
        world.eventBus.emit('combat:applyDirectHit', {
          attackerId: proj.ownerId,
          targetId: eid,
          damage: proj.damage,
          knockbackX: (dx >= 0 ? 1 : -1) * 400,
          knockbackY: -270,
          heavy: true
        });
      }
    }

    world.destroyEntity(pid);
  }
}
