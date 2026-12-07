/**
 * @file brunoSkills.js
 * @description Skill and combo execution module for Bruno (O Ceifador Tier 8.4 — Albion Online parody).
 * Combines Cursed Staff DoT attacks, Sarcastic Skull 404 projectile, Build Versátil T8.4 heal/buff,
 * Black Zone Gank dash-slice with Fury steal, and Ultimate A: Spectral Transport Ox T8 Stampede!
 */

import { NOC_ARENA } from '../../data/arenaLayout.js';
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
 * Helper to spawn a projectile entity cleanly.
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
 * Bruno's hero skill handler implementation.
 */
export const brunoSkills = {
  /**
   * Cursed Staff melee swing with arcane purple sparks.
   */
  onComboAttack({ world, tr, spec, step }) {
    world.eventBus.emit('sfx:curseCast', { step });

    spawnVfxBurst(world, {
      x: tr.x + tr.facing * (spec.reach * 0.55),
      y: tr.y - 54,
      vfxFrame: step === 2 ? 2 : 1,
      facing: tr.facing,
      size: spec.heavy ? 155 : 118,
      life: 0.2
    });
  },

  /**
   * Skill 1: Piada Ácida — fires a homing Cursed Skull 404 that explodes with DoT curse.
   */
  castSkill1({ world, heroId, tr, combat, cfg, i18n }) {
    const s = cfg.skills.skill1;
    combat.cooldowns.skill1 = s.cooldown;
    world.eventBus.emit('sfx:curseCast', { step: 2 });

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    spawnProjectile(world, {
      x: tr.x + tr.facing * 36,
      y: tr.y - 58,
      vx: tr.facing * s.speed,
      vy: 0,
      facing: tr.facing,
      proj: createProjectile({
        kind: 'cursed_skull',
        ownerId: heroId,
        damage: dmg,
        radius: 24,
        life: 1.4,
        startX: tr.x,
        explosionRadius: s.explosionRadius
      })
    });

    spawnComicPopup(world, tr.x, tr.y - 126, i18n.t('callouts.curseSkull'), '#c084fc', 24);
  },

  /**
   * Skill 2: Build Versátil T8.4 — heals Bruno, activates speed buff, and pulses enemies back.
   */
  castSkill2({ world, heroId, tr, health, combat, cfg, i18n }) {
    const s = cfg.skills.skill2;
    combat.cooldowns.skill2 = s.cooldown;
    combat.versatileBuffTimer = s.buffDuration;
    health.current = Math.min(health.max, health.current + s.heal);

    world.eventBus.emit('sfx:versatileBuff');
    spawnShockRing(world, tr.x, tr.y - 54, s.radius, '#ffd400', 0.36);
    spawnSparks(world, tr.x, tr.y - 56, '#c084fc', 10);
    spawnComicPopup(world, tr.x, tr.y - 134, i18n.t('callouts.versatile'), '#ffd400', 24);

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    for (const eid of world.query('ai', 'transform', 'health')) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      if (Math.hypot(dx, et.y - tr.y) <= s.radius) {
        world.eventBus.emit('combat:applyDirectHit', {
          attackerId: heroId,
          targetId: eid,
          damage: dmg,
          knockbackX: (dx >= 0 ? 1 : -1) * 310,
          knockbackY: -180,
          heavy: false
        });
      }
    }
  },

  /**
   * Skill 3: Gank na Zona Preta — invincible forward dash slicing & stealing Fury from foes.
   */
  castSkill3({ world, heroId, tr, ph, health, combat, cfg, i18n }) {
    const s = cfg.skills.skill3;
    combat.cooldowns.skill3 = s.cooldown;
    health.invulnTimer = Math.max(health.invulnTimer, s.invulnSeconds);
    world.eventBus.emit('sfx:gankSlash');

    const startX = tr.x;
    const endX = Math.max(
      60,
      Math.min(NOC_ARENA.width - 60, startX + tr.facing * s.dashDist)
    );
    const minX = Math.min(startX, endX) - 45;
    const maxX = Math.max(startX, endX) + 45;

    tr.x = endX;
    ph.vx = tr.facing * 260;

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    for (const eid of world.query('ai', 'transform', 'combat', 'health')) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      if (et.x >= minX && et.x <= maxX && Math.abs(et.y - tr.y) < 115) {
        const ec = world.getComponent(eid, 'combat');
        ec.curseTimer = Math.max(ec.curseTimer, 3.5);
        ec.curseOwnerId = heroId;

        if (combat.furyActiveTimer <= 0) {
          combat.fury = Math.min(combat.maxFury, combat.fury + s.furySteal);
        }

        world.eventBus.emit('combat:applyDirectHit', {
          attackerId: heroId,
          targetId: eid,
          damage: dmg,
          knockbackX: tr.facing * 280,
          knockbackY: -160,
          heavy: true
        });
      }
    }

    spawnSparks(world, (startX + endX) * 0.5, tr.y - 54, '#c084fc', 12);
    spawnComicPopup(world, tr.x, tr.y - 130, i18n.t('callouts.gank'), '#c084fc', 25);
  },

  /**
   * Ultimate A: Atropelo do Boi T8 — summons a massive Spectral Transport Ox charging across the arena!
   */
  activateUltimate({ world, heroId, tr, combat, cfg, i18n }) {
    const u = cfg.skills.ultimate;
    combat.fury = 0;
    combat.furyActiveTimer = u.duration;

    world.eventBus.emit('sfx:oxStampede');
    world.eventBus.emit('camera:shake', { amount: 0.72 });

    // Spawn off-screen just behind Bruno's side so the Ox charges across the entire arena floor
    const spawnX = tr.facing === 1 ? -80 : NOC_ARENA.width + 80;
    spawnProjectile(world, {
      x: spawnX,
      y: NOC_ARENA.floorY - 46,
      vx: tr.facing * u.oxSpeed,
      vy: 0,
      facing: tr.facing,
      proj: createProjectile({
        kind: 'ox_t8',
        ownerId: heroId,
        damage: u.oxDamage,
        radius: u.oxRadius,
        life: 2.6,
        startX: spawnX
      })
    });

    spawnShockRing(world, tr.x, tr.y - 56, 200, '#ffd400', 0.45);
    spawnComicPopup(world, tr.x, tr.y - 150, i18n.t('callouts.oxStampede'), '#ffd400', 30);
  }
};
