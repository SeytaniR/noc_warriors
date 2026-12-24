/**
 * @file HudController.js
 * @description Subscribes to `hud:update` and `i18n:changed` EventBus messages
 * to update HP/Fury bars, wave/score/combo counters, cooldowns, active hero
 * portrait/name, and dynamic desktop & touch skill labels.
 */

import { HEROES } from '../data/heroes.js';
import { PETS, DEFAULT_PET_ID } from '../data/pets.js';
import { formatKeyLabel } from '../core/ControlsConfigManager.js';

/**
 * Keeps the HTML HUD synchronized with live ECS player state and active hero.
 */
export class HudController {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus - Shared event bus.
   * @param {import('../i18n/I18nManager.js').I18nManager} i18n - Localization manager.
   * @param {import('../core/ControlsConfigManager.js').ControlsConfigManager | null} [controlsConfig=null]
   */
  constructor(eventBus, i18n, controlsConfig = null) {
    this.eventBus = eventBus;
    this.i18n = i18n;
    this.controlsConfig = controlsConfig;
    this.currentHeroId = null;
    this.currentPetId = null;
    this.currentMapId = null;
    this.activeNpcId = null;

    this.root = document.getElementById('hud-overlay');
    this.portrait = document.getElementById('hud-portrait');
    this.heroName = document.querySelector('.hud-hero-name');
    this.hpFill = document.getElementById('hud-hp-fill');
    this.hpText = document.getElementById('hud-hp-text');
    this.furyLabel = document.getElementById('hud-fury-label');
    this.furyFill = document.getElementById('hud-fury-fill');
    this.furyText = document.getElementById('hud-fury-text');
    this.waveNum = document.getElementById('hud-wave-num');
    this.mapBadge = document.getElementById('hud-map-badge');
    this.scoreVal = document.getElementById('hud-score-val');
    this.comboPill = document.getElementById('hud-combo-pill');
    this.comboNum = document.getElementById('hud-combo-num');
    this.mentorPill = document.getElementById('hud-mentor-pill');
    this.mentorVal = document.getElementById('hud-mentor-val');
    this.petPill = document.getElementById('hud-pet-pill');
    this.petImg = document.getElementById('hud-pet-img');
    this.petName = document.getElementById('hud-pet-name');
    this.petStatus = document.getElementById('hud-pet-status');
    this.interactBtn = document.getElementById('btn-interact-npc');

    this.cdEls = {
      dash: [
        document.getElementById('cd-dash'),
        document.getElementById('touch-cd-dash')
      ],
      skill1: [
        document.getElementById('cd-skill1'),
        document.getElementById('touch-cd-skill1')
      ],
      skill2: [
        document.getElementById('cd-skill2'),
        document.getElementById('touch-cd-skill2')
      ],
      skill3: [
        document.getElementById('cd-skill3'),
        document.getElementById('touch-cd-skill3')
      ]
    };
    this.furyChip = document.querySelector('.skill-fury-chip');
    this.cdUltimate = document.getElementById('cd-ultimate');
    this.touchFuryBtn = document.getElementById('btn-touch-fury');
    this.touchFuryPct = document.getElementById('touch-fury-pct');

    this.interactBtn?.addEventListener('click', () => {
      this.eventBus.emit('input:gesture');
      this.eventBus.emit('ui:interactNpc');
    });

    for (const chip of document.querySelectorAll('#hud-skill-strip [data-trigger-action]')) {
      chip.addEventListener('click', () => {
        const action = chip.getAttribute('data-trigger-action');
        if (!action) return;
        this.eventBus.emit('input:gesture');
        this.eventBus.emit('ui:triggerAction', { action });
      });
    }

    this._unsubHud = this.eventBus.on('hud:update', (s) => this.render(s));
    this._unsubProximity = this.eventBus.on('npc:proximity', (payload) => {
      this.activeNpcId = payload?.npcId ?? null;
      const inRange = Boolean(payload?.inRange);
      this.interactBtn?.classList.toggle('hidden', !inRange);
      if (this.interactBtn) {
        const isGiuliano = this.activeNpcId === 'giuliano';
        this.interactBtn.classList.toggle('is-giuliano', isGiuliano);
        this.interactBtn.textContent = this.i18n.t(
          isGiuliano ? 'giuliano.interactBtn' : 'mentor.interactBtn'
        );
      }
    });
    this._unsubI18n = this.eventBus.on('i18n:changed', () => {
      if (this.currentHeroId) {
        this._applyHeroLabels(this.currentHeroId);
      }
      if (this.currentPetId) {
        this._applyPetLabels(this.currentPetId);
      }
      if (this.currentMapId && this.mapBadge) {
        this.mapBadge.textContent = this.i18n.t(`maps.${this.currentMapId}.name`);
      }
      if (this.interactBtn) {
        const isGiuliano = this.activeNpcId === 'giuliano';
        this.interactBtn.textContent = this.i18n.t(
          isGiuliano ? 'giuliano.interactBtn' : 'mentor.interactBtn'
        );
      }
    });
    this._unsubControls = this.eventBus.on('controls:changed', () => {
      this._applyKeyLabels();
    });
    this._applyKeyLabels();
  }

