/**
 * @file ModalController.js
 * @description Manages Title, Pause, Settings, Game Over modal transitions,
 * Hero Selection showcase switching, language selection, audio sliders,
 * and touch-control override toggles.
 */

import { HEROES } from '../data/heroes.js';
import { PETS, DEFAULT_PET_ID } from '../data/pets.js';

/**
 * Coordinates modal screen navigation and hero selection without gameplay logic.
 */
export class ModalController {
  /**
   * @param {object} deps - UI controller dependencies.
   * @param {import('../core/EventBus.js').EventBus} deps.eventBus
   * @param {import('../i18n/I18nManager.js').I18nManager} deps.i18n
   * @param {import('../audio/AudioEngine.js').AudioEngine} deps.audioEngine
   * @param {import('../core/ViewportManager.js').ViewportManager} deps.viewport
   */
  constructor({ eventBus, i18n, audioEngine, viewport }) {
    this.eventBus = eventBus;
    this.i18n = i18n;
    this.audioEngine = audioEngine;
    this.viewport = viewport;

    this.modals = {
      title: document.getElementById('modal-title'),
      pause: document.getElementById('modal-pause'),
      settings: document.getElementById('modal-settings'),
      gameover: document.getElementById('modal-gameover'),
      mentor: document.getElementById('modal-mentor')
    };

    this.selectedHeroId = 'cledenir';
    this.selectedPetId = DEFAULT_PET_ID;
    this.returnModal = 'title';
    /** @type {object | null} Active mentor dialogue payload for locale refreshes & key shortcuts */
    this._activeMentorData = null;

    this._bindButtons();
    this._bindHeroPicker();
    this._bindPetPicker();
    this._bindSettingsInputs();
    this._bindMentorKeys();
    this._refreshHeroShowcase();
    this._refreshPetShowcase();

    this.eventBus.on('i18n:changed', () => {
      this._refreshHeroShowcase();
      this._refreshPetShowcase();
      if (this._activeMentorData && !this.modals.mentor?.classList.contains('hidden')) {
        this.showMentorDialogue(this._activeMentorData);
      }
    });
  }

  /**
   * Display a single modal overlay (`'title' | 'pause' | 'settings' | 'gameover' | 'none'`).
   * @param {string} name - Target modal key or 'none' during active gameplay.
   */
  show(name) {
    for (const [key, el] of Object.entries(this.modals)) {
      el?.classList.toggle('hidden', key !== name);
    }
  }

  /**
   * Populate and show the Game Over stats modal.
   * @param {{ wave: number, score: number, bestCombo: number }} stats - Run summary.
   */
  showGameOver({ wave, score, bestCombo }) {
    const wEl = document.getElementById('go-wave');
    const sEl = document.getElementById('go-score');
    const cEl = document.getElementById('go-combo');
    if (wEl) wEl.textContent = String(Math.max(1, wave));
    if (sEl) sEl.textContent = String(score);
    if (cEl) cEl.textContent = `${bestCombo}x`;
    this.show('gameover');
  }

