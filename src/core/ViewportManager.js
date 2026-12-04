/**
 * @file ViewportManager.js
 * @description Responsive layout and canvas sizing manager.
 * Detects desktop, mobile-landscape, and mobile-portrait viewports,
 * applies `data-layout-mode` to `<html>`, scales the canvas at devicePixelRatio
 * without stretching, and exposes dynamic camera zoom hints for readability.
 */

/**
 * Layout modes supported by NOC Warriors across Desktop and Mobile orientations.
 * @typedef {'desktop' | 'mobile-landscape' | 'mobile-portrait'} LayoutMode
 */

/**
 * Manages responsive canvas sizing, layout mode classification, and camera framing.
 */
export class ViewportManager {
  /**
   * @param {HTMLCanvasElement} canvas - Primary gameplay canvas element.
   * @param {HTMLElement} stageContainer - Parent element wrapping the gameplay stage.
   * @param {import('./EventBus.js').EventBus} eventBus - Shared event bus.
   */
  constructor(canvas, stageContainer, eventBus) {
    this.canvas = canvas;
    this.stageContainer = stageContainer;
    this.eventBus = eventBus;

    /** @type {LayoutMode} */
    this.mode = 'desktop';
    /** @type {number} CSS pixel width of the gameplay stage */
    this.width = 1280;
    /** @type {number} CSS pixel height of the gameplay stage */
    this.height = 720;
    /** @type {number} Clamped DPR for crisp ink lines without mobile GPU overload */
    this.dpr = 1;
    /** @type {boolean} Whether touch controls should be shown by default */
    this.isTouchDevice = false;
    /** @type {boolean} User override from settings modal */
    this.forceTouch = false;

    this._onResize = this.update.bind(this);
    window.addEventListener('resize', this._onResize);
    window.addEventListener('orientationchange', this._onResize);
  }

  /**
   * Allow or disallow forcing touch controls on desktop browsers for testing/hybrids.
   * @param {boolean} enabled - Force touch controls flag.
   */
  setForceTouch(enabled) {
    this.forceTouch = Boolean(enabled);
    this._syncTouchAttribute();
  }

  /**
   * Recompute layout mode, canvas backing dimensions, and camera zoom.
   * Should be called on initialization and whenever the viewport resizes.
   */
  update() {
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    this.isTouchDevice =
      'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;

    // Classify viewport into 3 distinct ergonomic modes
    if (winW < 768 && winH >= winW) {
      this.mode = 'mobile-portrait';
    } else if (winW <= 1024 && (this.isTouchDevice || winH < 540)) {
      this.mode = 'mobile-landscape';
    } else {
      this.mode = 'desktop';
    }

    document.documentElement.dataset.layoutMode = this.mode;
    this._syncTouchAttribute();

    const rect = this.stageContainer.getBoundingClientRect();
    this.width = Math.max(320, Math.round(rect.width || winW));
    this.height = Math.max(200, Math.round(rect.height || winH));

    // Cap DPR at 2 so mobile WebViews stay locked at 60fps
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);

    this.eventBus.emit('viewport:changed', {
      mode: this.mode,
      width: this.width,
      height: this.height,
      dpr: this.dpr,
      cameraZoom: this.getRecommendedZoom()
    });
  }

  /**
   * Calculate optimal world-to-screen zoom factor so characters stay readable
   * across tall portrait phones, wide landscape phones, and 4K desktops.
   * @returns {number} Multiplicative world scale factor.
   */
  getRecommendedZoom() {
    // Base reference stage height is 680px in world space
    const baseScale = this.height / 640;
    if (this.mode === 'mobile-portrait') {
      // Zoom slightly closer in portrait so Cledenir and enemies remain crisp
      return Math.max(0.68, Math.min(1.15, (this.width / 540) * 1.05));
    }
    if (this.mode === 'mobile-landscape') {
      return Math.max(0.62, Math.min(1.1, baseScale * 1.15));
    }
    return Math.max(0.8, Math.min(1.45, baseScale));
  }

  /**
   * Toggle HTML attribute controlling visibility of the virtual touch deck.
   */
  _syncTouchAttribute() {
    const showTouch =
      this.forceTouch ||
      this.mode === 'mobile-portrait' ||
      this.mode === 'mobile-landscape' ||
      this.isTouchDevice;
    document.documentElement.dataset.showTouch = showTouch ? 'true' : 'false';
  }

  /**
   * Unregister window resize listeners when tearing down.
   */
  destroy() {
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('orientationchange', this._onResize);
  }
}
