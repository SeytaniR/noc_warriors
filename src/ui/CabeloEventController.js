/**
 * @file CabeloEventController.js
 * @description Manages the Stranger Things-inspired Upside Down rift portal animation
 * and the interactive "Bar do Cabelo (King Dog)" second-chance modal with 3 identical
 * mystery R$ 8,00 snacks (full revive / 50% stomach ache slow / instant food poisoning).
 */

import {
  CABELO_PRICE_BRL,
  defaultCryptoRng,
  pickCabeloQuoteKey,
  shuffleCabeloOutcomes
} from '../data/cabelo.js';

/**
 * Orchestrates portal animation, shuffled identical snack cards, and result reveal.
 */
export class CabeloEventController {
  /**
   * @param {object} deps - UI controller dependencies.
   * @param {import('../core/EventBus.js').EventBus} deps.eventBus
   * @param {import('../i18n/I18nManager.js').I18nManager} deps.i18n
   * @param {() => number} [deps.rng=Math.random]
   */
  constructor({ eventBus, i18n, rng = defaultCryptoRng }) {
    this.eventBus = eventBus;
    this.i18n = i18n;
    this.rng = rng;

    this.portalEl = document.getElementById('cabelo-portal-overlay');
    this.modalEl = document.getElementById('modal-cabelo');
    this.quoteEl = document.getElementById('cabelo-quote');
    this.gridEl = document.getElementById('cabelo-snack-grid');
    this.resultEl = document.getElementById('cabelo-result-banner');
    this.resultTitleEl = document.getElementById('cabelo-result-title');
    this.resultDescEl = document.getElementById('cabelo-result-desc');
    this.sporesEl = document.getElementById('cabelo-spores');

    this.active = false;
    this.locked = false;
    this.outcomes = [];
    this._lastFullHealIndex = -1;
    this.quoteKey = 'cabelo.quotes.q0';
    this.lastDeathPayload = null;
    this._timers = [];

    this._populateSpores();
    this._bindKeyboard();

    this.eventBus.on('i18n:changed', () => {
      if (this.active && !this.modalEl?.classList.contains('hidden')) {
        this._renderModalContent();
      }
    });
  }

  /** Generate lightweight ambient floating ash spores for the Upside Down backdrop. */
  _populateSpores() {
    if (!this.sporesEl || this.sporesEl.children.length > 0) return;
    for (let i = 0; i < 24; i++) {
      const dot = document.createElement('span');
      dot.className = 'cabelo-spore';
      dot.style.left = `${(i * 4.3 + ((i % 3) * 1.7)) % 100}%`;
      dot.style.top = `${(i * 7.1) % 100}%`;
      const size = 2 + (i % 4);
      dot.style.width = `${size}px`;
      dot.style.height = `${size}px`;
      dot.style.animationDuration = `${4.5 + (i % 5) * 1.4}s`;
      dot.style.animationDelay = `-${(i % 6) * 0.9}s`;
      this.sporesEl.appendChild(dot);
    }
  }

