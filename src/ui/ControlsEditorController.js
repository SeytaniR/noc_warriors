/**
 * @file ControlsEditorController.js
 * @description Interactive UI editors for Desktop Keyboard Remapping (`#modal-keybinds`)
 * and Mobile/Desktop Virtual Touch Layout Customization (`#touch-editor-bar` + live drag).
 */

import {
  REBINDABLE_ACTIONS,
  formatKeyLabel
} from '../core/ControlsConfigManager.js';

/**
 * Coordinates keybind listening and touch control drag/resize workflows.
 */
export class ControlsEditorController {
  /**
   * @param {object} deps
   * @param {import('../core/EventBus.js').EventBus} deps.eventBus
   * @param {import('../i18n/I18nManager.js').I18nManager} deps.i18n
   * @param {import('../core/InputManager.js').InputManager} deps.input
   * @param {import('../core/ControlsConfigManager.js').ControlsConfigManager} deps.controlsConfig
   * @param {import('../core/ViewportManager.js').ViewportManager} deps.viewport
   * @param {import('./ModalController.js').ModalController} deps.modals
   * @param {import('./TouchControlsController.js').TouchControlsController} deps.touchControls
   */
  constructor({ eventBus, i18n, input, controlsConfig, viewport, modals, touchControls }) {
    this.eventBus = eventBus;
    this.i18n = i18n;
    this.input = input;
    this.controlsConfig = controlsConfig;
    this.viewport = viewport;
    this.modals = modals;
    this.touchControls = touchControls;

    this.listeningAction = null;
    this.editingTouch = false;
    this.selectedTouchId = null;
    this._touchSnapshot = null;
    this._dragState = null;

    this.keybindsGrid = document.getElementById('keybinds-grid');
    this.editorBar = document.getElementById('touch-editor-bar');
    this.selectedLabelEl = document.getElementById('touch-editor-selected');
    this.scaleSlider = document.getElementById('touch-editor-scale');
    this.scaleValEl = document.getElementById('touch-editor-scale-val');
    this.deck = document.getElementById('touch-deck');

    this._bindKeybindsUi();
    this._bindTouchEditorUi();
    this._bindTouchDragging();

    this.eventBus.on('i18n:changed', () => {
      this._renderKeybindsGrid();
      this._syncEditorBar();
    });
    this.eventBus.on('controls:changed', () => {
      if (!this.modals.modals.keybinds?.classList.contains('hidden')) {
        this._renderKeybindsGrid();
      }
      if (this.editingTouch) {
        this._syncEditorBar();
      }
    });
  }