  /**
   * Toggle HUD visibility (hidden on Title Screen, visible during play).
   * @param {boolean} visible - True to display HUD.
   */
  setVisible(visible) {
    this.root?.classList.toggle('hud-hidden', !visible);
    if (!visible) {
      this.interactBtn?.classList.add('hidden');
    }
  }

  /**
   * Apply latest HUD snapshot values onto cached DOM elements.
   * @param {object} s - Snapshot emitted by NocArenaScene.
   */
  render(s) {
    if (!s) return;

    if (s.heroId && s.heroId !== this.currentHeroId) {
      this.currentHeroId = s.heroId;
      this._applyHeroLabels(s.heroId);
    }
    if (s.petId && s.petId !== this.currentPetId) {
      this.currentPetId = s.petId;
      this._applyPetLabels(s.petId);
    }
    if (s.mapId && s.mapId !== this.currentMapId) {
      this.currentMapId = s.mapId;
      if (this.mapBadge) {
        this.mapBadge.textContent = this.i18n.t(`maps.${s.mapId}.name`);
      }
    }

    const hpPct = Math.max(0, Math.min(100, (s.hp / Math.max(1, s.maxHp)) * 100));
    if (this.hpFill) this.hpFill.style.width = `${hpPct}%`;
    if (this.hpText) this.hpText.textContent = `${Math.ceil(s.hp)} / ${s.maxHp}`;

    const furyPct = Math.max(0, Math.min(100, (s.fury / Math.max(1, s.maxFury)) * 100));
    const furyReady = furyPct >= 100 || s.furyActive;
    if (this.furyFill) {
      this.furyFill.style.width = `${s.furyActive ? 100 : furyPct}%`;
      this.furyFill.classList.toggle('fury-ready', furyReady);
    }
    if (this.furyText) {
      this.furyText.textContent = s.furyActive
        ? 'OVERDRIVE!'
        : `${Math.floor(furyPct)}%`;
    }

    if (this.waveNum) this.waveNum.textContent = String(Math.max(1, s.wave));
    if (this.scoreVal) this.scoreVal.textContent = String(s.score);

    if (this.comboPill && this.comboNum) {
      this.comboPill.classList.toggle('hidden', s.combo < 2);
      this.comboNum.textContent = `${s.combo}x`;
    }

    if (this.mentorPill && this.mentorVal) {
      const lvl = s.knowledgeLevel ?? 0;
      const shields = s.shieldCharges ?? 0;
      this.mentorPill.classList.toggle('hidden', lvl <= 0 && shields <= 0);
      this.mentorVal.textContent =
        shields > 0 ? `Nv.${lvl} 🛡${shields}` : `Nv.${lvl}`;
    }

    if (this.petPill && this.petStatus) {
      const dmgTimer = s.petDamageBuffTimer ?? 0;
      const isBuffed = dmgTimer > 0.05;
      this.petPill.classList.toggle('is-buffed', isBuffed);
      if (isBuffed) {
        this.petStatus.textContent = this.i18n.t('hud.petDmgBuff', {
          sec: dmgTimer.toFixed(1)
        });
      } else if (s.petState === 'returning' || s.petState === 'delivering') {
        this.petStatus.textContent = this.i18n.t('hud.petReturning');
      } else if (s.petState === 'away' || s.petState === 'leaving') {
        this.petStatus.textContent = this.i18n.t('hud.petAway');
      } else {
        this.petStatus.textContent = this.i18n.t('hud.petFollowing');
      }
    }

    for (const [key, badges] of Object.entries(this.cdEls)) {
      const val = s.cooldowns?.[key] ?? 0;
      const onCd = val > 0.05;
      for (const badge of badges) {
        if (!badge) continue;
        const container = badge.closest('.skill-chip, .touch-btn');
        if (onCd) {
          badge.textContent = `${val.toFixed(1)}s`;
          container?.classList.add('on-cooldown');
        } else {
          badge.textContent = '';
          container?.classList.remove('on-cooldown');
        }
      }
    }

    const ultText = s.furyActive ? 'MAX' : `${Math.floor(furyPct)}%`;
    if (this.cdUltimate) this.cdUltimate.textContent = ultText;
    if (this.touchFuryPct) this.touchFuryPct.textContent = ultText;

    this.furyChip?.classList.toggle('ready', furyReady);
    this.touchFuryBtn?.classList.toggle('ready', furyReady);
  }

