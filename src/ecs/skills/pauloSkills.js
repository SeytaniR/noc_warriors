/**
 * @file pauloSkills.js
 * @description Skill and combo execution module for Paulo (O Jounin da OLT — Asuma Sarutobi parody).
 * Fuses NOC OLT/GPON operations with Asuma's toolkit: Chakra Crimper Hien blades,
 * Atenuação -30 dBm passive ash mark, Fūton: Corte GPON piercing wind crescents,
 * Katon: Fumaça na OLT (Haisekishō ignition), Pausa pro Cigarro focus buff,
 * and Ultimate B: Guardião da OLT (Mil Braços do GPON).
 */

import { createTransform } from '../components/TransformComponent.js';
import { createPhysics } from '../components/PhysicsComponent.js';
import { createProjectile } from '../components/ProjectileComponent.js';
import {
  spawnComicPopup,
  spawnShockRing,
  spawnSparks,
  spawnVfxBurst
} from '../../factories/VfxFactory.js';

/**
 * Helper to spawn a wind blade or ash cloud projectile entity.
 */
function spawnProjectile(world, { x, y, vx, vy, facing = 1, proj }) {
  const pid = world.createEntity();
  world.addComponent(pid, 'transform', createTransform({ x, y, facing }));
  world.addComponent(
    pid,
    'physics',
    createPhysics({ vx, vy, gravityScale: 0, drag: 1 })
  );
  world.addComponent(pid, 'projectile', proj);
  return pid;
}

/**
 * Paulo's hero skill handler implementation.
 */