  /**
   * Wire Settings -> Keybind Remapper modal buttons and capture handler.
   */
  _bindKeybindsUi() {
    document.getElementById('btn-open-keybinds')?.addEventListener('click', () => {
      this.eventBus.emit('input:gesture');
      this.eventBus.emit('sfx:uiClick');
      this._stopListening();
      this._renderKeybindsGrid();
      this.modals.show('keybinds');
    });

    document.getElementById('btn-reset-keybinds')?.addEventListener('click', () => {
      this.eventBus.emit('sfx:uiClick');
      this._stopListening();
      this.controlsConfig.resetKeyBindings();
      this._renderKeybindsGrid();
    });

    document.getElementById('btn-close-keybinds')?.addEventListener('click', () => {
      this.eventBus.emit('sfx:uiClick');
      this._stopListening();
      this.modals.show('settings');
    });

    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.listeningAction) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.code === 'Escape') {
          this._stopListening();
          this._renderKeybindsGrid();
          return;
        }
        this.controlsConfig.rebindAction(this.listeningAction, e.code);
        this.eventBus.emit('sfx:uiClick');
        this._stopListening();
        this._renderKeybindsGrid();
      },
      true
    );
  }

  _startListening(action) {
    this.listeningAction = action;
    this.input.setCaptureSuspended(true);
    this._renderKeybindsGrid();
  }

  _stopListening() {
    this.listeningAction = null;
    this.input.setCaptureSuspended(false);
  }

  _renderKeybindsGrid() {
    if (!this.keybindsGrid) return;
    this.keybindsGrid.innerHTML = '';

    for (const action of REBINDABLE_ACTIONS) {
      const row = document.createElement('div');
      row.className = 'keybind-row';

      const label = document.createElement('span');
      label.className = 'keybind-action-label';
      label.textContent = this.i18n.t(`controls.actions.${action}`);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'keybind-btn';
      btn.setAttribute('data-rebind-action', action);
      if (this.listeningAction === action) {
        btn.classList.add('is-listening');
        btn.textContent = this.i18n.t('controls.listening');
      } else {
        btn.textContent = formatKeyLabel(this.controlsConfig.getPrimaryKey(action));
      }

      btn.addEventListener('click', () => {
        this.eventBus.emit('sfx:uiClick');
        if (this.listeningAction === action) {
          this._stopListening();
          this._renderKeybindsGrid();
        } else {
          this._startListening(action);
        }
      });

      row.append(label, btn);
      this.keybindsGrid.appendChild(row);
    }
  }

  /**
   * Wire Settings -> Live Touch Controls Layout Editor toolbar buttons.
   */
  _bindTouchEditorUi() {
    document.getElementById('btn-open-touch-editor')?.addEventListener('click', () => {
      this.eventBus.emit('input:gesture');
      this.eventBus.emit('sfx:uiClick');
      this.openTouchEditor();
    });

    document.getElementById('btn-touch-editor-reset')?.addEventListener('click', () => {
      this.eventBus.emit('sfx:uiClick');
      this.controlsConfig.resetTouchLayout(this._currentMode());
      this.touchControls.applyLayout();
      this._syncEditorBar();
    });

    document.getElementById('btn-touch-editor-cancel')?.addEventListener('click', () => {
      this.eventBus.emit('sfx:uiClick');
      this.closeTouchEditor({ save: false });
    });

    document.getElementById('btn-touch-editor-save')?.addEventListener('click', () => {
      this.eventBus.emit('sfx:uiClick');
      this.closeTouchEditor({ save: true });
    });

    this.scaleSlider?.addEventListener('input', (e) => {
      if (!this.editingTouch) return;
      const scale = Number(e.target.value) / 100;
      const mode = this._currentMode();
      if (this.selectedTouchId) {
        this.controlsConfig.setTouchItem(mode, this.selectedTouchId, { scale });
      } else {
        this.controlsConfig.setTouchGlobalScale(mode, scale);
      }
      this.touchControls.applyLayout();
      this._syncEditorBar();
    });
  }

  _currentMode() {
    return this.viewport?.mode || document.documentElement.dataset.layoutMode || 'desktop';
  }

  /**
   * Enter interactive drag & resize mode for on-screen touch controls.
   */
  openTouchEditor() {
    const mode = this._currentMode();
    this._touchSnapshot = this.controlsConfig.getTouchLayout(mode);
    this.editingTouch = true;
    this.selectedTouchId = null;

    this.modals.show('none');
    document.documentElement.dataset.editingTouch = 'true';
    document.documentElement.dataset.showTouch = 'true';
    this.editorBar?.classList.remove('hidden');
    this.touchControls.setEditing(true);
    this.touchControls.applyLayout();
    this._highlightSelected();
    this._syncEditorBar();
  }

  /**
   * Exit interactive touch layout editor, optionally restoring prior snapshot.
   * @param {{ save?: boolean }} [opts]
   */
  closeTouchEditor({ save = true } = {}) {
    if (!this.editingTouch) return;
    const mode = this._currentMode();
    if (!save && this._touchSnapshot) {
      this.controlsConfig.restoreTouchLayout(mode, this._touchSnapshot);
    }

    this.editingTouch = false;
    this.selectedTouchId = null;
    this._dragState = null;
    this._touchSnapshot = null;

    delete document.documentElement.dataset.editingTouch;
    this.editorBar?.classList.add('hidden');
    this.touchControls.setEditing(false);
    this.viewport?._syncTouchAttribute?.();
    this.touchControls.applyLayout();
    this._highlightSelected();
    this.modals.show('settings');
  }

  /**
   * Allow selecting and dragging every `[data-touch-id]` control when editing.
   */
  _bindTouchDragging() {
    if (!this.deck) return;

    const onDown = (e) => {
      if (!this.editingTouch) return;
      const el = e.target.closest?.('[data-touch-id]');
      if (!el || !this.deck.contains(el)) return;

      e.preventDefault();
      e.stopPropagation();
      const touchId = el.getAttribute('data-touch-id');
      this.selectedTouchId = touchId;
      this._highlightSelected();
      this._syncEditorBar();

      const mode = this._currentMode();
      const layout = this.controlsConfig.getTouchLayout(mode);
      const item = layout.items[touchId] ?? { dx: 0, dy: 0, scale: 1 };
      const rect = el.getBoundingClientRect();

      this._dragState = {
        pointerId: e.pointerId,
        el,
        touchId,
        startX: e.clientX,
        startY: e.clientY,
        originDx: item.dx,
        originDy: item.dy,
        originLeft: rect.left,
        originTop: rect.top,
        rectW: rect.width,
        rectH: rect.height
      };
      el.setPointerCapture?.(e.pointerId);
    };

    const onMove = (e) => {
      if (!this._dragState || e.pointerId !== this._dragState.pointerId) return;
      e.preventDefault();
      const ds = this._dragState;
      const rawMoveX = e.clientX - ds.startX;
      const rawMoveY = e.clientY - ds.startY;

      // Clamp dragged button box safely inside viewport & below top editor toolbar
      const minLeft = 6;
      const maxLeft = Math.max(minLeft, window.innerWidth - ds.rectW - 6);
      const minTop = 68;
      const maxTop = Math.max(minTop, window.innerHeight - ds.rectH - 6);
      const clampedMoveX =
        Math.max(minLeft, Math.min(maxLeft, ds.originLeft + rawMoveX)) - ds.originLeft;
      const clampedMoveY =
        Math.max(minTop, Math.min(maxTop, ds.originTop + rawMoveY)) - ds.originTop;

      const dx = Math.round(ds.originDx + clampedMoveX);
      const dy = Math.round(ds.originDy + clampedMoveY);

      this.controlsConfig.setTouchItem(this._currentMode(), ds.touchId, { dx, dy }, false);
      this.touchControls.applyLayout();
    };

    const onUp = (e) => {
      if (!this._dragState || e.pointerId !== this._dragState.pointerId) return;
      this.controlsConfig.save();
      this._dragState = null;
    };

    this.deck.addEventListener('pointerdown', onDown, true);
    this.deck.addEventListener('pointermove', onMove, true);
    this.deck.addEventListener('pointerup', onUp, true);
    this.deck.addEventListener('pointercancel', onUp, true);
  }

  _highlightSelected() {
    if (!this.deck) return;
    for (const el of this.deck.querySelectorAll('[data-touch-id]')) {
      el.classList.toggle(
        'is-editing-selected',
        this.editingTouch && el.getAttribute('data-touch-id') === this.selectedTouchId
      );
    }
  }

  _syncEditorBar() {
    if (!this.editingTouch) return;
    const mode = this._currentMode();
    const layout = this.controlsConfig.getTouchLayout(mode);
    const id = this.selectedTouchId;

    if (this.selectedLabelEl) {
      this.selectedLabelEl.textContent = id
        ? `${id.replace('_', ' ').toUpperCase()}`
        : this.i18n.t('controls.touchGlobalLabel');
    }
    const scale = id ? (layout.items[id]?.scale ?? 1) : (layout.globalScale ?? 1);
    const pct = Math.round(scale * 100);
    if (this.scaleSlider) this.scaleSlider.value = String(pct);
    if (this.scaleValEl) this.scaleValEl.textContent = `${pct}%`;
  }
}
