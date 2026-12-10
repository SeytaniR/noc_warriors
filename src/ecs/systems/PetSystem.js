/**
 * @file PetSystem.js
 * @description Drives NOC Intern Pets (Gilbert & João) through their errand loop:
 * sprinting off the arena floor, waiting off-screen, sprinting back carrying an
 * energy drink, delivering HP recovery (João) or temporary damage boost (Gilbert),
 * and briefly following the hero before repeating.
 */

import { PETS, DEFAULT_PET_ID } from '../../data/pets.js';
import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';

/**
 * Simulates Intern Pet movement, off-map errands, and energy-drink buff delivery.
 */
export class PetSystem {
  /**
   * @param {object} arenaConfig - Arena bounds and floor elevation.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized popup strings.
   * @param {import('../../core/EventBus.js').EventBus | null} [eventBus=null] - Shared event bus.
   */
  constructor(arenaConfig, i18n, eventBus = null) {
    this.arena = arenaConfig;
    this.i18n = i18n;
    this.eventBus = eventBus;
  }

  /**
   * Reset transient system state between runs.
   */
  reset() {
    // Pet state lives on PetComponent entities cleared with the World.
  }

  /**
   * Advance all active Intern Pet entities.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const fallbackHero = world.query('playerControl', 'transform', 'health', 'combat')[0] ?? null;

    for (const id of world.query('pet', 'transform', 'sprite')) {
      const pet = world.getComponent(id, 'pet');
      const tr = world.getComponent(id, 'transform');
      const sprite = world.getComponent(id, 'sprite');
      const cfg = PETS[pet.petId] ?? PETS[DEFAULT_PET_ID];

      const heroId =
        pet.ownerId !== null && world.getComponent(pet.ownerId, 'transform')
          ? pet.ownerId
          : fallbackHero;
      if (heroId === null) continue;

      const heroTr = world.getComponent(heroId, 'transform');
      const heroHealth = world.getComponent(heroId, 'health');
      const heroCombat = world.getComponent(heroId, 'combat');
      if (!heroTr || !heroHealth || !heroCombat) continue;

      if (heroHealth.dead) {
        sprite.frame = 0;
        continue;
      }

      if (pet.attackCooldownTimer > 0) {
        pet.attackCooldownTimer = Math.max(0, pet.attackCooldownTimer - dt);
      }
      if (pet.attackAnimTimer > 0) {
        pet.attackAnimTimer = Math.max(0, pet.attackAnimTimer - dt);
      }

      if (pet.state === 'leaving') {
        this._updateLeaving(world, pet, tr, sprite, cfg, dt);
      } else if (pet.state === 'away') {
        this._updateAway(pet, tr, sprite, cfg, dt);
      } else if (pet.state === 'returning') {
        this._updateReturning(world, pet, tr, sprite, cfg, heroTr, heroHealth, heroCombat, dt);
      } else if (pet.state === 'delivering') {
        this._updateDelivering(pet, tr, sprite, cfg, heroTr, dt);
      } else if (pet.state === 'following') {
        this._updateFollowing(world, pet, tr, sprite, cfg, heroTr, heroId, dt);
      }
    }
  }

  /** Sprint toward nearest arena boundary to fetch an energy drink. */
  _updateLeaving(world, pet, tr, sprite, cfg, dt) {
    if (!pet.announcedLeave) {
      pet.announcedLeave = true;
      pet.exitDir = tr.x < this.arena.width * 0.5 ? -1 : 1;
      this.eventBus?.emit('sfx:petRun', { petId: cfg.id });
      spawnComicPopup(
        world,
        Math.max(120, Math.min(this.arena.width - 120, tr.x)),
        this.arena.floorY - 108,
        this.i18n.t(cfg.leaveCalloutKey),
        cfg.accentColor,
        20
      );
    }

    tr.facing = pet.exitDir;
    tr.y = this.arena.floorY;
    tr.x += pet.exitDir * cfg.runSpeed * dt;
    sprite.frame = 1;
    sprite.opacity = 1;
    pet.animTimer += dt;

    if (tr.x < -70 || tr.x > this.arena.width + 70) {
      pet.state = 'away';
      pet.timer = cfg.awayDuration;
      sprite.opacity = 0;
    }
  }

  /** Wait off-screen while buying/grabbing the energy drink. */
  _updateAway(pet, tr, sprite, cfg, dt) {
    sprite.opacity = 0;
    pet.timer = Math.max(0, pet.timer - dt);
    if (pet.timer <= 0) {
      pet.state = 'returning';
      tr.x = pet.exitDir > 0 ? this.arena.width + 55 : -55;
      tr.y = this.arena.floorY;
      sprite.opacity = 1;
      sprite.frame = 2;
      pet.animTimer = 0;
    }
  }

  /** Sprint back onto the arena carrying the energy drink until reaching the hero. */
  _updateReturning(world, pet, tr, sprite, cfg, heroTr, heroHealth, heroCombat, dt) {
    const dx = heroTr.x - tr.x;
    const dir = dx >= 0 ? 1 : -1;
    tr.facing = dir;
    tr.y = this.arena.floorY;
    tr.x += dir * (cfg.runSpeed * 1.12) * dt;
    sprite.frame = 2;
    sprite.opacity = 1;
    pet.animTimer += dt;

    if (Math.abs(heroTr.x - tr.x) <= 80) {
      pet.state = 'delivering';
      pet.timer = cfg.deliverDuration;
      pet.deliveredCount += 1;
      sprite.frame = 3;
      this._deliverEnergyDrink(world, cfg, heroTr, heroHealth, heroCombat);
    }
  }

