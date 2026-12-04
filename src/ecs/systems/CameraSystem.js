/**
 * @file CameraSystem.js
 * @description Smoothly follows the hero inside arena boundaries, adapts zoom
 * dynamically per ViewportManager layout mode, and applies trauma-based shake.
 */

/**
 * Tracks player focus, zoom framing, and decaying screen-shake offsets.
 */
export class CameraSystem {
  /**
   * @param {import('../../core/ViewportManager.js').ViewportManager} viewport - Responsive viewport manager.
   * @param {object} arenaConfig - Arena bounds.
   * @param {import('../../core/EventBus.js').EventBus} eventBus - Shared event bus.
   */
  constructor(viewport, arenaConfig, eventBus) {
    this.viewport = viewport;
    this.arena = arenaConfig;
    this.eventBus = eventBus;

    this.x = arenaConfig.width * 0.5;
    this.y = arenaConfig.height * 0.55;
    this.zoom = 1;
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;

    this._unsubShake = this.eventBus.on('camera:shake', (p) => {
      this.addTrauma(p?.amount ?? 0.25);
    });
  }

  /**
   * Add decaying screen-shake trauma clamped to [0, 1].
   * @param {number} amount - Shake intensity impulse.
   */
  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /**
   * Advance trauma decay even when gameplay simulation is paused in hitstop.
   * @param {number} dt - Frame delta in seconds.
   */
  tickVisual(dt) {
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
      const shake = this.trauma * this.trauma * 24;
      this.shakeX = (Math.random() * 2 - 1) * shake;
      this.shakeY = (Math.random() * 2 - 1) * shake;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  /**
   * Smoothly follow the hero and clamp camera edges to arena boundaries.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    this.zoom = this.viewport.getRecommendedZoom();

    const players = world.query('playerControl', 'transform');
    if (players.length > 0) {
      const pTr = world.getComponent(players[0], 'transform');
      const targetX = pTr.x + pTr.facing * 65;
      const targetY = pTr.y - 120;

      const lerp = Math.min(1, dt * 7.5);
      this.x += (targetX - this.x) * lerp;
      this.y += (targetY - this.y) * lerp;
    }

    // Clamp camera view rectangle inside the NOC room bounds
    const halfViewW = (this.viewport.width * 0.5) / this.zoom;
    const halfViewH = (this.viewport.height * 0.5) / this.zoom;

    if (halfViewW * 2 >= this.arena.width) {
      this.x = this.arena.width * 0.5;
    } else {
      this.x = Math.max(halfViewW, Math.min(this.arena.width - halfViewW, this.x));
    }

    if (halfViewH * 2 >= this.arena.height) {
      this.y = this.arena.height * 0.5;
    } else {
      this.y = Math.max(halfViewH, Math.min(this.arena.height - halfViewH, this.y));
    }
  }

  /**
   * Unsubscribe EventBus listener.
   */
  destroy() {
    this._unsubShake();
  }
}
