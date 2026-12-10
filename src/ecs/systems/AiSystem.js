/**
 * @file AiSystem.js
 * @description Enemy state machine driving ISP Field Technicians (`field_tech`)
 * armed with full EPI gear and orange fiberglass ladders, plus short-range
 * Internet Sales Reps (`sales_rep`) hurling Work Order (`O.S`) sheets.
 * Handles chase, attack telegraphing (for fair dodge/parry readability),
 * melee/ranged attacks, stun/slow debuffs from Hold Music, and grapple pull reeling.
 */

import { ENEMIES } from '../../data/enemies.js';
import { spawnComicPopup } from '../../factories/VfxFactory.js';
import { createPhysics } from '../components/PhysicsComponent.js';
import { createProjectile } from '../components/ProjectileComponent.js';
import { createTransform } from '../components/TransformComponent.js';

/**
 * Updates enemy AI decisions, telegraphs, and status debuffs.
 */
export class AiSystem {
  /**
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized callout provider.
   */
  constructor(i18n) {
    this.i18n = i18n;
  }

  /**
   * Update all living enemy AI entities.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const players = world.query('playerControl', 'transform', 'health');
    if (players.length === 0) return;

    const playerId = players[0];
    const pTr = world.getComponent(playerId, 'transform');
    const pHealth = world.getComponent(playerId, 'health');

    const enemies = world.query('ai', 'transform', 'physics', 'combat', 'health');

    for (const eid of enemies) {
      const ai = world.getComponent(eid, 'ai');
      const tr = world.getComponent(eid, 'transform');
      const ph = world.getComponent(eid, 'physics');
      const combat = world.getComponent(eid, 'combat');
      const health = world.getComponent(eid, 'health');

      if (health.dead) continue;

      if (combat.slowTimer > 0) combat.slowTimer = Math.max(0, combat.slowTimer - dt);

      // Reeled toward Cledenir when hooked by Garra Jacaré
      if (combat.grapplePullTimer > 0) {
        combat.grapplePullTimer = Math.max(0, combat.grapplePullTimer - dt);
        const targetX = pTr.x + pTr.facing * 72;
        tr.x += (targetX - tr.x) * Math.min(1, dt * 14);
        tr.y += (pTr.y - tr.y) * Math.min(1, dt * 10);
        ph.vx = 0;
        ph.vy = 0;
        combat.activeHitbox = null;
        continue;
      }

      // Stunned by Hold Music or heavy impact
      if (combat.stunTimer > 0) {
        combat.stunTimer = Math.max(0, combat.stunTimer - dt);
        ai.state = 'hurt';
        combat.activeHitbox = null;
        continue;
      }

      if (pHealth.dead) {
        ai.state = 'idle';
        combat.activeHitbox = null;
        continue;
      }

      const dx = pTr.x - tr.x;
      const dy = pTr.y - tr.y;
      const absDx = Math.abs(dx);
      const slowMult = combat.slowTimer > 0 ? 0.38 : 1;

      if (ai.state === 'hurt') {
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) ai.state = 'chase';
      } else if (ai.state === 'chase') {
        tr.facing = dx >= 0 ? 1 : -1;

        const dyThreshold = ai.archetype === 'sales_rep' ? 115 : 95;
        if (absDx <= ai.attackRange && Math.abs(dy) < dyThreshold) {
          ai.state = 'telegraph';
          ai.stateTimer = ai.telegraphDuration;
          ph.vx *= 0.25;
        } else {
          ph.vx = tr.facing * ai.moveSpeed * slowMult;
          // Hop up onto server-rack platforms if player is well above
          if (dy < -90 && ph.grounded && Math.random() < 0.025) {
            ph.vy = -670;
            ph.grounded = false;
          }
        }
      } else if (ai.state === 'telegraph') {
        ph.vx *= 0.7;
        ai.stateTimer -= dt * slowMult;
        if (ai.stateTimer <= 0) {
          this._beginAttack(world, eid, ai, tr, ph, combat, pTr);
        }
      } else if (ai.state === 'attack') {
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          combat.activeHitbox = null;
          ai.state = 'recover';
          ai.stateTimer = ai.recoverDuration;
        }
      } else if (ai.state === 'recover') {
        ph.vx *= 0.8;
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          ai.state = 'chase';
        }
      }
    }
  }

  /**
   * Transition enemy from telegraph windup into active melee hitbox or ranged throw.
   */
  _beginAttack(world, eid, ai, tr, ph, combat, pTr) {
    ai.state = 'attack';
    ai.stateTimer = ai.attackDuration;
    combat.attackHitIds = [];

    if (ai.archetype === 'sales_rep') {
      const cfg = ENEMIES.sales_rep;
      const aimX = pTr.x - tr.x;
      const aimY = pTr.y - 52 - (tr.y - 58);
      const dist = Math.max(1, Math.hypot(aimX, aimY));
      const speed = cfg.projectileSpeed || 470;

      const projId = world.createEntity();
      world.addComponent(
        projId,
        'transform',
        createTransform({ x: tr.x + tr.facing * 26, y: tr.y - 58, facing: tr.facing })
      );
      world.addComponent(
        projId,
        'physics',
        createPhysics({
          vx: (aimX / dist) * speed,
          vy: (aimY / dist) * speed,
          drag: 1,
          gravityScale: 0
        })
      );
      world.addComponent(
        projId,
        'projectile',
        createProjectile({
          kind: 'os_sheet',
          ownerId: eid,
          team: 'enemy',
          damage: combat.baseDamage,
          radius: 18,
          life: cfg.projectileLife ?? 0.68
        })
      );
      world.eventBus.emit('sfx:batarang');
      if (Math.random() < 0.55) {
        spawnComicPopup(
          world,
          tr.x,
          tr.y - 122,
          this.i18n.t('callouts.osThrow'),
          '#fef08a',
          20
        );
      }
      return;
    }

    // Field Technician lunges forward swinging his orange fiberglass ladder
    ph.vx = tr.facing * 230;
    if (Math.random() < 0.45) {
      spawnComicPopup(
        world,
        tr.x,
        tr.y - 124,
        this.i18n.t('callouts.ladderBash'),
        '#f97316',
        20
      );
    }

    combat.activeHitbox = {
      offsetX: tr.facing * 52,
      offsetY: -54,
      width: 120,
      height: 86,
      damage: combat.baseDamage,
      knockbackX: tr.facing * 280,
      knockbackY: -190,
      heavy: true
    };
  }
}
