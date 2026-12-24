/**
 * @file ControlsConfigManager.js
 * @description Persisted user preferences for Desktop keyboard bindings and
 * per-layout Mobile/Desktop virtual touch button offsets and sizes.
 * Emits `controls:changed` whenever bindings or touch layouts mutate.
 */

export const CONTROLS_STORAGE_KEY = 'noc_warriors_controls_v1';

/** Actions exposed in the Desktop Keybind Remapper UI. */
export const REBINDABLE_ACTIONS = [
  'moveLeft',
  'moveRight',
  'jump',
  'down',
  'attack',
  'dash',
  'grapple',
  'shock90v',
  'holdMusic',
  'sipFury',
  'interact'
];

/** Virtual controls customizable in the Touch Layout Editor. */
export const TOUCH_CONTROL_IDS = [
  'move_pad',
  'drop',
  'attack',
  'jump',
  'dash',
  'grapple',
  'shock90v',
  'holdMusic',
  'sipFury'
];

/** Default KeyboardEvent.code lists per logical action (slot 0 = primary key). */
export const DEFAULT_ACTION_KEYS = {
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  jump: ['KeyW', 'Space', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  attack: ['KeyJ', 'KeyZ'],
  dash: ['KeyQ', 'KeyE'],
  grapple: ['Digit1', 'KeyK', 'KeyX'],
  shock90v: ['Digit2', 'KeyL', 'KeyC'],
  holdMusic: ['Digit3', 'KeyU', 'KeyV'],
  sipFury: ['KeyR', 'Digit4', 'KeyI', 'ShiftLeft', 'ShiftRight'],
  interact: ['KeyF', 'Enter'],
  pause: ['Escape', 'KeyP']
};

/**
 * Format a browser KeyboardEvent.code into a compact keycap label.
 * @param {string} code - KeyboardEvent.code (e.g. `'KeyQ'`, `'Digit1'`, `'Space'`).
 * @returns {string} Readable label.
 */
export function formatKeyLabel(code) {
  if (!code) return '?';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM${code.slice(6)}`;
  const map = {
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Space: 'SPC',
    ShiftLeft: 'LSHF',
    ShiftRight: 'RSHF',
    ControlLeft: 'LCTL',
    ControlRight: 'RCTL',
    AltLeft: 'LALT',
    AltRight: 'RALT',
    Enter: 'ENT',
    Escape: 'ESC',
    Backspace: 'BKSP',
    Tab: 'TAB',
    Backquote: '`'
  };
  return map[code] ?? code.toUpperCase().slice(0, 5);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function cloneDefaultKeys() {
  const out = {};
  for (const [action, codes] of Object.entries(DEFAULT_ACTION_KEYS)) {
    out[action] = [...codes];
  }
  return out;
}

function createEmptyTouchLayout() {
  const items = {};
  for (const id of TOUCH_CONTROL_IDS) {
    items[id] = { dx: 0, dy: 0, scale: 1 };
  }
  return { globalScale: 1, items };
}

function createDefaultTouchLayouts() {
  return {
    'mobile-portrait': createEmptyTouchLayout(),
    'mobile-landscape': createEmptyTouchLayout(),
    desktop: createEmptyTouchLayout()
  };
}

function safeReadStorage() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(CONTROLS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function safeWriteStorage(data) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota/privacy restrictions cleanly
  }
}

/**
 * Manages persisted keybindings and per-layout touch control offsets/scales.
 */
export class ControlsConfigManager {
  /**
   * @param {import('./EventBus.js').EventBus | null} [eventBus=null] - Shared EventBus.
   */
  constructor(eventBus = null) {
    this.eventBus = eventBus;
    this.actionKeys = cloneDefaultKeys();
    this.touchLayouts = createDefaultTouchLayouts();
    this._keyToActions = new Map();

    this.load();
    this._rebuildReverseMap();
  }

