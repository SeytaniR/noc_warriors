/**
 * @file AiSystem.js
 * @description Enemy state machine driving Botnet DDoS Gremlins and Switch Loop Brutes.
 * Handles chase, attack telegraphing (for fair dodge/parry readability),
 * attack hitboxes, stun/slow debuffs from Hold Music, and grapple pull reeling.
 */

import { spawnComicPopup } from '../../factories/VfxFactory.js';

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

        if (absDx <= ai.attackRange && Math.abs(dy) < 95) {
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
          this._beginAttack(world, ai, tr, ph, combat);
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
   * Transition enemy from telegraph windup into active attack hitbox.
   */
  _beginAttack(world, ai, tr, ph, combat) {
    ai.state = 'attack';
    ai.stateTimer = ai.attackDuration;
    combat.attackHitIds = [];

    const isHeavyBrute = ai.archetype === 'switch_loop';
    if (!isHeavyBrute) {
      // Botnet Gremlin lunges forward quickly
      ph.vx = tr.facing * 320;
    } else {
      spawnComicPopup(
        world,
        tr.x,
        tr.y - 120,
        this.i18n.t('callouts.loopSmash'),
        '#ff6b4a',
        20
      );
    }

    combat.activeHitbox = {
      offsetX: tr.facing * (isHeavyBrute ? 46 : 42),
      offsetY: -48,
      width: isHeavyBrute ? 128 : 82,
      height: isHeavyBrute ? 96 : 74,
      damage: combat.baseDamage,
      knockbackX: tr.facing * (isHeavyBrute ? 320 : 210),
      knockbackY: isHeavyBrute ? -220 : -140,
      heavy: isHeavyBrute
    };
  }
}
