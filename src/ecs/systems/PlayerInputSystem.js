/**
 * @file PlayerInputSystem.js
 * @description Translates unified InputManager actions into responsive 2D
 * platformer movement, variable/double jumps, coyote time, jump buffering,
 * cable dashes, 3-hit combos (including 360° spins), and modular hero skills.
 */

import { HEROES } from '../../data/heroes.js';
import { cledenirSkills } from '../skills/cledenirSkills.js';
import { thiagoSkills } from '../skills/thiagoSkills.js';
import { filipeSkills } from '../skills/filipeSkills.js';
import { brunoSkills } from '../skills/brunoSkills.js';
import { pauloSkills } from '../skills/pauloSkills.js';
import { spawnSparks } from '../../factories/VfxFactory.js';
import { CABELO_STOMACH_ACHE_SPEED_MULT } from '../../data/cabelo.js';

const HERO_SKILLS = {
  cledenir: cledenirSkills,
  thiago: thiagoSkills,
  filipe: filipeSkills,
  bruno: brunoSkills,
  paulo: pauloSkills
};

/**
 * Drives hero movement, combo sequencing, and modular skill delegation.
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

    for (const id of players) {
      const pc = world.getComponent(id, 'playerControl');
      const tr = world.getComponent(id, 'transform');
      const ph = world.getComponent(id, 'physics');
      const combat = world.getComponent(id, 'combat');
      const health = world.getComponent(id, 'health');
      const chain = world.getComponent(id, 'cableChain');
      const upg = world.getComponent(id, 'upgradeStats');

      if (health.dead) continue;

      const cfg = HEROES[pc.heroId] ?? HEROES.cledenir;
      const skillSet = HERO_SKILLS[pc.heroId] ?? HERO_SKILLS.cledenir;

      this._tickTimers(pc, combat, chain, world, dt);

      const moveDir =
        (this.input.isDown('moveRight') ? 1 : 0) -
        (this.input.isDown('moveLeft') ? 1 : 0);

      const furySpeedMult =
        combat.furyActiveTimer > 0 ? cfg.skills.ultimate.speedMult : 1;
      const versatileMult =
        combat.versatileBuffTimer > 0 ? (cfg.skills.skill2?.speedMult ?? 1.25) : 1;
      const upgradeSpeedMult = upg?.speedMult ?? 1;
      const hrSlowMult = combat.slowTimer > 0 ? 0.65 : 1;
      const stomachSlowMult =
        combat.stomachAcheTimer > 0 ? CABELO_STOMACH_ACHE_SPEED_MULT : 1;
      const cdMult = upg?.cooldownMult ?? 1;

      if (pc.dashTimer > 0) {
        ph.vx = pc.dashDir * cfg.skills.dash.speed;
        ph.vy = 0;
      } else if (moveDir !== 0) {
        tr.facing = moveDir > 0 ? 1 : -1;
        const swingFactor = combat.attackTimer > 0 ? 0.55 : 1;
        ph.vx =
          moveDir *
          pc.moveSpeed *
          furySpeedMult *
          versatileMult *
          upgradeSpeedMult *
          hrSlowMult *
          stomachSlowMult *
          swingFactor;
      } else if (!ph.grounded) {
        ph.vx *= Math.pow(0.92, dt * 60);
      }

      // Drop through elevated one-way server-rack platforms via one-tap Down (or Down + Jump)
      const floorY = world.meta?.arena?.floorY ?? 660;
      if (
        ph.grounded &&
        ((this.input.justPressed('down') && tr.y < floorY - 12) ||
          (this.input.isDown('down') && this.input.justPressed('jump')))
      ) {
        ph.dropThroughTimer = 0.24;
        ph.grounded = false;
        tr.y += 4;
        continue;
      }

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

          tr.scaleX = 0.84;
          tr.scaleY = 1.18;
          spawnSparks(world, tr.x, tr.y - 6, '#00e5ff', 5);
          world.eventBus.emit('sfx:jump');
        }
      }

      if (this.input.justReleased('jump') && ph.vy < -240) {
        ph.vy *= 0.55;
      }

      // Dash with brief invulnerability frames
      if (this.input.justPressed('dash') && combat.cooldowns.dash <= 0) {
        pc.dashTimer = cfg.skills.dash.duration;
        pc.dashDir = moveDir !== 0 ? moveDir : tr.facing;
        tr.facing = pc.dashDir;
        combat.cooldowns.dash = cfg.skills.dash.cooldown * cdMult;
        health.invulnTimer = Math.max(health.invulnTimer, 0.22);
        spawnSparks(world, tr.x, tr.y - 50, '#ffd400', 8);
        world.eventBus.emit('sfx:dash');
      }

      // 3-Hit Combo Attack with responsive input buffer & hold-to-combo support
      if (this.input.justPressed('attack')) {
        pc.attackBufferTimer = 0.14;
      }
      if ((pc.attackBufferTimer > 0 || this.input.isDown('attack')) && combat.attackTimer <= 0.03) {
        pc.attackBufferTimer = 0;
        this._startComboAttack(world, id, tr, ph, health, combat, chain, cfg, skillSet);
      }

      const ctx = { world, heroId: id, tr, ph, health, combat, chain, cfg, i18n: this.i18n };

      // Skill 1 (Garra Jacaré / Bumerangue de Crachá)
      if (this.input.justPressed('grapple') && combat.cooldowns.skill1 <= 0) {
        skillSet.castSkill1(ctx);
        if (combat.cooldowns.skill1 > 0 && cdMult !== 1) {
          combat.cooldowns.skill1 *= cdMult;
        }
      }

      // Skill 2 (Choque 90V / Bomba de Ping)
      if (this.input.justPressed('shock90v') && combat.cooldowns.skill2 <= 0) {
        skillSet.castSkill2(ctx);
        if (combat.cooldowns.skill2 > 0 && cdMult !== 1) {
          combat.cooldowns.skill2 *= cdMult;
        }
      }

      // Skill 3 (Música de Espera / Escudo SLA)
      if (this.input.justPressed('holdMusic') && combat.cooldowns.skill3 <= 0) {
        skillSet.castSkill3(ctx);
        if (combat.cooldowns.skill3 > 0 && cdMult !== 1) {
          combat.cooldowns.skill3 *= cdMult;
        }
      }

      // Ultimate (Fúria SIP / Ocarina do Plantão)
      if (
        this.input.justPressed('sipFury') &&
        combat.fury >= combat.maxFury &&
        combat.furyActiveTimer <= 0
      ) {
        skillSet.activateUltimate(ctx);
      }
    }
  }

  /**
   * Decrement cooldowns, combo windows, parry guard, and active buff timers.
   */
  _tickTimers(pc, combat, chain, world, dt) {
    if (pc.coyoteTimer > 0) pc.coyoteTimer = Math.max(0, pc.coyoteTimer - dt);
    if (pc.jumpBufferTimer > 0) pc.jumpBufferTimer = Math.max(0, pc.jumpBufferTimer - dt);
    if (pc.attackBufferTimer > 0) pc.attackBufferTimer = Math.max(0, pc.attackBufferTimer - dt);
    if (pc.dashTimer > 0) pc.dashTimer = Math.max(0, pc.dashTimer - dt);
    if (combat.parryTimer > 0) combat.parryTimer = Math.max(0, combat.parryTimer - dt);
    if (combat.versatileBuffTimer > 0) {
      combat.versatileBuffTimer = Math.max(0, combat.versatileBuffTimer - dt);
    }
    if (combat.guardianTimer > 0) {
      combat.guardianTimer = Math.max(0, combat.guardianTimer - dt);
    }
    if (combat.petDamageBuffTimer > 0) {
      combat.petDamageBuffTimer = Math.max(0, combat.petDamageBuffTimer - dt);
      if (combat.petDamageBuffTimer === 0) {
        combat.petDamageBuffMult = 1;
      }
    }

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

    if (combat.slowTimer > 0) {
      combat.slowTimer = Math.max(0, combat.slowTimer - dt);
    }

    if (combat.stomachAcheTimer > 0) {
      combat.stomachAcheTimer = Math.max(0, combat.stomachAcheTimer - dt);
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
   * Launch the next step in the active hero's 3-hit melee combo.
   */
  _startComboAttack(world, heroId, tr, ph, health, combat, chain, cfg, skillSet) {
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
      (combat.furyActiveTimer > 0 ? cfg.skills.ultimate.damageMult : 1);

    const reachMult =
      cfg.id === 'paulo' && combat.versatileBuffTimer > 0
        ? (cfg.skills.skill3?.reachMult ?? 1.22)
        : 1;
    const reach = spec.reach * reachMult;

    if (!cfg.rangedBasicAttack) {
      combat.activeHitbox = {
        // 360-degree spin attacks center the hitbox on the hero instead of offsetting forward
        offsetX: spec.spin360 ? 0 : tr.facing * (reach * 0.55),
        offsetY: -54,
        width: reach,
        height: spec.height,
        damage: Math.round(combat.baseDamage * dmgMult),
        knockbackX: tr.facing * spec.knockbackX,
        knockbackY: spec.knockbackY,
        heavy: spec.heavy
      };

      if (ph.grounded) {
        ph.vx = tr.facing * (spec.heavy ? 240 : 140);
      }
    } else {
      combat.activeHitbox = null;
      if (ph.grounded) {
        ph.vx = -tr.facing * 45;
      }
    }

    skillSet.onComboAttack({
      world,
      heroId,
      tr,
      health,
      combat,
      chain,
      cfg,
      spec,
      step,
      i18n: this.i18n
    });
  }
}
