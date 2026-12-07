/**
 * @file filipeSkills.js
 * @description Skill and combo execution module for Filipe Cruz (O Cavaleiro do Prompt).
 * Combines Batman-style tactical martial arts & gadgets with AI Automation:
 * - Combo: Fast Vibe Strike melee combos
 * - Skill 1: Bot-arangue (3-way cyan code batarang spread)
 * - Skill 2: Subagente IA (autonomous orbiting drone firing lasers)
 * - Skill 3: Bomba de Fumaça / `git revert` (AoE stun + blink behind nearest foe)
 * - Ultimate: Bat-Sinal `/swarm` (arena stun/blast + 3 autonomous AI swarm drones)
 */

import { createTransform } from '../components/TransformComponent.js';
import { createPhysics } from '../components/PhysicsComponent.js';
import { createProjectile } from '../components/ProjectileComponent.js';
import { createAgentDrone } from '../components/AgentDroneComponent.js';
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
 * Helper to spawn an autonomous AI Subagent drone orbiting Filipe.
 */
function spawnDrone(world, ownerId, tr, orbitIndex, { duration, fireInterval, damage, range }) {
  const did = world.createEntity();
  world.addComponent(
    did,
    'transform',
    createTransform({ x: tr.x, y: tr.y - 115, facing: tr.facing })
  );
  world.addComponent(
    did,
    'agentDrone',
    createAgentDrone({
      ownerId,
      orbitIndex,
      life: duration,
      fireInterval,
      damage,
      range
    })
  );
  return did;
}

/**
 * Filipe Cruz's hero skill handler implementation.
 */
export const filipeSkills = {
  /**
   * Fast Freeflow Vibe Strike melee swing with extra cyber burst on combo finisher.
   */
  onComboAttack({ world, tr, spec, step }) {
    world.eventBus.emit('sfx:vibeStrike', { step });

    spawnVfxBurst(world, {
      x: tr.x + tr.facing * (spec.reach * 0.55),
      y: tr.y - 54,
      vfxFrame: 0,
      facing: tr.facing,
      size: spec.heavy ? 150 : 115,
      life: 0.18
    });

    if (spec.heavy) {
      spawnSparks(world, tr.x + tr.facing * 56, tr.y - 54, '#00e5ff', 8);
    }
  },

  /**
   * Skill 1: Bot-arangue — 3-way fan spread of spinning cyan code-batarangs.
   */
  castSkill1({ world, heroId, tr, combat, cfg, i18n }) {
    const s = cfg.skills.skill1;
    combat.cooldowns.skill1 = s.cooldown;
    world.eventBus.emit('sfx:batarang');

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    for (const vy of s.spreadVy) {
      spawnProjectile(world, {
        x: tr.x + tr.facing * 32,
        y: tr.y - 58,
        vx: tr.facing * s.speed,
        vy,
        facing: tr.facing,
        proj: createProjectile({
          kind: 'batarang',
          ownerId: heroId,
          damage: dmg,
          radius: 22,
          life: 0.9,
          startX: tr.x
        })
      });
    }

    spawnComicPopup(world, tr.x, tr.y - 126, i18n.t('callouts.batarang'), '#00e5ff', 22);
  },

  /**
   * Skill 2: Subagente IA — deploys an autonomous orbiting laser drone.
   */
  castSkill2({ world, heroId, tr, combat, cfg, i18n }) {
    const s = cfg.skills.skill2;
    combat.cooldowns.skill2 = s.cooldown;
    world.eventBus.emit('sfx:spawnAgent');

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1)
    );

    spawnDrone(world, heroId, tr, Math.floor(Math.random() * 3), {
      duration: s.duration,
      fireInterval: s.fireInterval,
      damage: dmg,
      range: s.range
    });

    spawnShockRing(world, tr.x, tr.y - 95, 85, '#00e5ff', 0.3);
    spawnComicPopup(world, tr.x, tr.y - 135, i18n.t('callouts.subagent'), '#00e5ff', 24);
  },

  /**
   * Skill 3: Bomba de Fumaça / `git revert` — AoE stun + tactical blink behind target.
   */
  castSkill3({ world, heroId, tr, ph, health, combat, cfg, i18n }) {
    const s = cfg.skills.skill3;
    combat.cooldowns.skill3 = s.cooldown;
    health.invulnTimer = Math.max(health.invulnTimer, s.invulnSeconds);
    world.eventBus.emit('sfx:smokeBomb');

    // Smoke cloud stun at origin
    spawnShockRing(world, tr.x, tr.y - 52, s.stunRadius, '#94a3b8', 0.35);
    spawnSparks(world, tr.x, tr.y - 52, '#00e5ff', 10);

    let nearest = null;
    let bestDist = s.teleportRange;

    for (const eid of world.query('ai', 'transform', 'combat', 'health')) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const et = world.getComponent(eid, 'transform');
      const dist = Math.hypot(et.x - tr.x, et.y - tr.y);

      if (dist <= s.stunRadius) {
        const ec = world.getComponent(eid, 'combat');
        ec.stunTimer = Math.max(ec.stunTimer, s.stunSeconds);
      }
      if (dist < bestDist) {
        bestDist = dist;
        nearest = { eid, et };
      }
    }

    if (nearest) {
      // Blink cleanly behind target and deliver tactical backstab
      const behindOffset = nearest.et.facing * -68;
      tr.x = Math.max(60, Math.min(1620, nearest.et.x + behindOffset));
      tr.y = nearest.et.y;
      tr.facing = nearest.et.x >= tr.x ? 1 : -1;
      ph.vx = 0;
      ph.vy = 0;

      spawnSparks(world, tr.x, tr.y - 54, '#ffd400', 8);
      world.eventBus.emit('combat:applyDirectHit', {
        attackerId: heroId,
        targetId: nearest.eid,
        damage: s.bonusDamage,
        knockbackX: tr.facing * 200,
        knockbackY: -120,
        heavy: true
      });
    }

    spawnComicPopup(world, tr.x, tr.y - 130, i18n.t('callouts.smokeBomb'), '#00e5ff', 24);
  },

  /**
   * Ultimate: Bat-Sinal `/swarm` — arena blast + summons 3 autonomous AI swarm drones!
   */
  activateUltimate({ world, heroId, tr, combat, cfg, i18n }) {
    const u = cfg.skills.ultimate;
    const s2 = cfg.skills.skill2;
    combat.fury = 0;
    combat.furyActiveTimer = u.duration;

    world.eventBus.emit('sfx:batSwarm');
    world.eventBus.emit('camera:shake', { amount: 0.6 });

    spawnShockRing(world, tr.x, tr.y - 60, u.radius, '#ffd400', 0.55);
    spawnVfxBurst(world, {
      x: tr.x,
      y: tr.y - 60,
      vfxFrame: 0,
      facing: 1,
      size: 280,
      life: 0.45
    });
    spawnComicPopup(world, tr.x, tr.y - 150, i18n.t('callouts.batSwarm'), '#ffd400', 30);

    for (let i = 0; i < u.droneCount; i++) {
      spawnDrone(world, heroId, tr, i, {
        duration: u.droneDuration,
        fireInterval: s2.fireInterval * 0.75,
        damage: Math.round(s2.damage * 1.25),
        range: s2.range + 60
      });
    }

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
          knockbackX: (dx >= 0 ? 1 : -1) * 360,
          knockbackY: -240,
          heavy: true
        });
      }
    }
  }
};
