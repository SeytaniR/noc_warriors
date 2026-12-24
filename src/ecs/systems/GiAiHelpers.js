/**
 * @file GiAiHelpers.js
 * @description Modular AI state machine helpers for Setor G.I (Gestão Inteligente):
 * - Flying evasive kiting & long-range sniping for `gi_drone` audit drones.
 * - Multi-pattern boss combat (laser barrage, protocol slam, drone deployment,
 *   and parabolic audit orb sweeps) for `gi_boss` (Unidade G.I-9000).
 */

import { BOSSES, ENEMIES } from '../../data/enemies.js';
import { spawnEnemy } from '../../factories/EnemyFactory.js';
import {
  spawnComicPopup,
  spawnShockRing,
  spawnSparks,
  spawnSpriteDebris,
  spawnVfxBurst
} from '../../factories/VfxFactory.js';
import { createPhysics } from '../components/PhysicsComponent.js';
import { createProjectile } from '../components/ProjectileComponent.js';
import { createTransform } from '../components/TransformComponent.js';

/**
 * Drive aerial hover, evasive kiting flee behavior, and long-range `gi_laser`
 * sniping for flying `gi_drone` audit units.
 */
export function updateGiDroneAi(world, eid, ai, tr, ph, combat, pTr, dt, i18n) {
  const cfg = ENEMIES.gi_drone;
  const arena = world.arena ?? { width: 2560, floorY: 660 };
  const dx = pTr.x - tr.x;
  const absDx = Math.abs(dx);
  const slowMult = combat.slowTimer > 0 ? 0.45 : 1;
  const fleeRange = cfg.fleeRange ?? 230;

  // Hover gracefully ~170px above player with smooth altitude clamping
  const targetY = Math.max(155, Math.min(arena.floorY - 95, pTr.y - 175));
  const hoverWave = Math.sin((tr.x * 0.015) + combat.attackTimer * 4 + ai.stateTimer * 3) * 28;
  ph.vy = ((targetY + hoverWave) - tr.y) * 3.4;

  if (ai.state === 'hurt') {
    ai.stateTimer -= dt;
    if (ai.stateTimer <= 0) ai.state = 'chase';
    return;
  }

  if (ai.state === 'chase') {
    tr.facing = dx >= 0 ? 1 : -1;

    // Flee & climb if player gets too close, or zip across over hero's head when cornered
    if (absDx < fleeRange) {
      let fleeDir = dx >= 0 ? -1 : 1;
      if (tr.x < 170) fleeDir = 1;
      else if (tr.x > arena.width - 170) fleeDir = -1;
      ph.vx = fleeDir * ai.moveSpeed * 1.18 * slowMult;
      ph.vy = Math.min(ph.vy, -85);
      tr.facing = fleeDir;
    } else if (absDx <= ai.attackRange) {
      ai.state = 'telegraph';
      ai.attackPattern = 'gi_drone_laser';
      ai.stateTimer = ai.telegraphDuration;
      ph.vx *= 0.35;
    } else {
      ph.vx = tr.facing * ai.moveSpeed * 0.9 * slowMult;
    }
    return;
  }

  if (ai.state === 'telegraph') {
    tr.facing = dx >= 0 ? 1 : -1;
    ph.vx *= 0.72;
    ai.stateTimer -= dt * slowMult;
    if (ai.stateTimer <= 0) {
      ai.state = 'attack';
      ai.stateTimer = ai.attackDuration;
      combat.attackHitIds = [];
      _fireLaserBolt(world, eid, tr.x + tr.facing * 20, tr.y - 44, pTr.x, pTr.y - 52, {
        speed: cfg.projectileSpeed || 540,
        life: cfg.projectileLife || 1.05,
        damage: combat.baseDamage,
        radius: 13
      });
      world.eventBus.emit('sfx:batarang');
      spawnSparks(world, tr.x + tr.facing * 20, tr.y - 44, '#ef4444', 6);
      spawnComicPopup(
        world,
        tr.x,
        tr.y - 98,
        i18n.t('callouts.giDroneLaser'),
        '#38bdf8',
        18
      );
    }
    return;
  }

  if (ai.state === 'attack') {
    ai.stateTimer -= dt;
    if (ai.stateTimer <= 0) {
      ai.state = 'recover';
      ai.stateTimer = ai.recoverDuration;
    }
    return;
  }

  if (ai.state === 'recover') {
    // Back off slowly away from player after shooting
    const retreatDir = absDx < fleeRange + 80 ? (dx >= 0 ? -1 : 1) : 0;
    ph.vx = retreatDir * ai.moveSpeed * 0.75 * slowMult;
    ai.stateTimer -= dt;
    if (ai.stateTimer <= 0) {
      ai.state = 'chase';
    }
  }
}

/**
 * Trigger the dramatic Stage 2 reveal when `gi_boss` hits 0 HP the first time:
 * explodes the robot head off into spinning debris, swaps sprite to Tatiane piloting
 * furiously from the open top cockpit, refills & upgrades boss stats, and unlocks her final kit.
 */
