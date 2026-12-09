/**
 * @file NpcSystem.js
 * @description Drives interactive in-map NPC mentors (Mestre Fernando), handling
 * idle floating animation, proximity detection, contextual interaction prompts,
 * Knowledge Upgrade selection, and mystical Mestre-dos-Magos vanish transitions.
 */

import {
  KNOWLEDGE_UPGRADES,
  pickFernandoQuoteKey,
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

        this._applyUpgradeToHero(world, playerId, chosenId);
        npc.state = 'vanishing';
        npc.vanishTimer = 0.65;
        sprite.frame = 3;

        this.eventBus.emit('sfx:npcVanish');
        spawnShockRing(world, tr.x, tr.y - 68, 160, '#ffd400', 0.48);
        spawnSparks(world, tr.x, tr.y - 68, '#ffd400', 18);
        spawnSparks(world, tr.x, tr.y - 68, '#00e5ff', 10);
        spawnComicPopup(
          world,
          tr.x,
          tr.y - 165,
          this.i18n.t('callouts.fernandoVanish'),
          '#ffd400',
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

          const quoteKey = pickFernandoQuoteKey(this.lastQuoteKey);
          this.lastQuoteKey = quoteKey;
          const upgrades = rollKnowledgeUpgrades(3);

          this.eventBus.emit('sfx:uiClick');
          this.eventBus.emit('npc:openDialogue', {
            npcId: npc.npcId,
            waveCleared: npc.waveCleared,
            quoteKey,
            upgrades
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
      default:
        upg.damageMult += 0.1;
        break;
    }

    upg.level += 1;
    upg.collected.push(upgradeId);

    const spec = KNOWLEDGE_UPGRADES.find((u) => u.id === upgradeId);
    const title = spec ? this.i18n.t(spec.titleKey) : upgradeId;

    this.eventBus.emit('sfx:upgradePick');
    spawnShockRing(world, tr.x, tr.y - 54, 150, '#00e5ff', 0.36);
    spawnSparks(world, tr.x, tr.y - 54, '#ffd400', 14);
    spawnComicPopup(world, tr.x, tr.y - 140, `+ ${title}!`, '#00e5ff', 24);
  }

  /**
   * Release EventBus listeners.
   */
  destroy() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
