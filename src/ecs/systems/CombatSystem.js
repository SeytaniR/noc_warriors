/**
 * @file CombatSystem.js
 * @description Resolves active melee hitboxes against opposing team hurtboxes,
 * handles direct skill hits, Thiago's SLA Shield Perfect Parry counter-strikes,
 * hitstop, Fury accumulation, combo counters, and death transitions.
 */

import { HEROES } from '../../data/heroes.js';
import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';
import { triggerTatianeBossReveal } from './GiAiHelpers.js';

/**
 * Checks axis-aligned overlap between an attack hitbox and a target collider box.
 */
function aabbOverlap(boxA, boxB) {
  return (
    Math.abs(boxA.x - boxB.x) * 2 < boxA.width + boxB.width &&
    Math.abs(boxA.y - boxB.y) * 2 < boxA.height + boxB.height
  );
}

/**
 * Resolves melee & skill damage, parries, knockback, hitstop, and death events.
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
    /** @type {Array<object>} Queued direct skill/projectile hits */
    this.directHitQueue = [];

    this._unsubDirect = this.eventBus.on('combat:applyDirectHit', (payload) => {
      this.directHitQueue.push(payload);
    });
  }

  /**
   * Evaluate active hitboxes, direct hits, and invulnerability timers.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    for (const id of world.query('health')) {
      const h = world.getComponent(id, 'health');
      if (h.invulnTimer > 0) h.invulnTimer = Math.max(0, h.invulnTimer - dt);
      if (h.hitFlashTimer > 0) h.hitFlashTimer = Math.max(0, h.hitFlashTimer - dt);
    }

    // Tick Bruno's Albion Cursed Staff DoT and decay Paulo's GPON ash marks on enemies
    for (const eid of world.query('ai', 'combat', 'health', 'transform')) {
      const ec = world.getComponent(eid, 'combat');
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;

      if (ec.ashMarkTimer > 0) {
        ec.ashMarkTimer = Math.max(0, ec.ashMarkTimer - dt);
      }

      if (ec.curseTimer <= 0) continue;

      ec.curseTimer = Math.max(0, ec.curseTimer - dt);
      ec.curseTickTimer -= dt;
      if (ec.curseTickTimer <= 0) {
        ec.curseTickTimer = 0.75;
        this._applyDamage(
          world,
          ec.curseOwnerId ?? eid,
          eid,
          11,
          0,
          0,
          false
        );
      }
    }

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
   * Apply damage, handle Thiago's SLA Shield Perfect Parry, knockback, hitstop, and death.
   */
  _applyDamage(world, attackerId, targetId, damage, kbX, kbY, heavy) {
    const tHealth = world.getComponent(targetId, 'health');
    const tTr = world.getComponent(targetId, 'transform');
    const tPh = world.getComponent(targetId, 'physics');
    const tCombat = world.getComponent(targetId, 'combat');
    const tAi = world.getComponent(targetId, 'ai');
    const tPc = world.getComponent(targetId, 'playerControl');
    const tUpg = world.getComponent(targetId, 'upgradeStats');
    const aUpg = world.getComponent(attackerId, 'upgradeStats');
    const aCombat = world.getComponent(attackerId, 'combat');
    const aPc = world.getComponent(attackerId, 'playerControl');

    if (!tHealth || tHealth.dead || tHealth.invulnTimer > 0) return;

    // Handle Perfect SLA Shield Parry when player has active shield window
    if (tPc && tCombat && tCombat.parryTimer > 0) {
      this._triggerShieldParry(world, targetId, attackerId, tTr, tCombat, tPc);
      return;
    }

    // Handle Auto-Failover Shield charge granted by Mestre Fernando
    if (tPc && tUpg && tUpg.shieldCharges > 0) {
      tUpg.shieldCharges -= 1;
      tHealth.invulnTimer = 0.65;
      this.eventBus.emit('sfx:shieldBlock');
      this.eventBus.emit('camera:shake', { amount: 0.25 });
      spawnShockRing(world, tTr.x, tTr.y - 54, 130, '#00e5ff', 0.3);
      spawnSparks(world, tTr.x, tTr.y - 54, '#00e5ff', 10);
      spawnComicPopup(
        world,
        tTr.x,
        tTr.y - 125,
        this.i18n.t('callouts.failoverShield'),
        '#00e5ff',
        24
      );
      return;
    }

    let finalDamage = damage;
    let isCrit = false;
    if (tAi) {
      let mult = aUpg ? aUpg.damageMult : 1;
      // Apply Gilbert intern pet energy-drink temporary damage boost
      if (aCombat && aCombat.petDamageBuffTimer > 0 && aCombat.petDamageBuffMult > 1) {
        mult *= aCombat.petDamageBuffMult;
      }
      finalDamage = Math.max(1, Math.round(damage * mult));
      if (aUpg && aUpg.critChance > 0 && Math.random() < aUpg.critChance) {
        finalDamage = Math.round(finalDamage * 2);
        isCrit = true;
      }
    } else if (tPc && tUpg && tUpg.damageTakenMult && tUpg.damageTakenMult !== 1) {
      // Apply sacrifice rebound multiplier (e.g. Giuliano's Lock Down Taquicardia deal)
      finalDamage = Math.max(1, Math.round(damage * tUpg.damageTakenMult));
    }

    tHealth.current = Math.max(0, tHealth.current - finalDamage);
    tHealth.hitFlashTimer = 0.12;

    if (tPh && !tAi?.isBoss) {
      tPh.vx = kbX;
      tPh.vy = kbY;
      tPh.grounded = false;
    }

    spawnSparks(
      world,
      tTr.x,
      tTr.y - 52,
      heavy || isCrit ? '#ff4d4d' : '#ffd400',
      heavy || isCrit ? 10 : 6
    );
    spawnComicPopup(
      world,
      tTr.x,
      tTr.y - 96,
      `-${finalDamage}`,
      tPc ? '#ff3b30' : isCrit ? '#ffd400' : '#ffffff',
      heavy || isCrit ? 28 : 22
    );

    if (isCrit) {
      this.eventBus.emit('sfx:critHit');
      spawnComicPopup(
        world,
        tTr.x,
        tTr.y - 124,
        this.i18n.t('callouts.critHit'),
        '#ffd400',
        24
      );
    }

    if (tAi && aCombat) {
      // Full Boss Super Armor: bosses never play hurt animation or abort attacks on hit
      if (!tAi.isBoss) {
        tAi.state = 'hurt';
        tAi.stateTimer = 0.24;
        tAi.slamPending = false;
        tCombat.activeHitbox = null;
      }

      aCombat.comboCount += 1;
      aCombat.comboDecayTimer = 2.8;
      if (aCombat.comboCount > aCombat.bestCombo) {
        aCombat.bestCombo = aCombat.comboCount;
      }

      // Apply Cursed Staff DoT whenever Bruno strikes an enemy
      if (aPc && aPc.heroId === 'bruno') {
        tCombat.curseTimer = Math.max(tCombat.curseTimer, 3.5);
        tCombat.curseOwnerId = attackerId;
        if (tCombat.curseTickTimer <= 0) tCombat.curseTickTimer = 0.75;
      }

      // Apply Atenuação -30 dBm passive ash mark & slow whenever Paulo strikes an enemy
      if (aPc && aPc.heroId === 'paulo') {
        tCombat.ashMarkTimer = Math.max(tCombat.ashMarkTimer, 4.5);
        tCombat.slowTimer = Math.max(tCombat.slowTimer, 1.4);
      }

      if (aCombat.furyActiveTimer <= 0) {
        const furyGain = Math.round((heavy ? 18 : 11) * (aUpg?.furyGainMult ?? 1));
        aCombat.fury = Math.min(aCombat.maxFury, aCombat.fury + furyGain);
      }

      this.eventBus.emit('combat:hit', { heavy: heavy || isCrit, damage: finalDamage, targetId });
      if (heavy) {
        this.eventBus.emit('camera:shake', { amount: 0.35 });
        this.gameLoop?.triggerHitstop(0.055);
      } else {
        this.eventBus.emit('camera:shake', { amount: 0.14 });
        this.gameLoop?.triggerHitstop(0.025);
      }

      if (tHealth.current <= 0) {
        if (tAi.archetype === 'gi_boss' && !tAi.secondStageTriggered) {
          triggerTatianeBossReveal(world, targetId, tAi, tTr, tHealth, tCombat, this.i18n);
          return;
        }
        tHealth.dead = true;
        let points = tAi.scoreValue + aCombat.comboCount * 15;
        if (aPc) {
          // Bruno's Albion Full-Loot Passive: +80 SLA & +8 HP on every defeated enemy
          if (HEROES[aPc.heroId]?.fullLootPassive) {
            points += 80;
            const aHealth = world.getComponent(attackerId, 'health');
            if (aHealth && !aHealth.dead) {
              aHealth.current = Math.min(aHealth.max, aHealth.current + 8);
            }
            spawnComicPopup(
              world,
              tTr.x,
              tTr.y - 125,
              this.i18n.t('callouts.fullLoot'),
              '#ffd400',
              20
            );
          }
          aPc.score += points;
          aPc.enemiesDefeated = (aPc.enemiesDefeated ?? 0) + 1;
        }
        spawnSparks(world, tTr.x, tTr.y - 55, '#ff6b4a', 14);
        this.eventBus.emit('combat:enemyDefeated', {
          archetype: tAi.archetype,
          isBoss: Boolean(tAi.isBoss),
          points
        });
        world.destroyEntity(targetId);
      }
    } else if (tPc) {
      tHealth.invulnTimer = 0.72;
      this.eventBus.emit('combat:playerHurt', { damage });
      this.eventBus.emit('camera:shake', { amount: 0.42 });
      this.gameLoop?.triggerHitstop(0.045);

      if (tHealth.current <= 0) {
        tHealth.dead = true;
        if (world.resources?.cabeloAvailable) {
          world.resources.cabeloAvailable = false;
          spawnShockRing(world, tTr.x, tTr.y - 54, 210, '#e11d48', 0.65);
          spawnSparks(world, tTr.x, tTr.y - 54, '#ff2e63', 20);
          spawnComicPopup(
            world,
            tTr.x,
            tTr.y - 140,
            this.i18n.t('callouts.cabeloPortal'),
            '#ff2e63',
            28
          );
          this.eventBus.emit('cabelo:triggerPortal', {
            heroId: targetId,
            score: tPc.score,
            bestCombo: tCombat.bestCombo,
            enemiesDefeated: tPc.enemiesDefeated ?? 0
          });
          return;
        }
        this.eventBus.emit('game:over', {
          score: tPc.score,
          bestCombo: tCombat.bestCombo,
          enemiesDefeated: tPc.enemiesDefeated ?? 0
        });
      }
    }
  }

  /**
   * Block incoming attack with Thiago's SLA Shield, stun & reflect damage to attacker.
   */
  _triggerShieldParry(world, heroId, attackerId, tTr, tCombat, tPc) {
    const cfg = HEROES[tPc.heroId]?.skills?.skill3 ?? HEROES.thiago.skills.skill3;
    tCombat.parryTimer = 0;
    tCombat.fury = Math.min(tCombat.maxFury, tCombat.fury + 28);

    this.eventBus.emit('sfx:shieldParry');
    this.eventBus.emit('camera:shake', { amount: 0.38 });
    this.gameLoop?.triggerHitstop(0.06);

    spawnShockRing(world, tTr.x, tTr.y - 54, 140, '#ffd400', 0.32);
    spawnSparks(world, tTr.x, tTr.y - 54, '#ffd400', 12);
    spawnComicPopup(world, tTr.x, tTr.y - 125, this.i18n.t('callouts.parry'), '#ffd400', 26);

    const aCombat = world.getComponent(attackerId, 'combat');
    const aTr = world.getComponent(attackerId, 'transform');
    if (aCombat && aTr) {
      aCombat.stunTimer = Math.max(aCombat.stunTimer, cfg.stunSeconds ?? 1.4);
      const pushDir = aTr.x >= tTr.x ? 1 : -1;
      this._applyDamage(
        world,
        heroId,
        attackerId,
        cfg.reflectDamage ?? 36,
        pushDir * 350,
        -200,
        true
      );
    }
  }

  /**
   * Release EventBus subscription.
   */
  destroy() {
    this._unsubDirect();
  }
}
