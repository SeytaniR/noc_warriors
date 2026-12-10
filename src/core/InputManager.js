/**
 * @file InputManager.js
 * @description Unified action-based input aggregator supporting Keyboard,
 * Virtual Touch buttons, and HTML5 Gamepad API.
 * Exposes `isDown`, `justPressed`, and `justReleased` per abstract game action
 * so gameplay systems never hardcode keycodes or touch DOM details.
 */

/** @type {Record<string, string[]>} Mapping of browser KeyboardEvent.code to logical actions */
const DEFAULT_KEY_BINDINGS = {
  ArrowLeft: ['moveLeft'],
  KeyA: ['moveLeft'],
  ArrowRight: ['moveRight'],
  KeyD: ['moveRight'],
  ArrowUp: ['jump'],
  KeyW: ['jump'],
  Space: ['jump'],
  ArrowDown: ['down'],
  KeyS: ['down'],
  KeyJ: ['attack'],
  KeyZ: ['attack'],
  KeyK: ['grapple'],
  KeyX: ['grapple'],
  Digit1: ['grapple'],
  KeyL: ['shock90v'],
  KeyC: ['shock90v'],
  Digit2: ['shock90v'],
  KeyU: ['holdMusic'],
  KeyV: ['holdMusic'],
  Digit3: ['holdMusic'],
  KeyI: ['sipFury'],
  KeyR: ['sipFury'],
  Digit4: ['sipFury'],
  ShiftLeft: ['sipFury'],
  ShiftRight: ['sipFury'],
  KeyQ: ['dash'],
  KeyE: ['dash'],
  KeyF: ['interact'],
  Enter: ['interact'],
  Escape: ['pause'],
  KeyP: ['pause']
};

/**
 * Collects hardware & virtual inputs and latches per-tick edge states.
 */