  /** Support desktop 1 / 2 / 3 hotkeys to pick one of the 3 identical snacks. */
  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (!this.active || this.locked || this.modalEl?.classList.contains('hidden')) return;
      const idx = e.key === '1' ? 0 : e.key === '2' ? 1 : e.key === '3' ? 2 : -1;
      if (idx >= 0 && idx < this.outcomes.length) {
        e.preventDefault();
        this.pickSnack(idx);
      }
    });
  }

  /**
   * Launch the dramatic Upside Down rift portal transition, then reveal Bar do Cabelo.
   * @param {object} deathPayload - Stats snapshot captured at first lethal hit.
   * @param {{ skipPortal?: boolean }} [opts={}] - Skip delay in automated visual QA if desired.
   */
  open(deathPayload, { skipPortal = false } = {}) {
    this._clearTimers();
    this.active = true;
    this.locked = false;
    this.lastDeathPayload = deathPayload;
    this.outcomes = shuffleCabeloOutcomes(this.rng, this._lastFullHealIndex);
    this._lastFullHealIndex = this.outcomes.indexOf('full_heal');
    this.quoteKey = pickCabeloQuoteKey(this.rng);

    this.resultEl?.classList.add('hidden');
    this.gridEl?.classList.remove('is-revealed');

    if (skipPortal) {
      this._showDinerModal();
      return;
    }

    this.modalEl?.classList.add('hidden');
    this.portalEl?.classList.remove('hidden', 'is-opening');
    // Force reflow so the CSS rift keyframe restarts reliably every run
    if (this.portalEl) void this.portalEl.offsetWidth;
    this.portalEl?.classList.add('is-opening');

    const t = window.setTimeout(() => {
      this._showDinerModal();
    }, 1500);
    this._timers.push(t);
  }

  _showDinerModal() {
    this.portalEl?.classList.add('hidden');
    this.portalEl?.classList.remove('is-opening');
    this._renderModalContent();
    this.modalEl?.classList.remove('hidden');
  }

  _renderModalContent() {
    if (this.quoteEl) {
      this.quoteEl.textContent = `"${this.i18n.t(this.quoteKey)}"`;
    }
    if (!this.gridEl) return;
    this.gridEl.innerHTML = '';

    for (let idx = 0; idx < 3; idx++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cabelo-snack-card';
      btn.setAttribute('data-snack-index', String(idx));

      const hint = document.createElement('span');
      hint.className = 'cabelo-snack-key';
      hint.textContent = String(idx + 1);

      const img = document.createElement('img');
      img.src = './assets/salgado_8reais.png';
      img.alt = this.i18n.t('cabelo.snackName', { num: idx + 1 });

      const title = document.createElement('strong');
      title.className = 'cabelo-snack-title';
      title.textContent = this.i18n.t('cabelo.snackName', { num: idx + 1 });

      const price = document.createElement('span');
      price.className = 'cabelo-snack-price';
      price.textContent = this.i18n.t('cabelo.priceTag', { price: CABELO_PRICE_BRL });

      const sub = document.createElement('small');
      sub.className = 'cabelo-snack-mystery';
      sub.textContent = this.i18n.t('cabelo.mysteryHint');

      btn.append(hint, img, title, price, sub);
      btn.addEventListener('click', () => this.pickSnack(idx));
      this.gridEl.appendChild(btn);
    }
  }

  /**
   * Resolve the player's blind pick among the 3 identical R$ 8,00 snacks.
   * @param {number} index - Card index `0 | 1 | 2`.
   * @param {{ revealMs?: number }} [opts={}] - Duration to display result before resuming/ending.
   */
  pickSnack(index, { revealMs = 1550 } = {}) {
    if (!this.active || this.locked) return;
    const outcome = this.outcomes[index];
    if (!outcome) return;

    this.locked = true;
    this.eventBus.emit('input:gesture');
    this.eventBus.emit('sfx:uiClick');
    this.eventBus.emit('cabelo:outcome', { outcome, index });

    // Visually reveal all 3 snacks so players clearly see the true random shuffle
    this.gridEl?.classList.add('is-revealed');
    for (const card of this.gridEl?.querySelectorAll('.cabelo-snack-card') || []) {
      const cIdx = Number(card.getAttribute('data-snack-index'));
      const cOutcome = this.outcomes[cIdx];
      if (cOutcome) {
        card.classList.add(`outcome-${cOutcome}`);
        const badgeEl = card.querySelector('.cabelo-snack-mystery');
        if (badgeEl) {
          badgeEl.textContent = this.i18n.t(`cabelo.revealTags.${cOutcome}`);
        }
      }
      if (cIdx === index) {
        card.classList.add('is-picked');
      } else {
        card.classList.add('is-dimmed');
      }
      card.disabled = true;
    }

    if (this.resultEl && this.resultTitleEl && this.resultDescEl) {
      this.resultEl.className = `cabelo-result-banner outcome-${outcome}`;
      this.resultTitleEl.textContent = this.i18n.t(`cabelo.outcomes.${outcome}.title`);
      this.resultDescEl.textContent = this.i18n.t(`cabelo.outcomes.${outcome}.desc`);
    }

    const t = window.setTimeout(() => {
      this.close();
      this.eventBus.emit('cabelo:resolved', {
        outcome,
        deathPayload: this.lastDeathPayload
      });
    }, revealMs);
    this._timers.push(t);
  }

  /** Hide portal & modal overlays and cancel any pending reveal timers. */
  close() {
    this._clearTimers();
    this.active = false;
    this.locked = false;
    this.portalEl?.classList.add('hidden');
    this.portalEl?.classList.remove('is-opening');
    this.modalEl?.classList.add('hidden');
    this.resultEl?.classList.add('hidden');
  }

  _clearTimers() {
    for (const id of this._timers) window.clearTimeout(id);
    this._timers = [];
  }
}
