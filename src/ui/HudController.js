/**
 * @file HudController.js
 * @description Subscribes to `hud:update` EventBus snapshots and updates DOM
 * health/fury bars, wave/score/combo counters, and skill cooldown indicators.
 */

/**
 * Keeps the HTML HUD synchronized with live ECS player state.
 */
export class HudController {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus - Shared event bus.
   */
  constructor(eventBus) {
    this.eventBus = eventBus;

    this.root = document.getElementById('hud-overlay');
    this.hpFill = document.getElementById('hud-hp-fill');
    this.hpText = document.getElementById('hud-hp-text');
    this.furyFill = document.getElementById('hud-fury-fill');
    this.furyText = document.getElementById('hud-fury-text');
    this.waveNum = document.getElementById('hud-wave-num');
    this.scoreVal = document.getElementById('hud-score-val');
    this.comboPill = document.getElementById('hud-combo-pill');
    this.comboNum = document.getElementById('hud-combo-num');

    this.cdEls = {
      dash: document.getElementById('cd-dash'),
      grapple: document.getElementById('cd-grapple'),
      shock90v: document.getElementById('cd-shock90v'),
      holdMusic: document.getElementById('cd-holdMusic')
    };
    this.furyChip = document.querySelector('.skill-fury-chip');
    this.touchFuryBtn = document.getElementById('btn-touch-fury');

    this._unsub = this.eventBus.on('hud:update', (s) => this.render(s));
  }

  /**
   * Toggle HUD visibility (hidden on Title Screen, visible during play).
   * @param {boolean} visible - True to display HUD.
   */
  setVisible(visible) {
    this.root?.classList.toggle('hud-hidden', !visible);
  }

  /**
   * Apply latest HUD snapshot values onto cached DOM elements.
   * @param {object} s - Snapshot emitted by NocArenaScene.
   */
  render(s) {
    if (!s) return;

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
   * Unsubscribe EventBus listener.
   */
  destroy() {
    this._unsub();
  }
}
