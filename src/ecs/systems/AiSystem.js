/**
 * @file AiSystem.js
 * @description Enemy & Boss AI state machine driving ISP Field Technicians (`field_tech`),
 * short-range Internet Sales Reps (`sales_rep`), HR Analysts (`hr_analyst`),
 * and multi-pattern Bosses (`field_supervisor`, `sales_supervisor`, `hr_manager`)
 * with periodic in-battle comic speech bubbles (`tauntKeys`).
 * Handles chase, attack telegraphing (for fair dodge/parry readability),
 * melee/ranged/support/boss attacks, stun/slow debuffs, and grapple pull resistance.
 */

import { ENEMIES } from '../../data/enemies.js';
import { spawnEnemy } from '../../factories/EnemyFactory.js';
import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';
import { createPhysics } from '../components/PhysicsComponent.js';
import { createProjectile } from '../components/ProjectileComponent.js';
import { createTransform } from '../components/TransformComponent.js';
import { beginGiBossAttack, updateGiDroneAi } from './GiAiHelpers.js';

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

      if (ai.isBoss || (ai.tauntKeys && ai.tauntKeys.length > 0)) {
        this._tickBossSpeechBubble(ai, dt);
      }

      if (combat.slowTimer > 0) combat.slowTimer = Math.max(0, combat.slowTimer - dt);

      // Reeled toward Cledenir when hooked by Garra Jacaré (Bosses resist interrupt & keep fighting)
      if (combat.grapplePullTimer > 0) {
        combat.grapplePullTimer = Math.max(0, combat.grapplePullTimer - dt);
        const targetX = pTr.x + pTr.facing * 72;
        tr.x += (targetX - tr.x) * Math.min(1, dt * (ai.isBoss ? 2.5 : 14));
        tr.y += (pTr.y - tr.y) * Math.min(1, dt * (ai.isBoss ? 2 : 10));
        if (!ai.isBoss) {
          ph.vx = 0;
          ph.vy = 0;
          combat.activeHitbox = null;
          ai.slamPending = false;
          continue;
        }
      }

      // Stunned by Hold Music or heavy impact (Bosses convert stun into brief slow instead of hurt-lock)
      if (combat.stunTimer > 0) {
        if (ai.isBoss) {
          combat.slowTimer = Math.max(combat.slowTimer, 1.1);
          combat.stunTimer = 0;
        } else {
          combat.stunTimer = Math.max(0, combat.stunTimer - dt);
          ai.state = 'hurt';
          combat.activeHitbox = null;
          ai.slamPending = false;
          continue;
        }
      }

      if (pHealth.dead) {
        ai.state = 'idle';
        combat.activeHitbox = null;
        ai.slamPending = false;
        continue;
      }

      // LP Blue Goblin BGP Heist movement is driven by LpBgpEventSystem (while keeping stun/grapple/taunts)
      if (ai.archetype === 'lp_goblin') {
        continue;
      }

      // Flying G.I Audit Drone movement/flee/sniping driven cleanly by modular GiAiHelpers
      if (ai.archetype === 'gi_drone') {
        updateGiDroneAi(world, eid, ai, tr, ph, combat, pTr, dt, this.i18n);
        continue;
      }

      // Trigger Boss Phase 2 Enrage at <= 50% HP (`gi_boss` transitions exclusively at 0 HP -> Tatiane reveal)
      if (
        ai.isBoss &&
        (ai.archetype === 'field_supervisor' ||
          ai.archetype === 'sales_supervisor' ||
          ai.archetype === 'hr_manager') &&
        ai.bossPhase === 1 &&
        health.current / Math.max(1, health.max) <= 0.5
      ) {
        ai.bossPhase = 2;
        ai.enragedAnnounced = true;
        const isSalesBoss = ai.archetype === 'sales_supervisor';
        const isHrBoss = ai.archetype === 'hr_manager';
        const isGiBoss = ai.archetype === 'gi_boss';
        const enrageColor = isSalesBoss ? '#ffd400' : isHrBoss ? '#ec4899' : '#ff3b30';
        const enrageKey = isSalesBoss
          ? 'callouts.salesBossEnrage'
          : isHrBoss
            ? 'callouts.hrBossEnrage'
            : isGiBoss
              ? 'callouts.giBossEnrage'
              : 'callouts.supervisorEnrage';
        world.eventBus.emit('camera:shake', { amount: 0.42 });
        world.eventBus.emit('sfx:npcAppear');
        spawnShockRing(world, tr.x, tr.y - 80, 210, enrageColor, 0.45);
        spawnSparks(
          world,
          tr.x,
          tr.y - 80,
          isSalesBoss ? '#f97316' : isHrBoss ? '#06b6d4' : isGiBoss ? '#38bdf8' : '#ffd400',
          18
        );
        spawnComicPopup(
          world,
          tr.x,
          tr.y - 210,
          this.i18n.t(enrageKey),
          enrageColor,
          28
        );
      }

      // Resolve Field Supervisor aerial slam landing shockwave
      if (ai.slamPending && ph.grounded && ph.vy >= 0) {
        ai.slamPending = false;
        combat.activeHitbox = null;
        ph.vx *= 0.25;
        ai.state = 'recover';
        ai.stateTimer = ai.recoverDuration;

        world.eventBus.emit('sfx:bombExplode');
        world.eventBus.emit('camera:shake', { amount: 0.45 });
        spawnShockRing(world, tr.x, tr.y - 16, 175, '#f97316', 0.42);
        spawnSparks(world, tr.x, tr.y - 24, '#ffd400', 16);

        // Emit outward bouncing safety cones on slam impact for ranged pressure
        for (const dir of [-1, 1]) {
          const coneId = world.createEntity();
          world.addComponent(
            coneId,
            'transform',
            createTransform({ x: tr.x + dir * 28, y: tr.y - 42, facing: dir })
          );
          world.addComponent(
            coneId,
            'physics',
            createPhysics({ vx: dir * 420, vy: -340, drag: 0.99, gravityScale: 0.78 })
          );
          world.addComponent(
            coneId,
            'projectile',
            createProjectile({
              kind: 'safety_cone',
              ownerId: eid,
              team: 'enemy',
              damage: Math.round(combat.baseDamage * 0.72),
              radius: 20,
              life: 1.3
            })
          );
        }

        if (!pHealth.dead && Math.abs(pTr.x - tr.x) <= 175 && Math.abs(pTr.y - tr.y) <= 85) {
          world.eventBus.emit('combat:applyDirectHit', {
            attackerId: eid,
            targetId: playerId,
            damage: Math.round(combat.baseDamage * 1.15),
            knockbackX: Math.sign(pTr.x - tr.x || tr.facing) * 340,
            knockbackY: -260,
            heavy: true
          });
        }
        continue;
      }

      if (ai.rangedSnipeCooldown > 0) {
        ai.rangedSnipeCooldown = Math.max(0, ai.rangedSnipeCooldown - dt);
      }

      const dx = pTr.x - tr.x;
      const dy = pTr.y - tr.y;
      const absDx = Math.abs(dx);
      const slowMult = combat.slowTimer > 0 ? 0.38 : 1;
      const phaseSpeedMult =
        ai.isBoss && ai.bossPhase === 2
          ? ai.archetype === 'sales_supervisor'
            ? 1.2
            : ai.archetype === 'gi_boss'
              ? 1.28
              : 1.18
          : 1;

      if (ai.state === 'transforming') {
        ph.vx *= 0.75;
        ai.stateTimer -= dt;
        ai.transformFxTimer = (ai.transformFxTimer ?? 0) - dt;
        if (ai.transformFxTimer <= 0) {
          ai.transformFxTimer = 0.18;
          spawnSparks(world, tr.x, tr.y - 175, Math.random() < 0.5 ? '#ffd400' : '#ff2e63', 8);
          spawnShockRing(world, tr.x, tr.y - 165, 115, '#ff2e63', 0.25);
        }
        if (ai.stateTimer <= 0) {
          ai.state = 'chase';
          ai.rangedSnipeCooldown = 0.25;
        }
        continue;
      }

      if (ai.state === 'hurt') {
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0 || ai.isBoss) ai.state = 'chase';
      } else if (ai.state === 'chase') {
        tr.facing = dx >= 0 ? 1 : -1;

        const dyThreshold =
          ai.archetype === 'sales_supervisor'
            ? 150
            : ai.archetype === 'gi_boss'
              ? 170
              : ai.archetype === 'hr_manager'
                ? 145
                : ai.isBoss
                  ? 140
                  : ai.archetype === 'sales_rep' || ai.archetype === 'hr_analyst'
                    ? 115
                    : 95;
        if (absDx <= ai.attackRange && Math.abs(dy) < dyThreshold) {
          ai.state = 'telegraph';
          if (ai.isBoss && ai.archetype === 'field_supervisor') {
            const patterns = ['ladder_charge', 'ladder_slam', 'cone_toss'];
            ai.attackPattern = patterns[ai.patternIndex % patterns.length];
            ai.patternIndex += 1;
            ai.stateTimer = Math.max(
              0.36,
              ai.telegraphDuration * (ai.bossPhase === 2 ? 0.85 : 1)
            );
          } else if (ai.isBoss && ai.archetype === 'sales_supervisor') {
            const patterns = ['os_fan', 'os_rain', 'sales_dash'];
            ai.attackPattern = patterns[ai.patternIndex % patterns.length];
            ai.patternIndex += 1;
            ai.stateTimer = Math.max(
              0.34,
              ai.telegraphDuration * (ai.bossPhase === 2 ? 0.84 : 1)
            );
          } else if (ai.isBoss && ai.archetype === 'hr_manager') {
            const patterns = ['hr_stamp', 'hr_meeting', 'hr_summon'];
            ai.attackPattern = patterns[ai.patternIndex % patterns.length];
            ai.patternIndex += 1;
            ai.stateTimer = Math.max(
              0.35,
              ai.telegraphDuration * (ai.bossPhase === 2 ? 0.85 : 1)
            );
          } else if (ai.isBoss && ai.archetype === 'gi_boss') {
            const patterns = [
              'gi_laser_barrage',
              'gi_protocol_slam',
              'gi_drone_deploy',
              'gi_audit_sweep'
            ];
            ai.attackPattern = patterns[ai.patternIndex % patterns.length];
            ai.patternIndex += 1;
            ai.stateTimer = Math.max(
              0.28,
              ai.telegraphDuration * (ai.bossPhase === 2 ? 0.76 : 1)
            );
          } else {
            ai.attackPattern = 'default';
            ai.stateTimer = ai.telegraphDuration;
          }
          ph.vx *= 0.25;
        } else if (
          ai.isBoss &&
          absDx > ai.attackRange &&
          absDx <= 860 &&
          ai.rangedSnipeCooldown <= 0
        ) {
          // Every boss applies long-range projectile pressure when player kites far away
          ai.state = 'telegraph';
          ai.rangedSnipeCooldown = ai.bossPhase === 2
            ? ai.archetype === 'gi_boss'
              ? 1.35
              : 1.5
            : 2.2;
          if (ai.archetype === 'field_supervisor') {
            ai.attackPattern = 'cone_toss';
          } else if (ai.archetype === 'sales_supervisor') {
            ai.attackPattern = 'os_fan';
          } else if (ai.archetype === 'hr_manager') {
            ai.attackPattern = 'hr_meeting';
          } else {
            ai.attackPattern = 'gi_laser_barrage';
          }
          ai.stateTimer = Math.max(
            0.34,
            ai.telegraphDuration * (ai.bossPhase === 2 ? 0.84 : 1)
          );
          ph.vx *= 0.25;
        } else {
          ph.vx = tr.facing * ai.moveSpeed * phaseSpeedMult * slowMult;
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
          this._beginAttack(world, eid, ai, tr, ph, combat, pTr, playerId, pHealth);
        }
      } else if (ai.state === 'attack') {
        ai.stateTimer -= dt;
        if (ai.stateTimer <= 0) {
          combat.activeHitbox = null;
          ai.state = 'recover';
          ai.stateTimer =
            ai.archetype === 'gi_boss' && ai.bossPhase === 2
              ? ai.recoverDuration * 0.78
              : ai.recoverDuration;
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
   * Cycle in-battle comic speech bubbles for any Boss with configured `tauntKeys`.
   */
  _tickBossSpeechBubble(ai, dt) {
    if (ai.activeTauntTimer > 0) {
      ai.activeTauntTimer = Math.max(0, ai.activeTauntTimer - dt);
      if (ai.activeTauntTimer === 0) {
        ai.activeTauntText = '';
      }
      return;
    }
    if (!ai.tauntKeys || ai.tauntKeys.length === 0) return;

    ai.tauntTimer -= dt;
    if (ai.tauntTimer <= 0) {
      const idx =
        ai.lastTauntIdx < 0
          ? Math.floor(Math.random() * ai.tauntKeys.length)
          : (ai.lastTauntIdx + 1) % ai.tauntKeys.length;
      ai.lastTauntIdx = idx;
      ai.activeTauntText = this.i18n.t(ai.tauntKeys[idx]);
      ai.activeTauntTimer = 3.2;
      ai.tauntTimer = 4.2 + Math.random() * 1.8;
    }
  }

  /**
   * Transition enemy or boss from telegraph windup into active attack execution.
   */
  _beginAttack(world, eid, ai, tr, ph, combat, pTr, playerId, pHealth) {
    ai.state = 'attack';
    ai.stateTimer = ai.attackDuration;
    combat.attackHitIds = [];

    if (ai.isBoss && ai.archetype === 'field_supervisor') {
      this._beginBossAttack(world, eid, ai, tr, ph, combat, pTr);
      return;
    }

    if (ai.isBoss && ai.archetype === 'sales_supervisor') {
      this._beginSalesBossAttack(world, eid, ai, tr, ph, combat, pTr);
      return;
    }

    if (ai.isBoss && ai.archetype === 'hr_manager') {
      this._beginHrBossAttack(world, eid, ai, tr, ph, combat, pTr, playerId, pHealth);
      return;
    }

    if (ai.isBoss && ai.archetype === 'gi_boss') {
      beginGiBossAttack(world, eid, ai, tr, ph, combat, pTr, playerId, pHealth, this.i18n);
      return;
    }

    if (ai.archetype === 'hr_analyst') {
      this._beginHrAnalystAttack(world, eid, tr, ph, combat, pTr, playerId, pHealth);
      return;
    }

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

  /**
   * Execute Field Supervisor Boss multi-pattern attacks (Charge, Aerial Slam, Cone Barrage).
   */
  _beginBossAttack(world, eid, ai, tr, ph, combat, pTr) {
    tr.facing = pTr.x >= tr.x ? 1 : -1;

    if (ai.attackPattern === 'ladder_charge') {
      ai.stateTimer = 0.42;
      ph.vx = tr.facing * (ai.bossPhase === 2 ? 600 : 520);
      combat.activeHitbox = {
        offsetX: tr.facing * 64,
        offsetY: -68,
        width: 156,
        height: 104,
        damage: combat.baseDamage,
        knockbackX: tr.facing * 380,
        knockbackY: -220,
        heavy: true
      };
      world.eventBus.emit('camera:shake', { amount: 0.2 });
      spawnComicPopup(
        world,
        tr.x,
        tr.y - 195,
        this.i18n.t('callouts.supervisorCharge'),
        '#f97316',
        26
      );
      return;
    }

    if (ai.attackPattern === 'ladder_slam') {
      ai.stateTimer = 1.4;
      ai.slamPending = true;
      ph.vy = -640;
      ph.grounded = false;
      ph.vx = Math.max(-360, Math.min(360, (pTr.x - tr.x) * 1.45));
      spawnComicPopup(
        world,
        tr.x,
        tr.y - 205,
        this.i18n.t('callouts.supervisorSlam'),
        '#ff3b30',
        26
      );
      return;
    }

    // Default / Pattern 3: cone_toss (parabolic bouncing orange safety cones)
    ai.stateTimer = 0.3;
    ph.vx = -tr.facing * 120;
    const isLongRange = Math.abs(pTr.x - tr.x) > 360;
    const vxMults = ai.bossPhase === 2 ? [0.65, 1.0, 1.35] : [0.75, 1.18];
    const baseSpeedX = isLongRange ? 540 : 340;
    const vys = isLongRange
      ? ai.bossPhase === 2
        ? [-260, -330, -390]
        : [-280, -350]
      : ai.bossPhase === 2
        ? [-380, -490, -560]
        : [-410, -520];
    const coneDamage = Math.round(combat.baseDamage * 0.78);

    for (let i = 0; i < vxMults.length; i++) {
      const projId = world.createEntity();
      world.addComponent(
        projId,
        'transform',
        createTransform({ x: tr.x + tr.facing * 36, y: tr.y - 96, facing: tr.facing })
      );
      world.addComponent(
        projId,
        'physics',
        createPhysics({
          vx: tr.facing * baseSpeedX * vxMults[i],
          vy: vys[i],
          drag: 0.99,
          gravityScale: isLongRange ? 0.58 : 0.85
        })
      );
      world.addComponent(
        projId,
        'projectile',
        createProjectile({
          kind: 'safety_cone',
          ownerId: eid,
          team: 'enemy',
          damage: coneDamage,
          radius: 20,
          life: isLongRange ? 1.85 : 1.55
        })
      );
    }

    world.eventBus.emit('sfx:batarang');
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 195,
      this.i18n.t('callouts.supervisorCones'),
      '#ffd400',
      24
    );
  }

  /**
   * Execute B2B Sales Supervisor ranged Boss patterns (O.S Fan, Parabolic O.S Rain, Executive Dash).
   */
  _beginSalesBossAttack(world, eid, ai, tr, ph, combat, pTr) {
    tr.facing = pTr.x >= tr.x ? 1 : -1;
    const muzzleX = tr.x + tr.facing * 32;
    const muzzleY = tr.y - 92;

    if (ai.attackPattern === 'os_fan') {
      ai.stateTimer = 0.32;
      ph.vx = -tr.facing * 90;

      const aimX = pTr.x - muzzleX;
      const aimY = pTr.y - 52 - muzzleY;
      const baseAngle = Math.atan2(aimY, aimX || tr.facing);
      const speed = 540;
      const spreads =
        ai.bossPhase === 2 ? [-0.36, -0.18, 0, 0.18, 0.36] : [-0.24, 0, 0.24];

      for (const offset of spreads) {
        const ang = baseAngle + offset;
        const projId = world.createEntity();
        world.addComponent(
          projId,
          'transform',
          createTransform({ x: muzzleX, y: muzzleY, facing: tr.facing })
        );
        world.addComponent(
          projId,
          'physics',
          createPhysics({
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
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
            radius: 19,
            life: 1.45
          })
        );
      }

      world.eventBus.emit('sfx:batarang');
      spawnComicPopup(
        world,
        tr.x,
        tr.y - 195,
        this.i18n.t('callouts.salesBossFan'),
        '#fef08a',
        26
      );
      return;
    }

    if (ai.attackPattern === 'os_rain') {
      ai.stateTimer = 0.34;
      ph.vx = -tr.facing * 240;

      const vxMults =
        ai.bossPhase === 2 ? [0.45, 0.72, 0.98, 1.22, 1.45, 1.68] : [0.55, 0.85, 1.15, 1.45];
      const vys =
        ai.bossPhase === 2 ? [-450, -500, -545, -565, -525, -475] : [-470, -520, -550, -500];
      const rainDmg = Math.round(combat.baseDamage * 0.85);

      for (let i = 0; i < vxMults.length; i++) {
        const projId = world.createEntity();
        world.addComponent(
          projId,
          'transform',
          createTransform({ x: muzzleX, y: muzzleY, facing: tr.facing })
        );
        world.addComponent(
          projId,
          'physics',
          createPhysics({
            vx: tr.facing * 320 * vxMults[i],
            vy: vys[i],
            drag: 0.99,
            gravityScale: 0.72
          })
        );
        world.addComponent(
          projId,
          'projectile',
          createProjectile({
            kind: 'os_sheet',
            ownerId: eid,
            team: 'enemy',
            damage: rainDmg,
            radius: 18,
            life: 1.5
          })
        );
      }

      world.eventBus.emit('sfx:batarang');
      spawnComicPopup(
        world,
        tr.x,
        tr.y - 195,
        this.i18n.t('callouts.salesBossRain'),
        '#ffd400',
        26
      );
      return;
    }

    // Pattern 3: sales_dash (executive lunge + two trailing O.S sheets)
    ai.stateTimer = 0.38;
    ph.vx = tr.facing * (ai.bossPhase === 2 ? 580 : 500);
    combat.activeHitbox = {
      offsetX: tr.facing * 56,
      offsetY: -64,
      width: 132,
      height: 96,
      damage: combat.baseDamage,
      knockbackX: tr.facing * 330,
      knockbackY: -200,
      heavy: true
    };

    for (const dir of [-1, 1]) {
      const projId = world.createEntity();
      world.addComponent(
        projId,
        'transform',
        createTransform({ x: tr.x, y: tr.y - 78, facing: dir })
      );
      world.addComponent(
        projId,
        'physics',
        createPhysics({
          vx: dir * tr.facing * 360,
          vy: -120,
          drag: 1,
          gravityScale: 0.25
        })
      );
      world.addComponent(
        projId,
        'projectile',
        createProjectile({
          kind: 'os_sheet',
          ownerId: eid,
          team: 'enemy',
          damage: Math.round(combat.baseDamage * 0.85),
          radius: 18,
          life: 0.85
        })
      );
    }

    world.eventBus.emit('camera:shake', { amount: 0.22 });
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 195,
      this.i18n.t('callouts.salesBossDash'),
      '#f97316',
      26
    );
  }

  /**
   * Execute HR Analyst support/disruptor pulse ("Dinâmica de Grupo"):
   * slows & pokes nearby heroes while motivating (healing) nearby hostile allies.
   */
  _beginHrAnalystAttack(world, eid, tr, ph, combat, pTr, playerId, pHealth) {
    ph.vx *= 0.2;
    const pulseRadius = 165;
    const healRadius = 240;

    world.eventBus.emit('sfx:npcAppear');
    spawnShockRing(world, tr.x, tr.y - 54, pulseRadius, '#ec4899', 0.42);
    spawnSparks(world, tr.x, tr.y - 54, '#06b6d4', 12);
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 126,
      this.i18n.t('callouts.hrMeeting'),
      '#ec4899',
      20
    );

    if (pHealth && !pHealth.dead && Math.hypot(pTr.x - tr.x, pTr.y - tr.y) <= pulseRadius) {
      world.eventBus.emit('combat:applyDirectHit', {
        attackerId: eid,
        targetId: playerId,
        damage: combat.baseDamage,
        knockbackX: Math.sign(pTr.x - tr.x || tr.facing) * 160,
        knockbackY: -90,
        heavy: false
      });
      const pCombat = world.getComponent(playerId, 'combat');
      if (pCombat) {
        pCombat.slowTimer = Math.max(pCombat.slowTimer, 2.0);
      }
    }

    // Motivate (heal) injured teammates nearby
    for (const allyId of world.query('ai', 'health', 'transform')) {
      if (allyId === eid) continue;
      const allyHealth = world.getComponent(allyId, 'health');
      if (allyHealth.dead || allyHealth.current >= allyHealth.max) continue;
      const allyTr = world.getComponent(allyId, 'transform');
      if (Math.hypot(allyTr.x - tr.x, allyTr.y - tr.y) <= healRadius) {
        const before = allyHealth.current;
        allyHealth.current = Math.min(allyHealth.max, allyHealth.current + 14);
        const healed = allyHealth.current - before;
        if (healed > 0) {
          spawnSparks(world, allyTr.x, allyTr.y - 54, '#22c55e', 8);
          spawnComicPopup(world, allyTr.x, allyTr.y - 108, `+${healed}`, '#22c55e', 18);
        }
      }
    }
  }

  /**
   * Execute João Lopes HR Manager Boss patterns (Giant Stamp Slam, Mandatory Sync Barrage, Onboarding Squad).
   */
  _beginHrBossAttack(world, eid, ai, tr, ph, combat, pTr) {
    tr.facing = pTr.x >= tr.x ? 1 : -1;
    const muzzleX = tr.x + tr.facing * 34;
    const muzzleY = tr.y - 90;

    if (ai.attackPattern === 'hr_stamp') {
      ai.stateTimer = 0.4;
      ph.vx = tr.facing * (ai.bossPhase === 2 ? 480 : 420);
      combat.activeHitbox = {
        offsetX: tr.facing * 62,
        offsetY: -66,
        width: 150,
        height: 108,
        damage: combat.baseDamage,
        knockbackX: tr.facing * 360,
        knockbackY: -220,
        heavy: true
      };
      spawnShockRing(world, tr.x + tr.facing * 56, tr.y - 24, 165, '#ec4899', 0.36);
      world.eventBus.emit('camera:shake', { amount: 0.26 });
      spawnComicPopup(
        world,
        tr.x,
        tr.y - 195,
        this.i18n.t('callouts.hrBossStamp'),
        '#ec4899',
        26
      );
      return;
    }

    if (ai.attackPattern === 'hr_summon') {
      ai.stateTimer = 0.36;
      ph.vx = -tr.facing * 180;

      const aliveAllies = world.query('ai', 'health').filter((otherId) => {
        return otherId !== eid && !world.getComponent(otherId, 'health').dead;
      });

      const desiredAdds = ai.bossPhase === 2 ? 2 : 1;
      const room = Math.max(0, 3 - aliveAllies.length);
      const summonCount = Math.min(desiredAdds, room);

      if (summonCount > 0) {
        const floorY = world.meta?.arena?.floorY ?? tr.y;
        const arenaW = world.meta?.arena?.width ?? 1680;
        for (let i = 0; i < summonCount; i++) {
          const offset = (i === 0 ? 1 : -1) * (120 + i * 45);
          const sx = Math.max(140, Math.min(arenaW - 140, tr.x + offset));
          spawnEnemy(world, 'hr_analyst', sx, floorY, 1);
          spawnShockRing(world, sx, floorY - 50, 110, '#22c55e', 0.35);
          spawnSparks(world, sx, floorY - 55, '#06b6d4', 10);
        }
        world.eventBus.emit('sfx:npcAppear');
        spawnComicPopup(
          world,
          tr.x,
          tr.y - 195,
          this.i18n.t('callouts.hrBossSummon'),
          '#22c55e',
          26
        );
        return;
      }
      // Fall through to hr_meeting memo barrage if ally cap is reached
    }

    // Pattern 2 / fallback: hr_meeting (Mandated Alignment Sync firing slowing hr_memo sheets)
    ai.stateTimer = 0.34;
    ph.vx = -tr.facing * 100;
    const aimX = pTr.x - muzzleX;
    const aimY = pTr.y - 52 - muzzleY;
    const baseAngle = Math.atan2(aimY, aimX || tr.facing);
    const speed = 480;
    const spreads =
      ai.bossPhase === 2 ? [-0.34, -0.17, 0, 0.17, 0.34] : [-0.22, 0, 0.22];
    const memoDmg = Math.round(combat.baseDamage * 0.82);

    for (const offset of spreads) {
      const ang = baseAngle + offset;
      const projId = world.createEntity();
      world.addComponent(
        projId,
        'transform',
        createTransform({ x: muzzleX, y: muzzleY, facing: tr.facing })
      );
      world.addComponent(
        projId,
        'physics',
        createPhysics({
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          drag: 1,
          gravityScale: 0
        })
      );
      world.addComponent(
        projId,
        'projectile',
        createProjectile({
          kind: 'hr_memo',
          ownerId: eid,
          team: 'enemy',
          damage: memoDmg,
          radius: 19,
          life: 1.5
        })
      );
    }

    spawnShockRing(world, tr.x, tr.y - 70, 180, '#06b6d4', 0.4);
    world.eventBus.emit('sfx:batarang');
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 195,
      this.i18n.t('callouts.hrBossMeeting'),
      '#06b6d4',
      26
    );
  }
}
