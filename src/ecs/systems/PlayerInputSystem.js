/**
 * @file PlayerInputSystem.js
 * @description Translates unified InputManager actions into responsive 2D
 * platformer movement, variable/double jumps, coyote time, jump buffering,
 * cable dashes, 3-hit badisco combos, and Cledenir's 4 telephony skills.
 */

import { HEROES } from '../../data/heroes.js';
import {
  spawnComicPopup,
  spawnShockRing,
  spawnSparks,
  spawnVfxBurst
} from '../../factories/VfxFactory.js';

/**
 * Drives hero movement, combo sequencing, and skill activation.
 */
export class PlayerInputSystem {
  /**
   * @param {import('../../core/InputManager.js').InputManager} input - Action input source.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized callout strings.
   */
  constructor(input, i18n) {
    this.input = input;
    this.i18n = i18n;
  }

  /**
   * Process hero inputs and update cooldowns/combat timers.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    this.input.beginTick();

    const players = world.query(
      'playerControl',
      'transform',
      'physics',
      'combat',
      'health'
    );
    const cfg = HEROES.cledenir;

    for (const id of players) {
      const pc = world.getComponent(id, 'playerControl');
      const tr = world.getComponent(id, 'transform');
      const ph = world.getComponent(id, 'physics');
      const combat = world.getComponent(id, 'combat');
      const health = world.getComponent(id, 'health');
      const chain = world.getComponent(id, 'cableChain');

      if (health.dead) continue;

      this._tickTimers(pc, combat, chain, world, dt);

      // Horizontal movement (locked briefly during dash impulse)
      const moveDir =
        (this.input.isDown('moveRight') ? 1 : 0) -
        (this.input.isDown('moveLeft') ? 1 : 0);

      const furySpeedMult =
        combat.furyActiveTimer > 0 ? cfg.skills.sipFury.speedMult : 1;

      if (pc.dashTimer > 0) {
        ph.vx = pc.dashDir * cfg.skills.dash.speed;
        ph.vy = 0;
      } else if (moveDir !== 0) {
        tr.facing = moveDir > 0 ? 1 : -1;
        // Slight momentum control while swinging heavy attacks
        const swingFactor = combat.attackTimer > 0 ? 0.55 : 1;
        ph.vx = moveDir * pc.moveSpeed * furySpeedMult * swingFactor;
      } else if (!ph.grounded) {
        ph.vx *= Math.pow(0.92, dt * 60);
      }

      // Drop through one-way server rack platforms via Down + Jump
      if (this.input.isDown('down') && this.input.justPressed('jump') && ph.grounded) {
        ph.dropThroughTimer = 0.22;
        ph.grounded = false;
        tr.y += 4;
        continue;
      }

      // Jump buffer allows pressing Jump a split-second before landing
      if (this.input.justPressed('jump')) {
        pc.jumpBufferTimer = 0.12;
      }

      if (pc.jumpBufferTimer > 0) {
        const canGroundJump = ph.grounded || pc.coyoteTimer > 0;
        if (canGroundJump || pc.jumpsRemaining > 0) {
          ph.vy = -pc.jumpVelocity;
          ph.grounded = false;
          pc.coyoteTimer = 0;
          pc.jumpBufferTimer = 0;
          pc.jumpsRemaining = canGroundJump
            ? pc.maxJumps - 1
            : Math.max(0, pc.jumpsRemaining - 1);

          // Squash & stretch launch
          tr.scaleX = 0.84;
          tr.scaleY = 1.18;
          spawnSparks(world, tr.x, tr.y - 6, '#00e5ff', 5);
          world.eventBus.emit('sfx:jump');
        }
      }

      // Variable jump height when button released early
      if (this.input.justReleased('jump') && ph.vy < -240) {
        ph.vy *= 0.55;
      }

      // Cable Dash with brief invulnerability frames
      if (this.input.justPressed('dash') && combat.cooldowns.dash <= 0) {
        pc.dashTimer = cfg.skills.dash.duration;
        pc.dashDir = moveDir !== 0 ? moveDir : tr.facing;
        tr.facing = pc.dashDir;
        combat.cooldowns.dash = cfg.skills.dash.cooldown;
        health.invulnTimer = Math.max(health.invulnTimer, 0.22);
        spawnSparks(world, tr.x, tr.y - 50, '#ffd400', 8);
        world.eventBus.emit('sfx:dash');
      }

      // 3-Hit Badisco Combo Attack
      if (this.input.justPressed('attack') && combat.attackTimer <= 0.04) {
        this._startComboAttack(world, tr, ph, combat, chain, cfg);
      }

      // Skill 1: Alligator Clip Grapple
      if (this.input.justPressed('grapple') && combat.cooldowns.grapple <= 0) {
        this._castGrapple(world, id, tr, combat, chain, cfg);
      }

      // Skill 2: 90V AC Ring-Voltage Shock AoE
      if (this.input.justPressed('shock90v') && combat.cooldowns.shock90v <= 0) {
        this._castShock90v(world, id, tr, combat, cfg);
      }

      // Skill 3: Hold Music Crowd Control Aura
      if (this.input.justPressed('holdMusic') && combat.cooldowns.holdMusic <= 0) {
        this._castHoldMusic(world, id, tr, combat, cfg);
      }

      // Ultimate: SIP Trunk Fury
      if (
        this.input.justPressed('sipFury') &&
        combat.fury >= combat.maxFury &&
        combat.furyActiveTimer <= 0
      ) {
        this._activateSipFury(world, tr, combat, cfg);
      }
    }
  }

  /**
   * Decrement cooldowns, combo windows, coyote time, and active buff timers.
   */
  _tickTimers(pc, combat, chain, world, dt) {
    if (pc.coyoteTimer > 0) pc.coyoteTimer = Math.max(0, pc.coyoteTimer - dt);
    if (pc.jumpBufferTimer > 0) pc.jumpBufferTimer = Math.max(0, pc.jumpBufferTimer - dt);
    if (pc.dashTimer > 0) pc.dashTimer = Math.max(0, pc.dashTimer - dt);

    for (const key of Object.keys(combat.cooldowns)) {
      if (combat.cooldowns[key] > 0) {
        combat.cooldowns[key] = Math.max(0, combat.cooldowns[key] - dt);
      }
    }

    if (combat.attackTimer > 0) {
      combat.attackTimer = Math.max(0, combat.attackTimer - dt);
      if (combat.attackTimer === 0) {
        combat.activeHitbox = null;
        combat.attackKind = 'none';
      }
    }

    if (combat.comboResetTimer > 0) {
      combat.comboResetTimer = Math.max(0, combat.comboResetTimer - dt);
      if (combat.comboResetTimer === 0) combat.comboStep = 0;
    }

    if (combat.comboDecayTimer > 0) {
      combat.comboDecayTimer = Math.max(0, combat.comboDecayTimer - dt);
      if (combat.comboDecayTimer === 0) combat.comboCount = 0;
    }

    if (combat.furyActiveTimer > 0) {
      combat.furyActiveTimer = Math.max(0, combat.furyActiveTimer - dt);
    }

    if (combat.holdMusicTimer > 0) {
      combat.holdMusicTimer = Math.max(0, combat.holdMusicTimer - dt);
      if (combat.holdMusicTimer === 0) {
        world.eventBus.emit('music:holdMode', { active: false });
      }
    }

    if (chain) {
      if (chain.swingTimer > 0) chain.swingTimer = Math.max(0, chain.swingTimer - dt);
      if (chain.grappleTimer > 0) {
        chain.grappleTimer = Math.max(0, chain.grappleTimer - dt);
        if (chain.grappleTimer === 0) {
          chain.grappleActive = false;
          chain.grappleHookedEntityId = null;
        }
      }
    }
  }

