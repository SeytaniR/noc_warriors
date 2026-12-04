/**
 * @file thiagoSkills.js
 * @description Skill and combo execution module for Thiago (O Herói do Link / Zelda parody).
 * Features Master-Fiber sword combos with an 80%+ HP optic laser beam passive,
 * 360-degree Escalonamento Spin finisher, Priority Badge Boomerang, Remote Ping Bomb,
 * SLA Shield Perfect Parry, and Ocarina do Plantão (Triforce do SLA) ultimate.
 */

import { createTransform } from '../components/TransformComponent.js';
import { createPhysics } from '../components/PhysicsComponent.js';
import { createProjectile } from '../components/ProjectileComponent.js';
import {
  spawnComicPopup,
  spawnShockRing,
  spawnVfxBurst
} from '../../factories/VfxFactory.js';

/**
 * Helper to spawn a projectile entity cleanly in the ECS World.
 */
function spawnProjectile(world, { x, y, vx, vy, gravityScale = 0, facing = 1, proj }) {
  const pid = world.createEntity();
  world.addComponent(pid, 'transform', createTransform({ x, y, facing }));
  world.addComponent(
    pid,
    'physics',
    createPhysics({ vx, vy, gravityScale, drag: 1 })
  );
  world.addComponent(pid, 'projectile', proj);
  return pid;
}

/**
 * Thiago's hero skill handler implementation.
 */
export const thiagoSkills = {
  /**
   * Master-Fiber sword swing; fires a Fiber Laser Beam when HP >= 80% ("Link 100%").
   */
  onComboAttack({ world, heroId, tr, health, combat, cfg, spec, step, i18n }) {
    world.eventBus.emit('sfx:swordSlash', { step });

    if (spec.spin360) {
      // 360-degree "Escalonamento Total" spinning slash rings
      spawnShockRing(world, tr.x, tr.y - 54, 130, '#00e5ff', 0.25);
      spawnVfxBurst(world, {
        x: tr.x + 55,
        y: tr.y - 56,
        vfxFrame: 0,
        facing: 1,
        size: 135,
        life: 0.22
      });
      spawnVfxBurst(world, {
        x: tr.x - 55,
        y: tr.y - 56,
        vfxFrame: 0,
        facing: -1,
        size: 135,
        life: 0.22
      });
      spawnComicPopup(world, tr.x, tr.y - 130, i18n.t('callouts.spin360'), '#00e5ff', 24);
    } else {
      spawnVfxBurst(world, {
        x: tr.x + tr.facing * (spec.reach * 0.55),
        y: tr.y - 56,
        vfxFrame: 0,
        facing: tr.facing,
        size: 120,
        life: 0.18
      });
    }

    // Classic Zelda passive: full/high HP fires a piercing Fiber Laser Beam!
    const hpRatio = health.current / Math.max(1, health.max);
    if (hpRatio >= (cfg.beamHpThreshold ?? 0.8)) {
      const beamDmg = Math.round(
        16 * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
      );
      spawnProjectile(world, {
        x: tr.x + tr.facing * 42,
        y: tr.y - 56,
        vx: tr.facing * 820,
        vy: 0,
        gravityScale: 0,
        facing: tr.facing,
        proj: createProjectile({
          kind: 'fiber_beam',
          ownerId: heroId,
          damage: beamDmg,
          radius: 22,
          life: 0.65,
          startX: tr.x
        })
      });
      world.eventBus.emit('sfx:fiberBeam');
    }
  },

  /**
   * Skill 1: Bumerangue de Crachá — pierces enemies outbound and returns to Thiago.
   */
  castSkill1({ world, heroId, tr, combat, cfg, i18n }) {
    const s = cfg.skills.skill1;
    combat.cooldowns.skill1 = s.cooldown;
    world.eventBus.emit('sfx:boomerang');

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    spawnProjectile(world, {
      x: tr.x + tr.facing * 36,
      y: tr.y - 56,
      vx: tr.facing * s.speed,
      vy: 0,
      gravityScale: 0,
      facing: tr.facing,
      proj: createProjectile({
        kind: 'boomerang',
        ownerId: heroId,
        damage: dmg,
        radius: 28,
        life: 1.6,
        startX: tr.x,
        maxDist: s.maxDist
      })
    });

    spawnComicPopup(world, tr.x, tr.y - 126, i18n.t('callouts.boomerang'), '#00e5ff', 22);
  },

  /**
   * Skill 2: Runa Bomba de Ping — arcs forward and explodes with "REQUEST TIMED OUT!".
   */
  castSkill2({ world, heroId, tr, combat, cfg }) {
    const s = cfg.skills.skill2;
    combat.cooldowns.skill2 = s.cooldown;
    world.eventBus.emit('sfx:bombThrow');

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    spawnProjectile(world, {
      x: tr.x + tr.facing * 32,
      y: tr.y - 68,
      vx: tr.facing * 390,
      vy: -430,
      gravityScale: 0.72,
      facing: tr.facing,
      proj: createProjectile({
        kind: 'ping_bomb',
        ownerId: heroId,
        damage: dmg,
        radius: 20,
        life: 1.35,
        startX: tr.x,
        explosionRadius: s.explosionRadius
      })
    });
  },

  /**
   * Skill 3: Escudo SLA — raises Hylian Firewall Shield to block & reflect attacks.
   */
  castSkill3({ world, tr, combat, cfg, i18n }) {
    const s = cfg.skills.skill3;
    combat.cooldowns.skill3 = s.cooldown;
    combat.parryTimer = s.duration;
    world.eventBus.emit('sfx:shieldRaise');
    spawnShockRing(world, tr.x, tr.y - 56, 75, '#ffd400', 0.28);
    spawnComicPopup(world, tr.x, tr.y - 128, i18n.t('callouts.shieldParry'), '#ffd400', 22);
  },

  /**
   * Ultimate: Ocarina do Plantão (Triforce do SLA) — heals Thiago, stuns & blasts arena!
   */
  activateUltimate({ world, heroId, tr, health, combat, cfg, i18n }) {
    const u = cfg.skills.ultimate;
    combat.fury = 0;
    combat.furyActiveTimer = u.duration;
    health.current = Math.min(health.max, health.current + u.heal);

    world.eventBus.emit('sfx:ocarina');
    world.eventBus.emit('camera:shake', { amount: 0.55 });

    spawnShockRing(world, tr.x, tr.y - 56, u.radius, '#ffd400', 0.55);
    spawnVfxBurst(world, {
      x: tr.x,
      y: tr.y - 60,
      vfxFrame: 2,
      facing: 1,
      size: 270,
      life: 0.45
    });
    spawnComicPopup(world, tr.x, tr.y - 150, i18n.t('callouts.ocarina'), '#ffd400', 30);

    for (const eid of world.query('ai', 'transform', 'combat', 'health')) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      const dy = et.y - tr.y;
      if (Math.hypot(dx, dy) <= u.radius) {
        const ec = world.getComponent(eid, 'combat');
        ec.stunTimer = Math.max(ec.stunTimer, u.stunSeconds);
        world.eventBus.emit('combat:applyDirectHit', {
          attackerId: heroId,
          targetId: eid,
          damage: u.damage,
          knockbackX: (dx >= 0 ? 1 : -1) * 340,
          knockbackY: -220,
          heavy: true
        });
      }
    }
  }
};