export function triggerTatianeBossReveal(world, bossId, ai, tr, health, combat, i18n) {
  const cfg = BOSSES.gi_boss;
  ai.secondStageTriggered = true;
  ai.bossPhase = 2;
  ai.enragedAnnounced = true;
  ai.state = 'transforming';
  ai.stateTimer = 1.45;
  ai.transformFxTimer = 0.16;
  ai.slamPending = false;
  combat.activeHitbox = null;

  health.dead = false;
  health.invulnTimer = 1.55;
  health.max = Math.round(health.max * (cfg.secondStageHpMult ?? 1.15));
  health.current = health.max;
  combat.baseDamage = Math.round(combat.baseDamage * (cfg.secondStageDamageMult ?? 1.2));
  ai.scoreValue = Math.round(ai.scoreValue * 1.35);

  const spr = world.getComponent(bossId, 'sprite');
  if (spr) {
    spr.sheetKey = cfg.secondStageSheetKey;
  }

  ai.tauntKeys = [...cfg.secondStageTauntKeys];
  ai.lastTauntIdx = -1;
  ai.activeTauntText = '';
  ai.activeTauntTimer = 0;
  ai.tauntTimer = 0.72;

  world.eventBus.emit('camera:shake', { amount: 0.78 });
  world.eventBus.emit('sfx:bombExplode');
  world.eventBus.emit('sfx:npcAppear');

  // Blow the G.I-9000 robot head straight off into spinning smoking debris!
  spawnSpriteDebris(world, {
    x: tr.x,
    y: tr.y - 196,
    vx: -tr.facing * 310,
    vy: -560,
    sheetKey: 'gi_boss_sheet',
    srcX: 104,
    srcY: 8,
    srcW: 56,
    srcH: 56,
    size: 64,
    spinRate: -tr.facing * 12,
    life: 1.55
  });

  spawnVfxBurst(world, {
    x: tr.x,
    y: tr.y - 186,
    vfxFrame: 3,
    facing: tr.facing,
    size: 220,
    life: 0.42
  });
  spawnVfxBurst(world, {
    x: tr.x,
    y: tr.y - 150,
    vfxFrame: 0,
    facing: -tr.facing,
    size: 200,
    life: 0.36
  });

  spawnShockRing(world, tr.x, tr.y - 165, 240, '#ef4444', 0.48);
  spawnShockRing(world, tr.x, tr.y - 165, 195, '#ffd400', 0.42);
  spawnShockRing(world, tr.x, tr.y - 165, 150, '#38bdf8', 0.36);
  spawnSparks(world, tr.x, tr.y - 180, '#ffd400', 18);
  spawnSparks(world, tr.x, tr.y - 180, '#ef4444', 16);
  spawnComicPopup(
    world,
    tr.x,
    tr.y - 250,
    i18n.t('callouts.giBossTatianeReveal'),
    '#ffd400',
    28
  );
}

/**
 * Execute one of Unidade G.I-9000 / Tatiane's 4 automated audit boss patterns.
 */