  /**
   * Launch the next step in Cledenir's 3-hit badisco whip combo.
   */
  _startComboAttack(world, tr, ph, combat, chain, cfg) {
    const step = combat.comboStep % cfg.combo.length;
    const spec = cfg.combo[step];

    combat.comboStep = (step + 1) % cfg.combo.length;
    combat.comboResetTimer = 0.65;
    combat.attackTimer = spec.duration;
    combat.attackDuration = spec.duration;
    combat.attackKind = `combo_${step}`;
    combat.attackHitIds = [];

    const dmgMult =
      spec.damageMult *
      (combat.furyActiveTimer > 0 ? cfg.skills.sipFury.damageMult : 1);

    combat.activeHitbox = {
      offsetX: tr.facing * (spec.reach * 0.55),
      offsetY: -54,
      width: spec.reach,
      height: spec.height,
      damage: Math.round(combat.baseDamage * dmgMult),
      knockbackX: tr.facing * spec.knockbackX,
      knockbackY: spec.knockbackY,
      heavy: spec.heavy
    };

    // Slight forward lunge on ground swings
    if (ph.grounded) {
      ph.vx = tr.facing * (spec.heavy ? 240 : 140);
    }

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
  }

  /**
   * Cast Skill 1: Garra Jacaré — hooks the closest enemy in front and reels them in.
   */
  _castGrapple(world, heroId, tr, combat, chain, cfg) {
    const g = cfg.skills.grapple;
    combat.cooldowns.grapple = g.cooldown;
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
      spawnComicPopup(
        world,
        et.x,
        et.y - 110,
        this.i18n.t('callouts.grapple'),
        '#ffd400',
        22
      );
    }
  }

  /**
   * Cast Skill 2: Choque 90V AC — high-voltage AoE burst around Cledenir.
   */
  _castShock90v(world, heroId, tr, combat, cfg) {
    const s = cfg.skills.shock90v;
    combat.cooldowns.shock90v = s.cooldown;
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
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 135,
      this.i18n.t('callouts.shock90v'),
      '#00e5ff',
      30
    );

    const dmg = Math.round(
      s.damage * (combat.furyActiveTimer > 0 ? cfg.skills.sipFury.damageMult : 1)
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
  }

  /**
   * Cast Skill 3: Música de Espera — stuns/slows nearby enemies and switches music to elevator chimes.
   */
  _castHoldMusic(world, heroId, tr, combat, cfg) {
    const hm = cfg.skills.holdMusic;
    combat.cooldowns.holdMusic = hm.cooldown;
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
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 138,
      this.i18n.t('callouts.holdMusic'),
      '#e879f9',
      26
    );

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
  }

  /**
   * Trigger Ultimate: Fúria do SIP Trunk when Fury reaches 100%.
   */
  _activateSipFury(world, tr, combat, cfg) {
    combat.fury = 0;
    combat.furyActiveTimer = cfg.skills.sipFury.duration;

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
    spawnComicPopup(
      world,
      tr.x,
      tr.y - 148,
      this.i18n.t('callouts.sipFury'),
      '#ff4d4d',
      32
    );
  }
}
