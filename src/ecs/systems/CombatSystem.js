/**
 * @file CombatSystem.js
 * @description Resolves active melee hitboxes against opposing team hurtboxes,
 * handles direct skill hits (90V Shock, Alligator Grapple), manages hitstop,
 * Fury accumulation, combo counters, and enemy/player death transitions.
 */

import { spawnComicPopup, spawnSparks } from '../../factories/VfxFactory.js';

/**
 * Checks axis-aligned overlap between an attack hitbox and a target collider box.
 * @param {object} boxA - Hitbox { x, y, width, height }.
 * @param {object} boxB - Target hurtbox { x, y, width, height }.
 * @returns {boolean} True when rectangles overlap.
 */
function aabbOverlap(boxA, boxB) {
  return (
    Math.abs(boxA.x - boxB.x) * 2 < boxA.width + boxB.width &&
    Math.abs(boxA.y - boxB.y) * 2 < boxA.height + boxB.height
  );
}

/**
 * Resolves melee & skill damage, knockback, hitstop, and death events.
 */
export class CombatSystem {
  /**
   * @param {import('../../core/EventBus.js').EventBus} eventBus - Shared event bus.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized popup provider.
   * @param {import('../../core/GameLoop.js').GameLoop | null} [gameLoop=null] - Optional GameLoop for hitstop.
   */
  constructor(eventBus, i18n, gameLoop = null) {
    this.eventBus = eventBus;
    this.i18n = i18n;
    this.gameLoop = gameLoop;
    /** @type {Array<object>} Queued direct skill hits from EventBus */
    this.directHitQueue = [];

    this._unsubDirect = this.eventBus.on('combat:applyDirectHit', (payload) => {
      this.directHitQueue.push(payload);
    });
  }

  /**
   * Evaluate active hitboxes, direct skill damage, and invulnerability timers.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    // Tick health timers (invulnerability & comic hit-flash)
    for (const id of world.query('health')) {
      const h = world.getComponent(id, 'health');
      if (h.invulnTimer > 0) h.invulnTimer = Math.max(0, h.invulnTimer - dt);
      if (h.hitFlashTimer > 0) h.hitFlashTimer = Math.max(0, h.hitFlashTimer - dt);
    }

    // 1. Apply queued direct skill hits (90V Shock, Alligator Grapple)
    while (this.directHitQueue.length > 0) {
      const hit = this.directHitQueue.shift();
      this._applyDamage(
        world,
        hit.attackerId,
        hit.targetId,
        hit.damage,
        hit.knockbackX,
        hit.knockbackY,
        hit.heavy
      );
    }

    // 2. Check all active melee hitboxes against opposing hurtboxes
    const attackers = world.query('combat', 'transform', 'health');
    const targets = world.query('transform', 'collider', 'health', 'combat');

    for (const attackerId of attackers) {
      const aHealth = world.getComponent(attackerId, 'health');
      if (aHealth.dead) continue;
      const aCombat = world.getComponent(attackerId, 'combat');
      const hb = aCombat.activeHitbox;
      if (!hb) continue;

      const aTr = world.getComponent(attackerId, 'transform');
      const hitBoxRect = {
        x: aTr.x + hb.offsetX,
        y: aTr.y + hb.offsetY,
        width: hb.width,
        height: hb.height
      };

      for (const targetId of targets) {
        if (targetId === attackerId) continue;
        if (aCombat.attackHitIds.includes(targetId)) continue;

        const tCombat = world.getComponent(targetId, 'combat');
        if (tCombat.team === aCombat.team) continue;

        const tHealth = world.getComponent(targetId, 'health');
        if (tHealth.dead || tHealth.invulnTimer > 0) continue;

        const tTr = world.getComponent(targetId, 'transform');
        const tCol = world.getComponent(targetId, 'collider');
        const hurtRect = {
          x: tTr.x,
          y: tTr.y - tCol.height * 0.5,
          width: tCol.width,
          height: tCol.height
        };

        if (aabbOverlap(hitBoxRect, hurtRect)) {
          aCombat.attackHitIds.push(targetId);
          this._applyDamage(
            world,
            attackerId,
            targetId,
            hb.damage,
            hb.knockbackX,
            hb.knockbackY,
            hb.heavy
          );
        }
      }
    }
  }

  /**
   * Apply damage, knockback, hitstop, Fury gain, combo tracking, and death checks.
   */
  _applyDamage(world, attackerId, targetId, damage, kbX, kbY, heavy) {
    const tHealth = world.getComponent(targetId, 'health');
    const tTr = world.getComponent(targetId, 'transform');
    const tPh = world.getComponent(targetId, 'physics');
    const tCombat = world.getComponent(targetId, 'combat');
    const tAi = world.getComponent(targetId, 'ai');
    const tPc = world.getComponent(targetId, 'playerControl');

    if (!tHealth || tHealth.dead || tHealth.invulnTimer > 0) return;

    tHealth.current = Math.max(0, tHealth.current - damage);
    tHealth.hitFlashTimer = 0.12;

    if (tPh) {
      tPh.vx = kbX;
      tPh.vy = kbY;
      tPh.grounded = false;
    }

    // Visual impact burst + damage number popup
    spawnSparks(world, tTr.x, tTr.y - 52, heavy ? '#ff4d4d' : '#ffd400', heavy ? 10 : 6);
    spawnComicPopup(
      world,
      tTr.x,
      tTr.y - 96,
      `-${damage}`,
      tPc ? '#ff3b30' : '#ffffff',
      heavy ? 28 : 22
    );

    const aCombat = world.getComponent(attackerId, 'combat');
    const aPc = world.getComponent(attackerId, 'playerControl');

    if (tAi && aCombat) {
      // Enemy took damage from Cledenir
      tAi.state = 'hurt';
      tAi.stateTimer = 0.24;
      tCombat.activeHitbox = null;

      aCombat.comboCount += 1;
      aCombat.comboDecayTimer = 2.8;
      if (aCombat.comboCount > aCombat.bestCombo) {
        aCombat.bestCombo = aCombat.comboCount;
      }

      if (aCombat.furyActiveTimer <= 0) {
        aCombat.fury = Math.min(
          aCombat.maxFury,
          aCombat.fury + (heavy ? 18 : 11)
        );
      }

      this.eventBus.emit('combat:hit', { heavy, damage, targetId });
      if (heavy) {
        this.eventBus.emit('camera:shake', { amount: 0.35 });
        this.gameLoop?.triggerHitstop(0.055);
      } else {
        this.eventBus.emit('camera:shake', { amount: 0.14 });
        this.gameLoop?.triggerHitstop(0.025);
      }

      if (tHealth.current <= 0) {
        tHealth.dead = true;
        const points = tAi.scoreValue + aCombat.comboCount * 15;
        if (aPc) aPc.score += points;
        spawnSparks(world, tTr.x, tTr.y - 55, '#ff6b4a', 14);
        this.eventBus.emit('combat:enemyDefeated', {
          archetype: tAi.archetype,
          points
        });
        world.destroyEntity(targetId);
      }
    } else if (tPc) {
      // Player took damage
      tHealth.invulnTimer = 0.72;
      this.eventBus.emit('combat:playerHurt', { damage });
      this.eventBus.emit('camera:shake', { amount: 0.42 });
      this.gameLoop?.triggerHitstop(0.045);

      if (tHealth.current <= 0) {
        tHealth.dead = true;
        this.eventBus.emit('game:over', {
          score: tPc.score,
          bestCombo: tCombat.bestCombo
        });
      }
    }
  }

  /**
   * Release EventBus subscription.
   */
  destroy() {
    this._unsubDirect();
  }
}