export const pauloSkills = {
  /**
   * Chakra Crimper Blades combo VFX & 3rd-hit GPON slice callout.
   */
  onComboAttack({ world, tr, spec, step, i18n }) {
    world.eventBus.emit('sfx:windBlade');

    spawnVfxBurst(world, {
      x: tr.x + tr.facing * (spec.reach * 0.55),
      y: tr.y - 54,
      vfxFrame: step === 2 ? 2 : 0,
      facing: tr.facing,
      size: spec.heavy ? 165 : 118,
      life: 0.2
    });

    if (step === 2) {
      spawnComicPopup(
        world,
        tr.x + tr.facing * 60,
        tr.y - 122,
        i18n.t('callouts.crimpPerfect'),
        '#00e5ff',
        24
      );
    }
  },

  /**
   * Skill 1: Fūton: Corte GPON — fires twin piercing cyan Wind-Style crescents across the lane.
   */
  castSkill1({ world, heroId, tr, combat, cfg, i18n }) {
    const s = cfg.skills.skill1;
    combat.cooldowns.skill1 = s.cooldown;
    world.eventBus.emit('sfx:windBlade');

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    const offsets = [34, 82];
    for (const off of offsets) {
      spawnProjectile(world, {
        x: tr.x + tr.facing * off,
        y: tr.y - 58,
        vx: tr.facing * s.speed,
        vy: 0,
        facing: tr.facing,
        proj: createProjectile({
          kind: 'wind_blade',
          ownerId: heroId,
          damage: dmg,
          radius: 26,
          life: 0.95,
          startX: tr.x
        })
      });
    }

    spawnComicPopup(world, tr.x, tr.y - 124, i18n.t('callouts.windBlade'), '#00e5ff', 24);
  },

  /**
   * Skill 2: Katon: Fumaça na OLT (Haisekishō) — breathes a combustible GPON ash cloud
   * that marks & slows enemies before detonating in a high-damage thermal burst.
   */
  castSkill2({ world, heroId, tr, combat, cfg, i18n }) {
    const s = cfg.skills.skill2;
    combat.cooldowns.skill2 = s.cooldown;
    world.eventBus.emit('sfx:ashCloud');

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    spawnProjectile(world, {
      x: tr.x + tr.facing * 135,
      y: tr.y - 58,
      vx: tr.facing * 35,
      vy: 0,
      facing: tr.facing,
      proj: createProjectile({
        kind: 'ash_cloud',
        ownerId: heroId,
        damage: dmg,
        radius: s.cloudRadius,
        life: s.fuseSeconds,
        startX: tr.x,
        explosionRadius: s.explosionRadius
      })
    });

    spawnSparks(world, tr.x + tr.facing * 80, tr.y - 62, '#94a3b8', 10);
    spawnComicPopup(world, tr.x, tr.y - 130, i18n.t('callouts.ashCloud'), '#f97316', 25);
  },

  /**
   * Skill 3: Pausa pro Cigarro (Foco GPON) — exhales a stunning smoke ring, gains Fury,
   * and extends Paulo's Chakra Crimper reach and movement speed for 5 seconds.
   */
  castSkill3({ world, heroId, tr, combat, cfg, i18n }) {
    const s = cfg.skills.skill3;
    combat.cooldowns.skill3 = s.cooldown;
    combat.versatileBuffTimer = s.buffDuration;

    if (combat.furyActiveTimer <= 0) {
      combat.fury = Math.min(combat.maxFury, combat.fury + s.furyGain);
    }

    world.eventBus.emit('sfx:smokeBreak');
    spawnShockRing(world, tr.x, tr.y - 54, s.radius, '#94a3b8', 0.35);
    spawnSparks(world, tr.x, tr.y - 58, '#cbd5e1', 12);
    spawnComicPopup(world, tr.x, tr.y - 136, i18n.t('callouts.smokeBreak'), '#ffd400', 25);

    for (const eid of world.query('ai', 'transform', 'combat', 'health')) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      if (Math.hypot(dx, et.y - tr.y) <= s.radius) {
        const ec = world.getComponent(eid, 'combat');
        ec.stunTimer = Math.max(ec.stunTimer, s.stunSeconds);
        ec.ashMarkTimer = Math.max(ec.ashMarkTimer, 4.5);
        world.eventBus.emit('combat:applyDirectHit', {
          attackerId: heroId,
          targetId: eid,
          damage: 14,
          knockbackX: (dx >= 0 ? 1 : -1) * 320,
          knockbackY: -180,
          heavy: false
        });
      }
    }
  },

  /**
   * Ultimate B: Guardião da OLT (Mil Braços do GPON) — manifests the towering golden
   * Data-Center Guardian silhouette behind Paulo, stabilizing signal (heal + AoE stun/blast).
   */
  activateUltimate({ world, heroId, tr, health, combat, cfg, i18n }) {
    const u = cfg.skills.ultimate;
    combat.fury = 0;
    combat.furyActiveTimer = u.duration;
    combat.guardianTimer = u.guardianVisualSeconds;
    health.current = Math.min(health.max, health.current + u.heal);

    world.eventBus.emit('sfx:guardianUlt');
    world.eventBus.emit('camera:shake', { amount: 0.78 });

    spawnShockRing(world, tr.x, tr.y - 68, u.radius, '#ffd400', 0.5);
    spawnShockRing(world, tr.x, tr.y - 68, u.radius * 0.65, '#00e5ff', 0.38);
    spawnSparks(world, tr.x, tr.y - 72, '#ffd400', 22);
    spawnComicPopup(world, tr.x, tr.y - 154, i18n.t('callouts.guardianUlt'), '#ffd400', 30);

    for (const eid of world.query('ai', 'transform', 'combat', 'health')) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      if (Math.hypot(dx, et.y - tr.y) <= u.radius) {
        const ec = world.getComponent(eid, 'combat');
        ec.stunTimer = Math.max(ec.stunTimer, u.stunSeconds);
        ec.ashMarkTimer = Math.max(ec.ashMarkTimer, 5.0);
        world.eventBus.emit('combat:applyDirectHit', {
          attackerId: heroId,
          targetId: eid,
          damage: u.damage,
          knockbackX: (dx >= 0 ? 1 : -1) * 440,
          knockbackY: -290,
          heavy: true
        });
      }
    }
  }
};