  /** Present the energy drink and hold celebratory pose briefly. */
  _updateDelivering(pet, tr, sprite, cfg, heroTr, dt) {
    tr.facing = heroTr.x >= tr.x ? 1 : -1;
    tr.y = this.arena.floorY;
    sprite.frame = 3;
    sprite.opacity = 1;
    pet.timer = Math.max(0, pet.timer - dt);
    if (pet.timer <= 0) {
      pet.state = 'following';
      pet.timer = cfg.cooldownDuration;
      sprite.frame = 0;
    }
  }

  /**
   * Trail behind the hero and occasionally bonk nearby floor enemies for light
   * helper damage until it is time to run out for another energy drink.
   */
  _updateFollowing(world, pet, tr, sprite, cfg, heroTr, heroId, dt) {
    tr.y = this.arena.floorY;
    sprite.opacity = 1;

    const target = this._findAssistTarget(world, heroTr, tr, cfg);
    if (target) {
      const dxEnemy = target.x - tr.x;
      const absDx = Math.abs(dxEnemy);
      const dir = dxEnemy >= 0 ? 1 : -1;
      tr.facing = dir;

      if (absDx > cfg.attackRange) {
        tr.x += dir * (cfg.runSpeed * 0.82) * dt;
        sprite.frame = 1;
        pet.animTimer += dt;
      } else if (pet.attackCooldownTimer <= 0) {
        pet.attackCooldownTimer = cfg.attackCooldown;
        pet.attackAnimTimer = cfg.attackAnimDuration;
        sprite.frame = 0;

        this.eventBus?.emit('combat:applyDirectHit', {
          attackerId: heroId,
          targetId: target.id,
          damage: cfg.attackDamage,
          knockbackX: dir * 95,
          knockbackY: -65,
          heavy: false
        });
        spawnSparks(world, target.x, target.y - 46, cfg.accentColor, 4);
        spawnComicPopup(
          world,
          tr.x,
          tr.y - 98,
          this.i18n.t(cfg.attackCalloutKey),
          cfg.accentColor,
          16
        );
      } else {
        sprite.frame = 0;
      }
    } else {
      const desiredX = Math.max(
        60,
        Math.min(this.arena.width - 60, heroTr.x - heroTr.facing * 72)
      );
      const dx = desiredX - tr.x;

      if (Math.abs(dx) > 18) {
        const dir = dx > 0 ? 1 : -1;
        tr.facing = dir;
        tr.x += dir * (cfg.runSpeed * 0.85) * dt;
        sprite.frame = 1;
        pet.animTimer += dt;
      } else {
        tr.facing = heroTr.facing;
        sprite.frame = 0;
      }
    }

    if (pet.attackAnimTimer > 0) {
      sprite.frame = 0;
    }

    pet.timer = Math.max(0, pet.timer - dt);
    if (pet.timer <= 0) {
      pet.state = 'leaving';
      pet.announcedLeave = false;
      pet.exitDir = tr.x < this.arena.width * 0.5 ? -1 : 1;
      sprite.frame = 1;
    }
  }

  /**
   * Locate the closest living floor-level enemy within the hero's assist radius.
   */
  _findAssistTarget(world, heroTr, petTr, cfg) {
    let best = null;
    let bestDist = Infinity;
    for (const eid of world.query('ai', 'transform', 'health')) {
      const eh = world.getComponent(eid, 'health');
      if (eh.dead) continue;
      const eTr = world.getComponent(eid, 'transform');
      if (Math.abs(eTr.y - this.arena.floorY) > 110) continue;
      if (Math.abs(eTr.x - heroTr.x) > cfg.assistRange) continue;

      const d = Math.abs(eTr.x - petTr.x);
      if (d < bestDist) {
        bestDist = d;
        best = { id: eid, x: eTr.x, y: eTr.y };
      }
    }
    return best;
  }

  /** Apply João's HP recovery or Gilbert's temporary damage boost on delivery. */
  _deliverEnergyDrink(world, cfg, heroTr, heroHealth, heroCombat) {
    this.eventBus?.emit('sfx:petDeliver', { petId: cfg.id });
    spawnShockRing(world, heroTr.x, heroTr.y - 54, 125, cfg.accentColor, 0.35);
    spawnSparks(world, heroTr.x, heroTr.y - 54, cfg.drinkColor, 12);

    if (cfg.effectType === 'heal') {
      heroHealth.current = Math.min(heroHealth.max, heroHealth.current + cfg.healAmount);
      spawnComicPopup(
        world,
        heroTr.x,
        heroTr.y - 134,
        this.i18n.t(cfg.deliverCalloutKey, { amount: cfg.healAmount }),
        '#22c55e',
        22
      );
      spawnComicPopup(
        world,
        heroTr.x,
        heroTr.y - 102,
        `+${cfg.healAmount} HP`,
        '#4ade80',
        26
      );
    } else if (cfg.effectType === 'damage_boost') {
      heroCombat.petDamageBuffTimer = cfg.buffDuration;
      heroCombat.petDamageBuffMult = cfg.damageMult;
      spawnComicPopup(
        world,
        heroTr.x,
        heroTr.y - 130,
        this.i18n.t(cfg.deliverCalloutKey),
        '#4ade80',
        23
      );
    }
  }
}
