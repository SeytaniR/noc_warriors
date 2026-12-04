/**
 * @file TouchControlsController.js
 * @description Binds multi-touch pointer events on the virtual gamepad deck
 * to InputManager logical actions with clean pointer-capture cleanup.
 */

/**
 * Connects virtual on-screen buttons to InputManager without polling DOM in ECS.
 */
export class TouchControlsController {
  /**
   * @param {import('../core/InputManager.js').InputManager} input - Action input manager.
   */
  constructor(input) {
    this.input = input;
    this.deck = document.getElementById('touch-deck');
    this._bindTouchButtons();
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
}