  /**
   * Populate and show Mestre Fernando's speech bubble with 3 Knowledge Upgrade cards.
   * @param {{ waveCleared: number, quoteKey: string, upgrades: Array<object> }} payload
   */
  showMentorDialogue(payload) {
    this._activeMentorData = payload;
    const waveBadge = document.getElementById('mentor-wave-badge');
    const quoteEl = document.getElementById('mentor-quote');
    const grid = document.getElementById('mentor-upgrade-list');

    if (waveBadge) {
      waveBadge.textContent = this.i18n.t('mentor.waveTag', {
        wave: payload.waveCleared ?? 1
      });
    }
    if (quoteEl) {
      quoteEl.textContent = `"${this.i18n.t(payload.quoteKey)}"`;
    }

    if (grid) {
      grid.innerHTML = '';
      (payload.upgrades ?? []).forEach((u, index) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `upgrade-card rarity-${u.rarity ?? 'common'}`;
        card.setAttribute('data-upgrade-id', u.id);

        const hint = document.createElement('span');
        hint.className = 'upgrade-key-hint';
        hint.textContent = String(index + 1);

        const icon = document.createElement('span');
        icon.className = 'upgrade-icon';
        icon.textContent = u.icon ?? '★';

        const body = document.createElement('div');
        body.className = 'upgrade-card-body';

        const rarity = document.createElement('span');
        rarity.className = 'upgrade-rarity';
        rarity.textContent = this.i18n.t(`mentor.rarity.${u.rarity ?? 'common'}`);

        const title = document.createElement('span');
        title.className = 'upgrade-title';
        title.textContent = this.i18n.t(u.titleKey);

        const desc = document.createElement('p');
        desc.className = 'upgrade-desc';
        desc.textContent = this.i18n.t(u.descKey);

        body.append(rarity, title, desc);
        card.append(hint, icon, body);

        card.addEventListener('click', () => this._chooseMentorUpgrade(u.id));
        grid.appendChild(card);
      });
    }