export function beginGiBossAttack(world, eid, ai, tr, ph, combat, pTr, playerId, pHealth, i18n) {
  const pattern = ai.attackPattern || 'gi_laser_barrage';
  const phase2 = ai.bossPhase === 2;
  const muzzleX = tr.x + tr.facing * 64;
  const muzzleY = tr.y - 118;

  if (pattern === 'gi_drone_deploy') {
    const existingDrones = world.query('ai', 'health').filter((otherId) => {
      const oAi = world.getComponent(otherId, 'ai');
      const oHp = world.getComponent(otherId, 'health');
      return !oHp.dead && oAi.archetype === 'gi_drone';
    });

    const maxDrones = phase2 ? 4 : 3;
    const room = maxDrones - existingDrones.length;
    if (room > 0) {
      const count = phase2 ? Math.min(2, room) : 1;
      for (let i = 0; i < count; i++) {
        const offsetX = (i === 0 ? -1 : 1) * 90;
        const droneX = Math.max(120, Math.min((world.arena?.width ?? 2560) - 120, tr.x + offsetX));
        const droneY = Math.max(220, tr.y - 165);
        spawnEnemy(world, 'gi_drone', droneX, droneY, 1, ENEMIES);
        spawnSparks(world, droneX, droneY - 30, '#38bdf8', 12);
      }
      if (phase2) {
        // Tatiane covers her drone deployment with 2 aimed high-speed lasers
        for (const spreadY of [-20, 20]) {
          _fireLaserBolt(world, eid, muzzleX, muzzleY, pTr.x, pTr.y - 52 + spreadY, {
            speed: 620,
            life: 1.5,
            damage: Math.round(combat.baseDamage * 0.9),
            radius: 14
          });
        }
      }
      spawnShockRing(world, tr.x, tr.y - 110, phase2 ? 205 : 175, phase2 ? '#ff2e63' : '#38bdf8', 0.38);
      world.eventBus.emit('sfx:spawnAgent');
      spawnComicPopup(
        world,
        tr.x,
        tr.y - 205,
        i18n.t('callouts.giBossDeploy'),
        '#38bdf8',
        26
      );
      return;
    }
    // Fallback to laser barrage if 3 drones already orbit arena
  }

  if (pattern === 'gi_protocol_slam') {
    ai.stateTimer = 0.42;
    ph.vx = tr.facing * (phase2 ? 530 : 420);
    ph.vy = -190;
    ph.grounded = false;

    const slamRadius = phase2 ? 225 : 195;
    spawnShockRing(world, tr.x, tr.y - 46, slamRadius, phase2 ? '#ff2e63' : '#ef4444', 0.44);
    spawnSparks(world, tr.x, tr.y - 46, phase2 ? '#ffd400' : '#38bdf8', phase2 ? 20 : 16);
    world.eventBus.emit('sfx:bombExplode');
    world.eventBus.emit('camera:shake', { amount: phase2 ? 0.56 : 0.44 });
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 205,
      i18n.t('callouts.giBossSlam'),
      phase2 ? '#ff2e63' : '#ef4444',
      26
    );

    if (phase2) {
      // Tatiane Final Boss slam shoots twin ground-skimming lasers left & right!
      for (const dir of [-1, 1]) {
        _fireLaserBolt(world, eid, tr.x + dir * 40, tr.y - 46, tr.x + dir * 200, tr.y - 46, {
          speed: 620,
          life: 1.35,
          damage: Math.round(combat.baseDamage * 0.9),
          radius: 15
        });
      }
    }

    if (!pHealth.dead && Math.abs(pTr.x - tr.x) <= slamRadius && Math.abs(pTr.y - tr.y) <= 95) {
      world.eventBus.emit('combat:applyDirectHit', {
        attackerId: eid,
        targetId: playerId,
        damage: Math.round(combat.baseDamage * 1.2),
        knockbackX: Math.sign(pTr.x - tr.x || tr.facing) * 360,
        knockbackY: -270,
        heavy: true
      });
    }
    return;
  }

  if (pattern === 'gi_audit_sweep') {
    ai.stateTimer = 0.38;
    const count = phase2 ? 7 : 4;
    const baseSpeedX = phase2 ? 350 : 265;
    for (let i = 0; i < count; i++) {
      const spreadFrac = (i / Math.max(1, count - 1)) * 2 - 1;
      const vx = tr.facing * (180 + Math.abs(spreadFrac) * baseSpeedX) + spreadFrac * 150;
      const vy = -380 - (i % 2) * 115;

      const projId = world.createEntity();
      world.addComponent(
        projId,
        'transform',
        createTransform({ x: muzzleX, y: muzzleY, facing: tr.facing })
      );
      world.addComponent(
        projId,
        'physics',
        createPhysics({ vx, vy, drag: 1, gravityScale: 0.45 })
      );
      world.addComponent(
        projId,
        'projectile',
        createProjectile({
          kind: 'gi_audit_orb',
          ownerId: eid,
          team: 'enemy',
          damage: Math.round(combat.baseDamage * 0.85),
          radius: 17,
          life: 1.65
        })
      );
    }
    spawnShockRing(world, tr.x, tr.y - 80, 175, '#ef4444', 0.36);
    world.eventBus.emit('sfx:batarang');
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 205,
      i18n.t('callouts.giBossSweep'),
      '#ffd400',
      26
    );
    return;
  }

  // Default / gi_laser_barrage (3 lasers Stage 1, 5 high-speed lasers Stage 2 Tatiane)
  ai.stateTimer = 0.34;
  ph.vx = -tr.facing * 95;
  const aimX = pTr.x - muzzleX;
  const aimY = pTr.y - 52 - muzzleY;
  const baseAngle = Math.atan2(aimY, aimX || tr.facing);
  const spreads = phase2 ? [-0.32, -0.16, 0, 0.16, 0.32] : [-0.18, 0, 0.18];
  const speed = phase2 ? 660 : 570;

  for (const offset of spreads) {
    const ang = baseAngle + offset;
    _fireLaserBolt(
      world,
      eid,
      muzzleX,
      muzzleY,
      muzzleX + Math.cos(ang) * 100,
      muzzleY + Math.sin(ang) * 100,
      {
        speed,
        life: phase2 ? 1.65 : 1.55,
        damage: phase2 ? combat.baseDamage : Math.round(combat.baseDamage * 0.88),
        radius: 14
      }
    );
  }
  spawnSparks(world, muzzleX, muzzleY, '#ef4444', 12);
  world.eventBus.emit('sfx:laser');
  spawnComicPopup(
    world,
    tr.x,
    tr.y - 205,
    i18n.t('callouts.giBossLaser'),
    '#ef4444',
    26
  );
}

function _fireLaserBolt(world, ownerId, x, y, tx, ty, { speed, life, damage, radius }) {
  const dx = tx - x;
  const dy = ty - y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const facing = dx >= 0 ? 1 : -1;

  const projId = world.createEntity();
  world.addComponent(projId, 'transform', createTransform({ x, y, facing }));
  world.addComponent(
    projId,
    'physics',
    createPhysics({
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      drag: 1,
      gravityScale: 0
    })
  );
  world.addComponent(
    projId,
    'projectile',
    createProjectile({
      kind: 'gi_laser',
      ownerId,
      team: 'enemy',
      damage,
      radius,
      life
    })
  );
}
