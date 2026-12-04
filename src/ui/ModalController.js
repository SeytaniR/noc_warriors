/**
 * @file ModalController.js
 * @description Manages Title, Pause, Settings, and Game Over modal transitions,
 * language selection, audio volume sliders, and touch-control override toggles.
 */

/**
 * Coordinates modal screen navigation without embedding gameplay logic.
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
      gameover: document.getElementById('modal-gameover')
    };

    this.returnModal = 'title';
    this._bindButtons();
    this._bindSettingsInputs();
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
