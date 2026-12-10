/**
 * @file TouchControlsController.js
 * @description Binds multi-touch pointer events on the virtual gamepad deck
 * (continuous horizontal Slide-Pad + ergonomic action cluster) to InputManager
 * logical actions with clean pointer-capture cleanup.
 */

/**
 * Connects virtual on-screen buttons and slide-pad to InputManager without polling DOM in ECS.
 */
export class TouchControlsController {
  /**
   * @param {import('../core/InputManager.js').InputManager} input - Action input manager.
   */
  constructor(input) {
    this.input = input;
    this.deck = document.getElementById('touch-deck');
    this.movePad = document.getElementById('touch-move-pad');
    this.movePuck = document.getElementById('touch-move-puck');
    this._movePointerId = null;

    this._bindTouchButtons();
    this._bindMovePad();
  }

  /**
   * Attach pointerdown / pointerup / pointercancel handlers to all `[data-action]` buttons.
   */
  _bindTouchButtons() {
    if (!this.deck) return;
    const buttons = this.deck.querySelectorAll('[data-action]');

    for (const btn of buttons) {
      const action = btn.getAttribute('data-action');
      if (!action) continue;

      const release = (e) => {
        btn.classList.remove('is-pressed');
        this.input.setVirtualAction(action, false, `ptr_${e.pointerId}`);
      };

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture?.(e.pointerId);
        btn.classList.add('is-pressed');
        this.input.setVirtualAction(action, true, `ptr_${e.pointerId}`);
      });

      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    }
  }

  /**
   * Bind continuous horizontal Slide-Pad for effortless left/right direction switching
   * without lifting the thumb.
   */
  _bindMovePad() {
    if (!this.movePad) return;

    const updateFromPointer = (clientX) => {
      const rect = this.movePad.getBoundingClientRect();
      const half = Math.max(1, rect.width * 0.5);
      const norm = Math.max(-1, Math.min(1, (clientX - (rect.left + half)) / half));
      const deadzone = 0.16;

      const left = norm < -deadzone;
      const right = norm > deadzone;
      this.input.setVirtualAction('moveLeft', left, 'slide_pad');
      this.input.setVirtualAction('moveRight', right, 'slide_pad');

      this.movePad.classList.toggle('dir-left', left);
      this.movePad.classList.toggle('dir-right', right);
      this.movePad.setAttribute('aria-valuenow', left ? '-1' : right ? '1' : '0');

      if (this.movePuck) {
        const travel = Math.max(14, half - 22);
        this.movePuck.style.transform = `translateX(${(norm * travel).toFixed(1)}px)`;
      }
    };

    const resetPad = (e) => {
      if (this._movePointerId !== null && e.pointerId !== this._movePointerId) return;
      this._movePointerId = null;
      this.input.setVirtualAction('moveLeft', false, 'slide_pad');
      this.input.setVirtualAction('moveRight', false, 'slide_pad');
      this.movePad.classList.remove('is-active', 'dir-left', 'dir-right');
      this.movePad.setAttribute('aria-valuenow', '0');
      if (this.movePuck) {
        this.movePuck.style.transform = 'translateX(0px)';
      }
    };

    this.movePad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this._movePointerId = e.pointerId;
      this.movePad.setPointerCapture?.(e.pointerId);
      this.movePad.classList.add('is-active');
      updateFromPointer(e.clientX);
    });

    this.movePad.addEventListener('pointermove', (e) => {
      if (this._movePointerId !== e.pointerId) return;
      updateFromPointer(e.clientX);
    });

    this.movePad.addEventListener('pointerup', resetPad);
    this.movePad.addEventListener('pointercancel', resetPad);
    this.movePad.addEventListener('lostpointercapture', resetPad);
  }
}
