/**
 * @file HudController.js
 * @description Subscribes to `hud:update` and `i18n:changed` EventBus messages
 * to update HP/Fury bars, wave/score/combo counters, cooldowns, active hero
 * portrait/name, and dynamic desktop & touch skill labels.
 */

import { HEROES } from '../data/heroes.js';
import { PETS, DEFAULT_PET_ID } from '../data/pets.js';

/**
 * Keeps the HTML HUD synchronized with live ECS player state and active hero.
 */
export class HudController {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus - Shared event bus.
   * @param {import('../i18n/I18nManager.js').I18nManager} i18n - Localization manager.
   */
  constructor(eventBus, i18n) {
    this.eventBus = eventBus;
    this.i18n = i18n;
    this.currentHeroId = null;
    this.currentPetId = null;

    this.root = document.getElementById('hud-overlay');
    this.portrait = document.getElementById('hud-portrait');
    this.heroName = document.querySelector('.hud-hero-name');
    this.hpFill = document.getElementById('hud-hp-fill');
    this.hpText = document.getElementById('hud-hp-text');
    this.furyLabel = document.getElementById('hud-fury-label');
    this.furyFill = document.getElementById('hud-fury-fill');
    this.furyText = document.getElementById('hud-fury-text');
    this.waveNum = document.getElementById('hud-wave-num');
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
      dash: document.getElementById('cd-dash'),
      skill1: document.getElementById('cd-skill1'),
      skill2: document.getElementById('cd-skill2'),
      skill3: document.getElementById('cd-skill3')
    };
    this.furyChip = document.querySelector('.skill-fury-chip');
    this.touchFuryBtn = document.getElementById('btn-touch-fury');

    this.interactBtn?.addEventListener('click', () => {
      this.eventBus.emit('input:gesture');
      this.eventBus.emit('ui:interactNpc');
    });

    this._unsubHud = this.eventBus.on('hud:update', (s) => this.render(s));
    this._unsubProximity = this.eventBus.on('npc:proximity', (payload) => {
      this.interactBtn?.classList.toggle('hidden', !payload?.inRange);
    });
    this._unsubI18n = this.eventBus.on('i18n:changed', () => {
      if (this.currentHeroId) {
        this._applyHeroLabels(this.currentHeroId);
      }
      if (this.currentPetId) {
        this._applyPetLabels(this.currentPetId);
      }
    });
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

    for (const [key, badge] of Object.entries(this.cdEls)) {
      if (!badge) continue;
      const val = s.cooldowns?.[key] ?? 0;
      const chip = badge.closest('.skill-chip');
      if (val > 0.05) {
        badge.textContent = `${val.toFixed(1)}s`;
        chip?.classList.add('on-cooldown');
      } else {
        badge.textContent = '';
        chip?.classList.remove('on-cooldown');
      }
    }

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

    for (const btn of document.querySelectorAll('#touch-deck [data-skill-slot]')) {
      const slot = btn.getAttribute('data-skill-slot');
      const key = cfg.touchKeys?.[slot];
      if (key) btn.textContent = this.i18n.t(key);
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
   * Unsubscribe EventBus listeners.
   */
  destroy() {
    this._unsubHud();
    this._unsubProximity();
    this._unsubI18n();
  }
}