    this.show('mentor');
  }

  /**
   * Dispatch chosen upgrade and close mentor modal.
   * @param {string} upgradeId - Selected upgrade identifier.
   */
  _chooseMentorUpgrade(upgradeId) {
    this._activeMentorData = null;
    this.eventBus.emit('input:gesture');
    this.eventBus.emit('sfx:uiClick');
    this.eventBus.emit('ui:pickUpgrade', { upgradeId });
  }

  /**
   * Support desktop 1/2/3 number hotkeys while choosing a Knowledge Upgrade.
   */
  _bindMentorKeys() {
    window.addEventListener('keydown', (e) => {
      if (!this._activeMentorData || this.modals.mentor?.classList.contains('hidden')) {
        return;
      }
      const idx = e.key === '1' ? 0 : e.key === '2' ? 1 : e.key === '3' ? 2 : -1;
      const chosen = idx >= 0 ? this._activeMentorData.upgrades?.[idx] : null;
      if (chosen) {
        e.preventDefault();
        this._chooseMentorUpgrade(chosen.id);
      }
    });
  }

  /**
   * Bind Hero Selection cards on the Title Screen.
   */
  _bindHeroPicker() {
    const cards = document.querySelectorAll('[data-select-hero]');
    for (const card of cards) {
      card.addEventListener('click', () => {
        const heroId = card.getAttribute('data-select-hero');
        if (!heroId || !HEROES[heroId]) return;
        this.selectedHeroId = heroId;
        this.eventBus.emit('input:gesture');
        this.eventBus.emit('sfx:uiClick');
        this._refreshHeroShowcase();
        this.eventBus.emit('ui:selectHero', { heroId });
      });
    }
  }

  /**
   * Sync Title Screen hero portrait, name, epithet, bio, and active card border.
   */
  _refreshHeroShowcase() {
    const cfg = HEROES[this.selectedHeroId] ?? HEROES.cledenir;
    const imgEl = document.getElementById('title-hero-img');
    const nameEl = document.getElementById('title-hero-name');
    const epEl = document.getElementById('title-hero-epithet');
    const bioEl = document.getElementById('title-hero-bio');

    if (imgEl) {
      imgEl.src = `./assets/${cfg.portraitKey}.png`;
      imgEl.alt = this.i18n.t(`heroes.${cfg.id}.name`);
    }
    if (nameEl) nameEl.textContent = this.i18n.t(`heroes.${cfg.id}.name`);
    if (epEl) epEl.textContent = this.i18n.t(`heroes.${cfg.id}.epithet`);
    if (bioEl) bioEl.textContent = this.i18n.t(`heroes.${cfg.id}.bio`);

    for (const card of document.querySelectorAll('[data-select-hero]')) {
      card.classList.toggle(
        'is-selected',
        card.getAttribute('data-select-hero') === cfg.id
      );
    }
  }

  /**
   * Bind Intern Pet selection cards on the Title Screen.
   */
  _bindPetPicker() {
    const cards = document.querySelectorAll('[data-select-pet]');
    for (const card of cards) {
      card.addEventListener('click', () => {
        const petId = card.getAttribute('data-select-pet');
        if (!petId || !PETS[petId]) return;
        this.selectedPetId = petId;
        this.eventBus.emit('input:gesture');
        this.eventBus.emit('sfx:uiClick');
        this._refreshPetShowcase();
        this.eventBus.emit('ui:selectPet', { petId });
      });
    }
  }

  /**
   * Sync Title Screen pet badge portrait, name, epithet, perk, and active card border.
   */
  _refreshPetShowcase() {
    const cfg = PETS[this.selectedPetId] ?? PETS[DEFAULT_PET_ID];
    const imgEl = document.getElementById('title-pet-img');
    const nameEl = document.getElementById('title-pet-name');
    const epEl = document.getElementById('title-pet-epithet');
    const perkEl = document.getElementById('title-pet-perk');

    if (imgEl) {
      imgEl.src = `./assets/${cfg.portraitKey}.png`;
      imgEl.alt = this.i18n.t(cfg.nameKey);
    }
    if (nameEl) nameEl.textContent = this.i18n.t(cfg.nameKey);
    if (epEl) epEl.textContent = this.i18n.t(cfg.epithetKey);
    if (perkEl) perkEl.textContent = this.i18n.t(cfg.perkKey);

    for (const card of document.querySelectorAll('[data-select-pet]')) {
      card.classList.toggle(
        'is-selected',
        card.getAttribute('data-select-pet') === cfg.id
      );
    }
  }

  /**
   * Wire modal navigation buttons to EventBus UI intents.
   */
  _bindButtons() {
    const click = (id, fn) => {
      document.getElementById(id)?.addEventListener('click', () => {
        this.eventBus.emit('input:gesture');
        this.eventBus.emit('sfx:uiClick');
        fn();
      });
    };

    click('btn-play', () => this.eventBus.emit('ui:startGame'));
    click('btn-resume', () => this.eventBus.emit('ui:resumeGame'));
    click('btn-pause-restart', () => this.eventBus.emit('ui:restartGame'));
    click('btn-go-restart', () => this.eventBus.emit('ui:restartGame'));
    click('btn-pause-menu', () => this.eventBus.emit('ui:mainMenu'));
    click('btn-go-menu', () => this.eventBus.emit('ui:mainMenu'));
    click('btn-hud-pause', () => this.eventBus.emit('ui:pauseGame'));

    click('btn-open-settings', () => {
      this.returnModal = 'title';
      this.show('settings');
    });
    click('btn-pause-settings', () => {
      this.returnModal = 'pause';
      this.show('settings');
    });
    click('btn-hud-settings', () => {
      this.eventBus.emit('ui:pauseGame');
      this.returnModal = 'pause';
      this.show('settings');
    });
    click('btn-close-settings', () => {
      this.show(this.returnModal);
    });
  }

  /**
   * Initialize and bind Settings modal controls (locale, audio sliders, touch toggle).
   */
  _bindSettingsInputs() {
    const langSelect = document.getElementById('select-language');
    if (langSelect) {
      langSelect.value = this.i18n.locale;
      langSelect.addEventListener('change', (e) => {
        this.i18n.setLocale(e.target.value);
      });
    }

    const vols = this.audioEngine.getVolumes();
    const bindSlider = (id, channel, initial) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = String(Math.round(initial * 100));
      el.addEventListener('input', (e) => {
        this.audioEngine.setVolume(channel, Number(e.target.value) / 100);
      });
    };

    bindSlider('range-master', 'master', vols.master);
    bindSlider('range-sfx', 'sfx', vols.sfx);
    bindSlider('range-music', 'music', vols.music);

    const chkTouch = document.getElementById('chk-force-touch');
    if (chkTouch) {
      chkTouch.addEventListener('change', (e) => {
        this.viewport.setForceTouch(e.target.checked);
      });
    }
  }
}