export class InputManager {
  /**
   * @param {import('./EventBus.js').EventBus} eventBus - Event bus for unlock/pause signals.
   */
  constructor(eventBus) {
    this.eventBus = eventBus;

    /** @type {Set<string>} Currently held keyboard codes */
    this.heldKeys = new Set();
    /** @type {Map<string, Set<string | number>>} Active virtual touch sources per action */
    this.virtualSources = new Map();
    /** @type {Set<string>} Active action states for current simulation tick */
    this.currentActions = new Set();
    /** @type {Set<string>} Action states from previous simulation tick */
    this.previousActions = new Set();
    /** @type {Array<() => void>} Cleanup callbacks for optional DOM bindings */
    this._mouseCleanup = [];
    /** @type {Map<string, ReturnType<typeof setTimeout>>} */
    this._pulseTimers = new Map();

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this.clearAll.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  /**
   * Register or release a virtual touch/UI button press for an action.
   * Tracking by pointerId prevents multi-touch sliding from dropping inputs.
   * @param {string} action - Logical action name (e.g., 'attack', 'moveLeft').
   * @param {boolean} pressed - True while pressed, false on release/cancel.
   * @param {string | number} [sourceId='touch'] - Unique pointer or control identifier.
   */
  setVirtualAction(action, pressed, sourceId = 'touch') {
    if (!this.virtualSources.has(action)) {
      this.virtualSources.set(action, new Set());
    }
    const sources = this.virtualSources.get(action);
    if (pressed) {
      sources.add(sourceId);
      this.eventBus.emit('input:gesture');
    } else {
      sources.delete(sourceId);
    }
  }

  /**
   * Pulse a logical action briefly (e.g., clicking a clickable desktop HUD skill chip).
   * @param {string} action - Logical action name.
   * @param {number} [durationMs=90] - Hold pulse duration in milliseconds.
   */
  pulseVirtualAction(action, durationMs = 90) {
    const prevTimer = this._pulseTimers.get(action);
    if (prevTimer) clearTimeout(prevTimer);

    this.setVirtualAction(action, true, 'hud_click');
    const timer = setTimeout(() => {
      this._pulseTimers.delete(action);
      this.setVirtualAction(action, false, 'hud_click');
    }, durationMs);
    this._pulseTimers.set(action, timer);
  }

  /**
   * Bind Desktop mouse combat controls onto the gameplay canvas:
   * Left Click -> Attack (hold-to-combo), Right Click -> Dash.
   * @param {HTMLCanvasElement | null} canvas - Stage canvas element.
   * @param {() => boolean} [isActiveFn=() => true] - Guard returning true only during active play.
   */
  bindCanvasMouse(canvas, isActiveFn = () => true) {
    if (!canvas || typeof window === 'undefined') return;
    for (const fn of this._mouseCleanup) fn();
    this._mouseCleanup = [];

    const onDown = (e) => {
      if (e.pointerType !== 'mouse' || !isActiveFn()) return;
      if (e.button === 0) {
        this.setVirtualAction('attack', true, 'mouse_l');
      } else if (e.button === 2) {
        e.preventDefault();
        this.setVirtualAction('dash', true, 'mouse_r');
      }
    };

    const onUp = (e) => {
      if (e.pointerType !== 'mouse') return;
      if (e.button === 0) {
        this.setVirtualAction('attack', false, 'mouse_l');
      } else if (e.button === 2) {
        this.setVirtualAction('dash', false, 'mouse_r');
      } else {
        this.setVirtualAction('attack', false, 'mouse_l');
        this.setVirtualAction('dash', false, 'mouse_r');
      }
    };

    const onContext = (e) => e.preventDefault();

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('contextmenu', onContext);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    this._mouseCleanup.push(() => {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('contextmenu', onContext);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    });
  }

  /**
   * Snapshot combined keyboard, touch, and gamepad inputs for the current tick.
   * Must be called once at the start of every fixed simulation step.
   */
  beginTick() {
    this.previousActions = new Set(this.currentActions);
    const next = new Set();

    // 1. Keyboard bindings
    for (const code of this.heldKeys) {
      const actions = DEFAULT_KEY_BINDINGS[code];
      if (actions) {
        for (const action of actions) next.add(action);
      }
    }

    // 2. Virtual touch buttons
    for (const [action, sources] of this.virtualSources.entries()) {
      if (sources.size > 0) {
        next.add(action);
      }
    }

    // 3. Connected standard gamepad (optional)
    this._pollGamepad(next);

    this.currentActions = next;
  }

  /**
   * Check whether a logical action is currently held down.
   * @param {string} action - Logical action name.
   * @returns {boolean} True if held on this tick.
   */
  isDown(action) {
    return this.currentActions.has(action);
  }

  /**
   * Check whether a logical action transitioned from up to down on this tick.
   * @param {string} action - Logical action name.
   * @returns {boolean} True only on the first tick pressed.
   */
  justPressed(action) {
    return this.currentActions.has(action) && !this.previousActions.has(action);
  }

  /**
   * Check whether a logical action transitioned from down to up on this tick.
   * @param {string} action - Logical action name.
   * @returns {boolean} True only on the release tick.
   */
  justReleased(action) {
    return !this.currentActions.has(action) && this.previousActions.has(action);
  }

  /**
   * Clear all held keys and virtual presses (e.g., on window blur or pause).
   */
  clearAll() {
    this.heldKeys.clear();
    this.virtualSources.clear();
    this.currentActions.clear();
    this.previousActions.clear();
  }

  /**
   * Handle keyboard keydown events and notify audio unlock on first gesture.
   * @param {KeyboardEvent} event - Browser keyboard event.
   */
  _handleKeyDown(event) {
    if (DEFAULT_KEY_BINDINGS[event.code]) {
      // Prevent page scroll on Space or Arrow keys during play
      if (!event.repeat) {
        this.eventBus.emit('input:gesture');
      }
      if (event.code === 'Space' || event.code.startsWith('Arrow')) {
        event.preventDefault();
      }
      this.heldKeys.add(event.code);
    }
  }

  /**
   * Handle keyboard keyup events.
   * @param {KeyboardEvent} event - Browser keyboard event.
   */
  _handleKeyUp(event) {
    this.heldKeys.delete(event.code);
  }

  /**
   * Poll the first connected standard gamepad if present.
   * @param {Set<string>} targetSet - Action set to populate.
   */
  _pollGamepad(targetSet) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = pads?.[0];
    if (!pad) return;

    const axisX = pad.axes?.[0] ?? 0;
    const axisY = pad.axes?.[1] ?? 0;
    if (axisX < -0.35 || pad.buttons?.[14]?.pressed) targetSet.add('moveLeft');
    if (axisX > 0.35 || pad.buttons?.[15]?.pressed) targetSet.add('moveRight');
    if (axisY > 0.5 || pad.buttons?.[13]?.pressed) targetSet.add('down');
    if (pad.buttons?.[0]?.pressed || pad.buttons?.[12]?.pressed) targetSet.add('jump');
    if (pad.buttons?.[2]?.pressed) targetSet.add('attack');
    if (pad.buttons?.[1]?.pressed) targetSet.add('dash');
    if (pad.buttons?.[3]?.pressed) targetSet.add('grapple');
    if (pad.buttons?.[4]?.pressed) targetSet.add('shock90v');
    if (pad.buttons?.[5]?.pressed) targetSet.add('holdMusic');
    if (pad.buttons?.[6]?.pressed || pad.buttons?.[7]?.pressed) targetSet.add('sipFury');
    if (pad.buttons?.[8]?.pressed) targetSet.add('interact');
    if (pad.buttons?.[9]?.pressed) targetSet.add('pause');
  }

  /**
   * Remove DOM event listeners.
   */
  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    for (const timer of this._pulseTimers.values()) clearTimeout(timer);
    this._pulseTimers.clear();
    for (const fn of this._mouseCleanup) fn();
    this._mouseCleanup = [];
  }
}
