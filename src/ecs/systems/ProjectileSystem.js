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
    const players = world.query('playerControl', 'transform', 'collider', 'health');

    for (const pid of projectiles) {
      const proj = world.getComponent(pid, 'projectile');
      const tr = world.getComponent(pid, 'transform');
      const ph = world.getComponent(pid, 'physics');

      proj.life -= dt;
      proj.spinAngle += dt * 16;

      if (proj.kind === 'boomerang') {
        this._updateBoomerang(world, proj, tr, ph);
      } else if (
        proj.kind === 'cursed_skull' ||
        proj.kind === 'cursed_bolt' ||
        proj.kind === 'cursed_orb'
      ) {
        this._steerTowardNearestEnemy(world, tr, ph, targets);
      } else if (proj.kind === 'ash_cloud') {
        ph.vx *= Math.pow(0.92, dt * 60);
      } else if (proj.kind === 'ping_bomb') {
        // Bounce smoothly on main floor
        if (tr.y >= this.arena.floorY - 12 && ph.vy > 0) {
          tr.y = this.arena.floorY - 12;
          ph.vy = -ph.vy * 0.48;
          ph.vx *= 0.72;
        }
      } else if (proj.kind === 'safety_cone') {
        // Bounce Supervisor's orange safety cones along arena floor
        if (tr.y >= this.arena.floorY - 14 && ph.vy > 0) {
          tr.y = this.arena.floorY - 14;
          ph.vy = -ph.vy * 0.45;
          ph.vx *= 0.85;
        }
      }

      // Enemy projectiles (e.g. Sales Rep's O.S sheets) hit living players only
      if (proj.team === 'enemy') {
        for (const playerId of players) {
          const phHealth = world.getComponent(playerId, 'health');
          if (phHealth.dead) continue;
          if (proj.hitIds.includes(playerId)) continue;

          const pt = world.getComponent(playerId, 'transform');
          const pcol = world.getComponent(playerId, 'collider');
          const dist = Math.hypot(pt.x - tr.x, pt.y - pcol.height * 0.5 - tr.y);

          if (dist <= proj.radius + pcol.width * 0.45) {
            proj.hitIds.push(playerId);
            world.eventBus.emit('combat:applyDirectHit', {
              attackerId: proj.ownerId,
              targetId: playerId,
              damage: proj.damage,
              knockbackX: Math.sign(ph.vx || tr.facing) * 190,
              knockbackY: -120,
              heavy: false
            });
            if (proj.kind === 'hr_memo') {
              const pCombat = world.getComponent(playerId, 'combat');
              if (pCombat) pCombat.slowTimer = Math.max(pCombat.slowTimer, 1.6);
            }
            spawnSparks(
              world,
              pt.x,
              pt.y - 54,
              proj.kind === 'hr_memo' ? '#ec4899' : '#fef08a',
              8
            );
            proj.life = 0;
            break;
          }
        }

        if (proj.life <= 0) {
          world.destroyEntity(pid);
        }
        continue;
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
          if (proj.kind === 'cursed_skull') {
            this._detonateCursedSkull(world, pid, proj, tr, targets, false);
            break;
          }
          if (proj.kind === 'cursed_orb') {
            this._detonateCursedSkull(world, pid, proj, tr, targets, true);
            break;
          }
          if (proj.kind === 'cursed_bolt') {
            const ec = world.getComponent(eid, 'combat');
            if (ec) {
              ec.curseTimer = Math.max(ec.curseTimer, 3.5);
              ec.curseOwnerId = proj.ownerId;
              if (ec.curseTickTimer <= 0) ec.curseTickTimer = 0.75;
            }
            proj.hitIds.push(eid);
            world.eventBus.emit('combat:applyDirectHit', {
              attackerId: proj.ownerId,
              targetId: eid,
              damage: proj.damage,
              knockbackX: Math.sign(ph.vx || tr.facing) * 165,
              knockbackY: -85,
              heavy: false
            });
            spawnSparks(world, et.x, et.y - 54, '#c084fc', 7);
            proj.life = 0;
            break;
          }
          if (proj.kind === 'ash_cloud') {
            // Smoke blankets enemies continuously with Atenuação ash mark & slow until fuse ignition
            const ec = world.getComponent(eid, 'combat');
            if (ec) {
              ec.ashMarkTimer = Math.max(ec.ashMarkTimer, 4.5);
              ec.slowTimer = Math.max(ec.slowTimer, 1.0);
            }
            continue;
          }

          proj.hitIds.push(eid);
          const isOx = proj.kind === 'ox_t8';
          const isWind = proj.kind === 'wind_blade';
          world.eventBus.emit('combat:applyDirectHit', {
            attackerId: proj.ownerId,
            targetId: eid,
            damage: proj.damage,
            knockbackX: Math.sign(ph.vx || tr.facing) * (isOx ? 460 : isWind ? 230 : 190),
            knockbackY: isOx ? -340 : -90,
            heavy: isOx
          });

          if (isOx) {
            spawnSparks(world, et.x, et.y - 54, '#ffd400', 10);
            world.eventBus.emit('camera:shake', { amount: 0.3 });
          }

          // Single-target bolts (agent_laser) consume on impact; batarangs/beams/ox_t8 pierce
          if (proj.kind === 'agent_laser') {
            proj.life = 0;
            break;
          }
        }
      }

      // Detonate ping bomb or Katon ash cloud on fuse expiry
      if (proj.kind === 'ping_bomb' && !proj.exploded && proj.life <= 0) {
        this._detonatePingBomb(world, pid, proj, tr, targets);
        continue;
      }
      if (proj.kind === 'ash_cloud' && !proj.exploded && proj.life <= 0) {
        this._detonateAshCloud(world, pid, proj, tr, targets);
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

  /**
   * Mild vertical homing so Bruno's Cursed Skull tracks enemies on catwalks.
   */
  _steerTowardNearestEnemy(world, tr, ph, targets) {
    let bestDy = 0;
    let bestDist = 420;
    for (const eid of targets) {
      const eh = world.getComponent(eid, 'health');
      if (!eh || eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      if (dx * Math.sign(ph.vx || 1) < -20) continue;
      const dist = Math.hypot(dx, et.y - 52 - tr.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestDy = et.y - 52 - tr.y;
      }
    }
    if (bestDist < 420) {
      ph.vy += Math.max(-220, Math.min(220, bestDy * 3)) * 0.08;
    }
  }

  /**
   * Explode Cursed Skull / Cursed Orb in purple AoE applying Albion Curse DoT to enemies in radius.
   */
  _detonateCursedSkull(world, pid, proj, tr, targets, heavy = false) {
    if (proj.exploded) return;
    proj.exploded = true;

    const radius = proj.explosionRadius || 96;
    world.eventBus.emit('camera:shake', { amount: heavy ? 0.36 : 0.3 });
    spawnShockRing(world, tr.x, tr.y, radius, '#c084fc', 0.34);
    spawnSparks(world, tr.x, tr.y, '#c084fc', heavy ? 14 : 10);

    for (const eid of targets) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      const dy = et.y - 45 - tr.y;
      if (Math.hypot(dx, dy) <= radius) {
        const ec = world.getComponent(eid, 'combat');
        if (ec) {
          ec.curseTimer = Math.max(ec.curseTimer, 4.0);
          ec.curseOwnerId = proj.ownerId;
          if (ec.curseTickTimer <= 0) ec.curseTickTimer = 0.75;
        }
        world.eventBus.emit('combat:applyDirectHit', {
          attackerId: proj.ownerId,
          targetId: eid,
          damage: proj.damage,
          knockbackX: (dx >= 0 ? 1 : -1) * (heavy ? 310 : 260),
          knockbackY: heavy ? -195 : -170,
          heavy
        });
      }
    }

    world.destroyEntity(pid);
  }

  /**
   * Ignite Paulo's Katon ash cloud (Haisekishō): deals 1.5x thermal damage to ash-marked enemies!
   */
  _detonateAshCloud(world, pid, proj, tr, targets) {
    if (proj.exploded) return;
    proj.exploded = true;

    world.eventBus.emit('sfx:ashIgnite');
    world.eventBus.emit('camera:shake', { amount: 0.5 });
    spawnShockRing(world, tr.x, tr.y, proj.explosionRadius, '#f97316', 0.4);
    spawnSparks(world, tr.x, tr.y, '#f97316', 18);
    spawnSparks(world, tr.x, tr.y, '#ffd400', 10);
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 54,
      this.i18n.t('callouts.oltFlames'),
      '#f97316',
      26
    );

    for (const eid of targets) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      const dy = et.y - 45 - tr.y;
      if (Math.hypot(dx, dy) <= proj.explosionRadius) {
        const ec = world.getComponent(eid, 'combat');
        const bonus = ec && ec.ashMarkTimer > 0 ? 1.5 : 1;
        world.eventBus.emit('combat:applyDirectHit', {
          attackerId: proj.ownerId,
          targetId: eid,
          damage: Math.round(proj.damage * bonus),
          knockbackX: (dx >= 0 ? 1 : -1) * 390,
          knockbackY: -260,
          heavy: true
        });
      }
    }

    world.destroyEntity(pid);
  }
}
