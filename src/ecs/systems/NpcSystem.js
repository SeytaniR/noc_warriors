/**
 * @file NpcSystem.js
 * @description Drives interactive in-map NPC mentors (Mestre Fernando), handling
 * idle floating animation, proximity detection, contextual interaction prompts,
 * Knowledge Upgrade selection, and mystical Mestre-dos-Magos vanish transitions.
 */

import {
  GIULIANO_OFFERS,
  KNOWLEDGE_UPGRADES,
  pickFernandoQuoteKey,
  pickGiulianoQuoteKey,
  rollGiulianoOffers,
  rollKnowledgeUpgrades
} from '../../data/upgrades.js';
import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';

/**
 * Manages NPC animation, proximity sensing, dialogue opening, and upgrade rewards.
 */
export class NpcSystem {
  /**
   * @param {import('../../core/InputManager.js').InputManager} input - Action input source.
   * @param {import('../../core/EventBus.js').EventBus} eventBus - Shared event bus.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized callout strings.
   */
  constructor(input, eventBus, i18n) {
    this.input = input;
    this.eventBus = eventBus;
    this.i18n = i18n;

    /** @type {string | null} Last displayed Fernando quote key to avoid repeats */
    this.lastQuoteKey = null;
    /** @type {string | null} Last displayed Giuliano quote key to avoid repeats */
    this.lastGiulianoQuoteKey = null;
    /** @type {boolean} Tracks previous proximity broadcast state */
    this.lastProximity = false;
    /** @type {string | null} Upgrade chosen in dialogue modal waiting to apply */
    this.pendingUpgradeId = null;
    /** @type {boolean} Queued UI/touch interaction button press */
    this.pendingInteractTrigger = false;

    this._unsubs = [
      this.eventBus.on('mentor:selectUpgrade', (payload) => {
        this.pendingUpgradeId = payload?.upgradeId ?? null;
      }),
      this.eventBus.on('ui:interactNpc', () => {
        this.pendingInteractTrigger = true;
      })
    ];
  }

  /**
   * Reset transient dialogue & proximity state when starting or resetting a run.
   */
  reset() {
    this.lastProximity = false;
    this.pendingUpgradeId = null;
    this.pendingInteractTrigger = false;
    this.eventBus.emit('npc:proximity', { inRange: false, npcId: null });
  }