  /**
   * Load persisted settings from localStorage if available.
   */
  load() {
    const saved = safeReadStorage();
    if (!saved || typeof saved !== 'object') return;

    if (saved.actionKeys && typeof saved.actionKeys === 'object') {
      for (const action of REBINDABLE_ACTIONS) {
        const list = saved.actionKeys[action];
        if (Array.isArray(list) && list.length > 0) {
          const valid = list.filter((c) => typeof c === 'string' && c.length > 0 && c !== 'Escape');
          if (valid.length > 0) {
            this.actionKeys[action] = [...new Set(valid)];
          }
        }
      }
    }

    if (saved.touchLayouts && typeof saved.touchLayouts === 'object') {
      for (const mode of Object.keys(this.touchLayouts)) {
        const src = saved.touchLayouts[mode];
        if (!src || typeof src !== 'object') continue;
        const dst = createEmptyTouchLayout();
        if (Number.isFinite(src.globalScale)) {
          dst.globalScale = clamp(src.globalScale, 0.7, 1.4);
        }
        if (src.items && typeof src.items === 'object') {
          for (const id of TOUCH_CONTROL_IDS) {
            const item = src.items[id];
            if (!item || typeof item !== 'object') continue;
            dst.items[id] = {
              dx: Number.isFinite(item.dx) ? Math.round(item.dx) : 0,
              dy: Number.isFinite(item.dy) ? Math.round(item.dy) : 0,
              scale: Number.isFinite(item.scale) ? clamp(item.scale, 0.65, 1.55) : 1
            };
          }
        }
        this.touchLayouts[mode] = dst;
      }
    }

    this._rebuildReverseMap();
  }

  /**
   * Save current settings to localStorage and notify listeners.
   */
  save() {
    safeWriteStorage({
      actionKeys: this.actionKeys,
      touchLayouts: this.touchLayouts
    });
    this.eventBus?.emit('controls:changed', {
      actionKeys: this.actionKeys,
      touchLayouts: this.touchLayouts
    });
  }

  /**
   * Rebuild fast `code -> action[]` lookup table.
   */
  _rebuildReverseMap() {
    this._keyToActions.clear();
    for (const [action, codes] of Object.entries(this.actionKeys)) {
      for (const code of codes) {
        if (!this._keyToActions.has(code)) {
          this._keyToActions.set(code, []);
        }
        const list = this._keyToActions.get(code);
        if (!list.includes(action)) list.push(action);
      }
    }
  }

  /**
   * Return all bound KeyboardEvent.code strings for an action.
   * @param {string} action - Logical action name.
   * @returns {string[]} Bound key codes.
   */
  getBindingsForAction(action) {
    return [...(this.actionKeys[action] ?? DEFAULT_ACTION_KEYS[action] ?? [])];
  }

  /**
   * Return the primary KeyboardEvent.code for an action (slot 0).
   * @param {string} action - Logical action name.
   * @returns {string} Primary code.
   */
  getPrimaryKey(action) {
    const list = this.actionKeys[action] ?? DEFAULT_ACTION_KEYS[action] ?? [];
    return list[0] ?? '';
  }

  /**
   * Lookup logical actions bound to a KeyboardEvent.code.
   * @param {string} code - Browser KeyboardEvent.code.
   * @returns {string[]} Matching actions.
   */
  getActionsForKey(code) {
    return this._keyToActions.get(code) ?? [];
  }

  /**
   * Rebind an action's primary key. Rejects `'Escape'` so pause/cancel stays accessible.
   * Removes conflicts from other rebindable actions, swapping primaries so no action
   * is ever left unbound.
   * @param {string} action - Logical action in `REBINDABLE_ACTIONS`.
   * @param {string} newCode - Browser KeyboardEvent.code.
   * @returns {boolean} True if binding updated.
   */
  rebindAction(action, newCode) {
    if (!REBINDABLE_ACTIONS.includes(action)) return false;
    if (!newCode || typeof newCode !== 'string' || newCode === 'Escape') return false;

    const current = this.actionKeys[action] ?? [];
    const oldPrimary = current[0] ?? null;

    if (oldPrimary === newCode) return true;

    // Remove newCode from any other rebindable action, swapping oldPrimary if primary collided
    for (const other of REBINDABLE_ACTIONS) {
      if (other === action) continue;
      const list = this.actionKeys[other] ?? [];
      const idx = list.indexOf(newCode);
      if (idx === -1) continue;

      if (idx === 0 && oldPrimary) {
        list[0] = oldPrimary;
        this.actionKeys[other] = [...new Set(list)];
      } else {
        const filtered = list.filter((c) => c !== newCode);
        if (filtered.length === 0 && oldPrimary) filtered.push(oldPrimary);
        this.actionKeys[other] = filtered;
      }
    }

    const updated = [newCode, ...current.filter((c) => c !== newCode)];
    this.actionKeys[action] = updated;
    this._rebuildReverseMap();
    this.save();
    return true;
  }

