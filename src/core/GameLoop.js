/**
 * @file GameLoop.js
 * @description Fixed-timestep animation loop with hitstop freeze support.
 * Runs deterministic 60Hz simulation steps while rendering at the display's
 * native refresh rate. Heavy comic impacts trigger brief hitstop freezes
 * without halting visual shake or UI responsiveness.
 */

/**
 * Fixed-step simulation driver wrapping requestAnimationFrame.
 */
export class GameLoop {
  /**
   * @param {Object} options - Loop callbacks and timing settings.
   * @param {(dt: number) => void} options.onUpdate - Fixed-step simulation update.
   * @param {() => void} options.onRender - Per-frame canvas render callback.
   * @param {(dt: number) => void} [options.onVisualTick] - Optional tick that runs even during hitstop (e.g., camera shake).
   * @param {number} [options.fixedStep=1/60] - Fixed simulation step in seconds.
   * @param {number} [options.maxDelta=0.05] - Clamp ceiling to prevent spiral of death after tab switches.
   */
  constructor({
    onUpdate,
    onRender,
    onVisualTick = null,
    fixedStep = 1 / 60,
    maxDelta = 0.05
  }) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
    this.onVisualTick = onVisualTick;
    this.fixedStep = fixedStep;
    this.maxDelta = maxDelta;

    /** @type {number} */
    this.accumulator = 0;
    /** @type {number} */
    this.lastTimestamp = 0;
    /** @type {number} Remaining hitstop freeze duration in seconds */
    this.hitstopTimer = 0;
    /** @type {boolean} */
    this.running = false;
    /** @type {boolean} */
    this.paused = false;
    /** @type {number | null} */
    this.rafId = null;

    this._tick = this._tick.bind(this);
  }

  /**
   * Start the requestAnimationFrame loop.
   */
  start() {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this._tick);
  }

  /**
   * Halt the loop completely and release animation frame callback.
   */
  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /**
   * Pause or unpause simulation updates while keeping rendering intact.
   * @param {boolean} paused - Target pause state.
   */
  setPaused(paused) {
    this.paused = paused;
    this.accumulator = 0;
  }

  /**
   * Freeze physics/combat simulation briefly for tactile comic impact emphasis.
   * Keeps the longest requested hitstop if overlapping hits occur.
   * @param {number} seconds - Freeze duration in seconds (typically 0.04 to 0.08).
   */
  triggerHitstop(seconds) {
    if (seconds > this.hitstopTimer) {
      this.hitstopTimer = seconds;
    }
  }

  /**
   * Internal frame callback invoked by requestAnimationFrame.
   * @param {number} timestamp - High-resolution frame timestamp in ms.
   */
  _tick(timestamp) {
    if (!this.running) return;

    const rawDelta = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;
    const frameDelta = Math.min(rawDelta, this.maxDelta);

    if (!this.paused) {
      if (this.onVisualTick) {
        this.onVisualTick(frameDelta);
      }

      if (this.hitstopTimer > 0) {
        // Consume hitstop freeze before resuming simulation integration
        this.hitstopTimer = Math.max(0, this.hitstopTimer - frameDelta);
      } else {
        this.accumulator += frameDelta;
        while (this.accumulator >= this.fixedStep) {
          this.onUpdate(this.fixedStep);
          this.accumulator -= this.fixedStep;
        }
      }
    }

    this.onRender();
    this.rafId = requestAnimationFrame(this._tick);
  }
}
