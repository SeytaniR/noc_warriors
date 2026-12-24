/**
 * @file GiAiHelpers.js
 * @description Modular AI state machine helpers for Setor G.I (Gestão Inteligente):
 * - Flying evasive kiting & long-range sniping for `gi_drone` audit drones.
 * - Multi-pattern boss combat (laser barrage, protocol slam, drone deployment,
 *   and parabolic audit orb sweeps) for `gi_boss` (Unidade G.I-9000).
 */

import { ENEMIES } from '../../data/enemies.js';
import { spawnEnemy } from '../../factories/EnemyFactory.js';
import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';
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
 * Execute one of Unidade G.I-9000's 4 automated audit boss patterns.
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

    const maxDrones = 3;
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
      spawnShockRing(world, tr.x, tr.y - 110, 175, '#38bdf8', 0.38);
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
    ph.vx = tr.facing * (phase2 ? 490 : 420);
    ph.vy = -190;
    ph.grounded = false;

    spawnShockRing(world, tr.x, tr.y - 46, 195, '#ef4444', 0.44);
    spawnSparks(world, tr.x, tr.y - 46, '#38bdf8', 16);
    world.eventBus.emit('sfx:bombExplode');
    world.eventBus.emit('camera:shake', { amount: 0.44 });
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 205,
      i18n.t('callouts.giBossSlam'),
      '#ef4444',
      26
    );

    if (!pHealth.dead && Math.abs(pTr.x - tr.x) <= 195 && Math.abs(pTr.y - tr.y) <= 95) {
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
    const count = phase2 ? 6 : 4;
    const baseSpeedX = phase2 ? 320 : 265;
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

  // Default / gi_laser_barrage (3 lasers Phase 1, 5 lasers Phase 2)
  ai.stateTimer = 0.34;
  ph.vx = -tr.facing * 95;
  const aimX = pTr.x - muzzleX;
  const aimY = pTr.y - 52 - muzzleY;
  const baseAngle = Math.atan2(aimY, aimX || tr.facing);
  const spreads = phase2 ? [-0.28, -0.14, 0, 0.14, 0.28] : [-0.18, 0, 0.18];
  const speed = phase2 ? 620 : 570;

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
        life: 1.55,
        damage: Math.round(combat.baseDamage * 0.88),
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
