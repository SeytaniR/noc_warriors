/**
 * @file cledenirSkills.js
 * @description Skill and combo execution module for Cledenir (O Fantasma do PABX).
 * Encapsulates badisco cable whip swings, Garra Jacaré grapple, Choque 90V AC,
 * Música de Espera aura, and Fúria do SIP Trunk ultimate.
 */

import {
  spawnComicPopup,
  spawnShockRing,
  spawnVfxBurst
} from '../../factories/VfxFactory.js';

/**
 * Cledenir's hero skill handler implementation.
 */
export const cledenirSkills = {
  /**
   * Trigger cable whip animation & audio when Cledenir performs a combo attack.
   */
  onComboAttack({ world, tr, combat, chain, spec, step }) {
    if (chain) {
      chain.swingTimer = spec.duration;
      chain.swingReach = spec.reach;
      chain.swingAngle = step === 1 ? -0.35 : 0.25;
    }

    spawnVfxBurst(world, {
      x: tr.x + tr.facing * (spec.reach * 0.6),
      y: tr.y - 56,
      vfxFrame: step === 2 ? 3 : 1,
      facing: tr.facing,
      size: spec.heavy ? 165 : 125,
      life: 0.2
    });

    world.eventBus.emit('sfx:attack', { step });
  },

  /**
   * Skill 1: Garra Jacaré — throws badisco hook and reels enemy in front of Cledenir.
   */
  castSkill1({ world, heroId, tr, combat, chain, cfg, i18n }) {
    const g = cfg.skills.skill1;
    combat.cooldowns.skill1 = g.cooldown;
    world.eventBus.emit('sfx:grappleCast');

    let bestTarget = null;
    let bestDist = g.range;

    for (const eid of world.query('ai', 'transform', 'health', 'combat')) {
      if (eid === heroId) continue;
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      const dy = Math.abs(et.y - tr.y);
      if (dx * tr.facing > 10 && Math.abs(dx) < bestDist && dy < 145) {
        bestDist = Math.abs(dx);
        bestTarget = eid;
      }
    }

    if (chain) {
      chain.grappleActive = true;
      chain.grappleTimer = g.pullDuration + 0.08;
      chain.grappleHookedEntityId = bestTarget;
      chain.grappleTargetX = tr.x + tr.facing * Math.min(bestDist, g.range * 0.75);
      chain.grappleTargetY = tr.y - 56;
    }

    if (bestTarget !== null) {
      const et = world.getComponent(bestTarget, 'transform');
      const ec = world.getComponent(bestTarget, 'combat');
      ec.grapplePullTimer = g.pullDuration;
      ec.stunTimer = Math.max(ec.stunTimer, 0.5);

      world.eventBus.emit('combat:applyDirectHit', {
        attackerId: heroId,
        targetId: bestTarget,
        damage: g.damage,
        knockbackX: 0,
        knockbackY: -60,
        heavy: false
      });

      world.eventBus.emit('sfx:grappleHook');
      spawnComicPopup(world, et.x, et.y - 110, i18n.t('callouts.grapple'), '#ffd400', 22);
    }
  },

  /**
   * Skill 2: Choque 90V AC — analog telecom ring-voltage AoE burst.
   */
  castSkill2({ world, heroId, tr, combat, cfg, i18n }) {
    const s = cfg.skills.skill2;
    combat.cooldowns.skill2 = s.cooldown;
    world.eventBus.emit('sfx:shock90v');
    world.eventBus.emit('camera:shake', { amount: 0.45 });

    spawnVfxBurst(world, {
      x: tr.x,
      y: tr.y - 56,
      vfxFrame: 0,
      facing: tr.facing,
      size: 250,
      life: 0.34
    });
    spawnShockRing(world, tr.x, tr.y - 54, s.radius, '#00e5ff', 0.34);
    spawnComicPopup(world, tr.x, tr.y - 135, i18n.t('callouts.shock90v'), '#00e5ff', 30);

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    for (const eid of world.query('ai', 'transform', 'health')) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dx = et.x - tr.x;
      const dy = et.y - tr.y;
      if (Math.hypot(dx, dy) <= s.radius) {
        const pushDir = dx >= 0 ? 1 : -1;
        world.eventBus.emit('combat:applyDirectHit', {
          attackerId: heroId,
          targetId: eid,
          damage: dmg,
          knockbackX: pushDir * s.knockbackX,
          knockbackY: s.knockbackY,
          heavy: true
        });
      }
    }
  },

  /**
   * Skill 3: Música de Espera — sonic aura that stuns/slows enemies & morphs music.
   */
  castSkill3({ world, heroId, tr, combat, cfg, i18n }) {
    const hm = cfg.skills.skill3;
    combat.cooldowns.skill3 = hm.cooldown;
    combat.holdMusicTimer = hm.duration;

    world.eventBus.emit('sfx:holdMusic');
    world.eventBus.emit('music:holdMode', { active: true });

    spawnVfxBurst(world, {
      x: tr.x,
      y: tr.y - 58,
      vfxFrame: 2,
      facing: 1,
      size: 290,
      life: 0.5
    });
    spawnShockRing(world, tr.x, tr.y - 58, hm.radius, '#c084fc', 0.55);
    spawnComicPopup(world, tr.x, tr.y - 138, i18n.t('callouts.holdMusic'), '#e879f9', 26);

    for (const eid of world.query('ai', 'transform', 'combat', 'health')) {
      if (eid === heroId) continue;
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      if (Math.hypot(et.x - tr.x, et.y - tr.y) <= hm.radius) {
        const ec = world.getComponent(eid, 'combat');
        ec.stunTimer = Math.max(ec.stunTimer, hm.stunSeconds);
        ec.slowTimer = Math.max(ec.slowTimer, hm.duration);
      }
    }
  },

  /**
   * Ultimate: Fúria do SIP Trunk — blazing Spartan overdrive buff.
   */
  activateUltimate({ world, tr, combat, cfg, i18n }) {
    combat.fury = 0;
    combat.furyActiveTimer = cfg.skills.ultimate.duration;

    world.eventBus.emit('sfx:sipFury');
    world.eventBus.emit('camera:shake', { amount: 0.6 });

    spawnVfxBurst(world, {
      x: tr.x,
      y: tr.y - 60,
      vfxFrame: 3,
      facing: tr.facing,
      size: 240,
      life: 0.45
    });
    spawnShockRing(world, tr.x, tr.y - 60, 210, '#ff3b30', 0.42);
    spawnComicPopup(world, tr.x, tr.y - 148, i18n.t('callouts.sipFury'), '#ff4d4d', 32);
  }
};