  /**
   * Update idle animations, hero proximity checks, interaction triggers, and vanish effects.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const npcs = world.query('npc', 'sprite', 'transform');
    if (npcs.length === 0) {
      if (this.lastProximity) {
        this.lastProximity = false;
        this.eventBus.emit('npc:proximity', { inRange: false, npcId: null });
      }
      this.pendingInteractTrigger = false;
      this.pendingUpgradeId = null;
      return;
    }

    const players = world.query('playerControl', 'transform', 'health');
    if (players.length === 0) {
      this.pendingInteractTrigger = false;
      return;
    }

    const playerId = players[0];
    const pTr = world.getComponent(playerId, 'transform');
    const pHealth = world.getComponent(playerId, 'health');

    for (const npcId of npcs) {
      const npc = world.getComponent(npcId, 'npc');
      const sprite = world.getComponent(npcId, 'sprite');
      const tr = world.getComponent(npcId, 'transform');

      npc.animTimer += dt;

      if (npc.state === 'talking' && this.pendingUpgradeId) {
        const chosenId = this.pendingUpgradeId;
        this.pendingUpgradeId = null;
        const isGiuliano = npc.npcId === 'giuliano';
        const declined = chosenId === 'decline_deal';

        if (!declined) {
          this._applyUpgradeToHero(world, playerId, chosenId);
        }
        npc.state = 'vanishing';
        npc.vanishTimer = 0.65;
        sprite.frame = 3;

        this.eventBus.emit('sfx:npcVanish', { npcId: npc.npcId });
        const ringColor = isGiuliano ? (declined ? '#a855f7' : '#22c55e') : '#ffd400';
        const sparkAlt = isGiuliano ? '#a855f7' : '#00e5ff';
        const vanishCalloutKey = isGiuliano
          ? (declined ? 'callouts.giulianoDecline' : 'callouts.giulianoVanish')
          : 'callouts.fernandoVanish';

        spawnShockRing(world, tr.x, tr.y - 68, 160, ringColor, 0.48);
        spawnSparks(world, tr.x, tr.y - 68, ringColor, 18);
        spawnSparks(world, tr.x, tr.y - 68, sparkAlt, 10);
        spawnComicPopup(
          world,
          tr.x,
          tr.y - 165,
          this.i18n.t(vanishCalloutKey),
          ringColor,
          24
        );

        if (this.lastProximity) {
          this.lastProximity = false;
          this.eventBus.emit('npc:proximity', { inRange: false, npcId: npc.npcId });
        }
        continue;
      }

      if (npc.state === 'vanishing') {
        npc.vanishTimer = Math.max(0, npc.vanishTimer - dt);
        const ratio = npc.vanishTimer / 0.65;
        sprite.opacity = ratio;
        tr.scaleX = 0.78 + 0.22 * ratio;
        tr.scaleY = 1 + (1 - ratio) * 0.22;

        if (npc.vanishTimer <= 0) {
          const cleared = npc.waveCleared;
          world.destroyEntity(npcId);
          this.eventBus.emit('mentor:dismissed', { waveCleared: cleared });
        }
        continue;
      }

      if (npc.state === 'idle') {
        // Gentle Dumbledore/Mestre dos Magos idle cadence cycling calm, levitate, and wise gesture
        const idleSeq = [0, 1, 0, 2];
        sprite.frame = idleSeq[Math.floor(npc.animTimer / 0.55) % idleSeq.length];
        tr.scaleY = 1 + Math.sin(npc.animTimer * 3.6) * 0.024;
        tr.facing = pTr.x >= tr.x ? 1 : -1;

        const dist = Math.hypot(pTr.x - tr.x, (pTr.y - tr.y) * 0.75);
        npc.playerInRange = !pHealth.dead && dist <= npc.interactRadius;

        if (npc.playerInRange !== this.lastProximity) {
          this.lastProximity = npc.playerInRange;
          this.eventBus.emit('npc:proximity', {
            inRange: npc.playerInRange,
            npcId: npc.npcId
          });
        }

        if (
          npc.playerInRange &&
          (this.input.justPressed('interact') || this.pendingInteractTrigger)
        ) {
          this.pendingInteractTrigger = false;
          npc.state = 'talking';
          sprite.frame = 2;

          const isGiuliano = npc.npcId === 'giuliano';
          const quoteKey = isGiuliano
            ? pickGiulianoQuoteKey(this.lastGiulianoQuoteKey)
            : pickFernandoQuoteKey(this.lastQuoteKey);
          if (isGiuliano) {
            this.lastGiulianoQuoteKey = quoteKey;
          } else {
            this.lastQuoteKey = quoteKey;
          }
          const upgrades = isGiuliano ? rollGiulianoOffers(3) : rollKnowledgeUpgrades(3);

          this.eventBus.emit('sfx:uiClick');
          this.eventBus.emit('npc:openDialogue', {
            npcId: npc.npcId,
            waveCleared: npc.waveCleared,
            quoteKey,
            upgrades,
            canDecline: isGiuliano
          });
        }
      }
    }

    this.pendingInteractTrigger = false;
  }

  /**
   * Apply the chosen Knowledge Upgrade permanently for the current run.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} heroId - Player entity ID.
   * @param {string} upgradeId - Selected upgrade identifier.
   */
  _applyUpgradeToHero(world, heroId, upgradeId) {
    const upg = world.getComponent(heroId, 'upgradeStats');
    const health = world.getComponent(heroId, 'health');
    const combat = world.getComponent(heroId, 'combat');
    const tr = world.getComponent(heroId, 'transform');
    if (!upg || !health || !combat || !tr) return;

    switch (upgradeId) {
      case 'backbone_overclock':
        upg.damageMult += 0.2;
        break;
      case 'redundant_link':
        upg.level += 0; // Tracked below once uniformly
        health.max += 30;
        health.current = Math.min(health.max, health.current + 50);
        break;
      case 'low_latency':
        upg.cooldownMult = Math.max(0.45, Number((upg.cooldownMult * 0.85).toFixed(4)));
        break;
      case 'fiber_turbo':
        upg.speedMult += 0.14;
        break;
      case 'senior_cert':
        upg.critChance = Math.min(0.75, upg.critChance + 0.18);
        break;
      case 'shift_fury':
        upg.furyGainMult += 0.35;
        combat.fury = Math.min(combat.maxFury, combat.fury + 35);
        break;
      case 'auto_failover':
        upg.shieldCharges += 1;
        break;
      case 'cuca_do_fernando':
        health.current = health.max;
        upg.damageMult += 0.12;
        break;
      case 'lockdown_overdose':
        upg.damageMult += 0.55;
        health.max = Math.max(40, Math.round(health.max * 0.75));
        health.current = Math.min(health.current, health.max);
        break;
      case 'lockdown_taquicardia':
        upg.cooldownMult = Math.max(0.35, Number((upg.cooldownMult * 0.65).toFixed(4)));
        upg.speedMult += 0.25;
        upg.damageTakenMult = Number(((upg.damageTakenMult ?? 1) + 0.25).toFixed(4));
        break;
      case 'lockdown_gemini':
        upg.critChance = Math.min(0.85, upg.critChance + 0.4);
        upg.furyGainMult += 0.6;
        combat.fury = Math.min(combat.maxFury, combat.fury + 50);
        health.current = Math.max(10, Math.round(health.current * 0.65));
        if (upg.shieldCharges > 0) upg.shieldCharges -= 1;
        break;
      case 'lockdown_generetico':
        health.current = health.max;
        upg.shieldCharges += 2;
        upg.speedMult += 0.25;
        upg.damageMult = Math.max(0.55, Number((upg.damageMult - 0.18).toFixed(4)));
        break;
      case 'lockdown_madrugada':
        upg.damageMult += 0.45;
        combat.fury = combat.maxFury;
        upg.cooldownMult = Math.max(0.35, Number((upg.cooldownMult * 0.8).toFixed(4)));
        upg.speedMult = Math.max(0.65, Number((upg.speedMult - 0.2).toFixed(4)));
        health.max = Math.max(40, health.max - 20);
        health.current = Math.min(health.current, health.max);
        break;
      default:
        upg.damageMult += 0.1;
        break;
    }

    upg.level += 1;
    upg.collected.push(upgradeId);

    const spec =
      KNOWLEDGE_UPGRADES.find((u) => u.id === upgradeId) ??
      GIULIANO_OFFERS.find((u) => u.id === upgradeId);
    const title = spec ? this.i18n.t(spec.titleKey) : upgradeId;
    const fxColor = spec?.isDeal ? '#22c55e' : '#00e5ff';

    this.eventBus.emit('sfx:upgradePick');
    spawnShockRing(world, tr.x, tr.y - 54, 150, fxColor, 0.36);
    spawnSparks(world, tr.x, tr.y - 54, spec?.isDeal ? '#a855f7' : '#ffd400', 14);
    spawnComicPopup(world, tr.x, tr.y - 140, `+ ${title}!`, fxColor, 24);
  }

  /**
   * Release EventBus listeners.
   */
  destroy() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