  /**
   * Update HUD portrait, hero name, desktop skill strip, and touch deck labels
   * for the currently selected hero and language.
   * @param {string} heroId - Active hero identifier.
   */
  _applyHeroLabels(heroId) {
    const cfg = HEROES[heroId] ?? HEROES.cledenir;
    const heroName = this.i18n.t(`heroes.${cfg.id}.name`);

    if (this.portrait) {
      this.portrait.src = `./assets/${cfg.portraitKey}.png`;
      this.portrait.alt = heroName;
    }
    if (this.heroName) {
      this.heroName.textContent = heroName;
    }
    if (this.furyLabel) {
      this.furyLabel.textContent = this.i18n.t(cfg.furyLabelKey ?? 'hud.fury');
    }

    for (const span of document.querySelectorAll('#hud-skill-strip [data-skill-slot]')) {
      const slot = span.getAttribute('data-skill-slot');
      const key = cfg.skillKeys?.[slot];
      if (key) span.textContent = this.i18n.t(key);
    }

    for (const el of document.querySelectorAll('#touch-deck [data-skill-slot]')) {
      const slot = el.getAttribute('data-skill-slot');
      const key = cfg.touchKeys?.[slot];
      if (key) el.textContent = this.i18n.t(key);
    }
  }

  /**
   * Update HUD pet portrait and localized name for the active intern companion.
   * @param {string} petId - Active pet identifier.
   */
  _applyPetLabels(petId) {
    const cfg = PETS[petId] ?? PETS[DEFAULT_PET_ID];
    const petName = this.i18n.t(cfg.nameKey);
    if (this.petImg) {
      this.petImg.src = `./assets/${cfg.portraitKey}.png`;
      this.petImg.alt = petName;
    }
    if (this.petName) {
      this.petName.textContent = petName;
    }
  }

  /**
   * Update desktop HUD hotbar `<kbd>` keycap badges from current bindings.
   */
  _applyKeyLabels() {
    if (!this.controlsConfig) return;
    const suffixes = {
      attack: ' / LMB',
      dash: ' / RMB'
    };
    for (const chip of document.querySelectorAll('#hud-skill-strip [data-trigger-action]')) {
      const action = chip.getAttribute('data-trigger-action');
      const kbd = chip.querySelector('kbd');
      if (!action || !kbd) continue;
      const primary = formatKeyLabel(this.controlsConfig.getPrimaryKey(action));
      kbd.textContent = `${primary}${suffixes[action] ?? ''}`;
    }
  }

  /**
   * Unsubscribe EventBus listeners.
   */
  destroy() {
    this._unsubHud();
    this._unsubProximity();
    this._unsubI18n();
    this._unsubControls?.();
  }
}