  /**
   * Restore default desktop keybindings.
   */
  resetKeyBindings() {
    this.actionKeys = cloneDefaultKeys();
    this._rebuildReverseMap();
    this.save();
  }

  /**
   * Return touch layout configuration for a given layout mode.
   * @param {'mobile-portrait' | 'mobile-landscape' | 'desktop'} mode
   * @returns {{ globalScale: number, items: Record<string, { dx: number, dy: number, scale: number }> }}
   */
  getTouchLayout(mode) {
    const key = this.touchLayouts[mode] ? mode : 'desktop';
    const layout = this.touchLayouts[key];
    const items = {};
    for (const id of TOUCH_CONTROL_IDS) {
      const src = layout.items[id] ?? { dx: 0, dy: 0, scale: 1 };
      items[id] = { dx: src.dx, dy: src.dy, scale: src.scale };
    }
    return { globalScale: layout.globalScale, items };
  }

  /**
   * Update a single touch control offset/scale inside a specific layout mode.
   * @param {string} mode - Layout mode key.
   * @param {string} touchId - Control identifier from `TOUCH_CONTROL_IDS`.
   * @param {{ dx?: number, dy?: number, scale?: number }} patch - Partial override.
   * @param {boolean} [emit=true] - Whether to persist/emit immediately.
   */
  setTouchItem(mode, touchId, patch = {}, emit = true) {
    if (!TOUCH_CONTROL_IDS.includes(touchId)) return;
    const key = this.touchLayouts[mode] ? mode : 'desktop';
    const target = this.touchLayouts[key].items[touchId];
    if (Number.isFinite(patch.dx)) target.dx = Math.round(patch.dx);
    if (Number.isFinite(patch.dy)) target.dy = Math.round(patch.dy);
    if (Number.isFinite(patch.scale)) target.scale = clamp(patch.scale, 0.65, 1.55);
    if (emit) this.save();
  }

  /**
   * Set global multiplier scale for a touch layout mode.
   * @param {string} mode - Layout mode key.
   * @param {number} scale - Global scale factor (`[0.7, 1.4]`).
   */
  setTouchGlobalScale(mode, scale) {
    const key = this.touchLayouts[mode] ? mode : 'desktop';
    if (!Number.isFinite(scale)) return;
    this.touchLayouts[key].globalScale = clamp(scale, 0.7, 1.4);
    this.save();
  }

  /**
   * Replace an entire touch layout snapshot (used for Cancel rollback).
   * @param {string} mode - Layout mode key.
   * @param {{ globalScale: number, items: Record<string, { dx: number, dy: number, scale: number }> }} snapshot
   */
  restoreTouchLayout(mode, snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return;
    const key = this.touchLayouts[mode] ? mode : 'desktop';
    const fresh = createEmptyTouchLayout();
    if (Number.isFinite(snapshot.globalScale)) {
      fresh.globalScale = clamp(snapshot.globalScale, 0.7, 1.4);
    }
    for (const id of TOUCH_CONTROL_IDS) {
      const src = snapshot.items?.[id];
      if (!src) continue;
      fresh.items[id] = {
        dx: Number.isFinite(src.dx) ? Math.round(src.dx) : 0,
        dy: Number.isFinite(src.dy) ? Math.round(src.dy) : 0,
        scale: Number.isFinite(src.scale) ? clamp(src.scale, 0.65, 1.55) : 1
      };
    }
    this.touchLayouts[key] = fresh;
    this.save();
  }

  /**
   * Reset all touch control positions and scales for the specified mode.
   * @param {string} mode - Layout mode key.
   */
  resetTouchLayout(mode) {
    const key = this.touchLayouts[mode] ? mode : 'desktop';
    this.touchLayouts[key] = createEmptyTouchLayout();
    this.save();
  }
}
