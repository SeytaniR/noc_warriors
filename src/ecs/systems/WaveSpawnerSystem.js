/**
 * @file WaveSpawnerSystem.js
 * @description Manages escalating NOC incident waves (chamados críticos).
 * Spawns Botnet DDoS Gremlins and Switch Loop Brutes on floor and rack spawn points,
 * restores a small amount of HP between waves, and emits wave lifecycle events.
 */

import { spawnEnemy } from '../../factories/EnemyFactory.js';
import { spawnComicPopup } from '../../factories/VfxFactory.js';

/**
 * Orchestrates incident wave progression and enemy spawning.
 */
export class WaveSpawnerSystem {
  /**
   * @param {object} arenaConfig - Arena layout with spawn points.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized wave banners.
   */
  constructor(arenaConfig, i18n) {
    this.arena = arenaConfig;
    this.i18n = i18n;
    this.wave = 0;
    this.spawnQueue = [];
    this.spawnCooldown = 0;
    this.betweenWaveTimer = 0.6;
  }

  /**
   * Reset wave state when restarting a run.
   */
  reset() {
    this.wave = 0;
    this.spawnQueue = [];
    this.spawnCooldown = 0;
    this.betweenWaveTimer = 0.5;
  }

  /**
   * Check wave completion, enqueue new incident waves, and drip-spawn enemies.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    const players = world.query('playerControl', 'health', 'transform');
    if (players.length === 0) return;

    const pHealth = world.getComponent(players[0], 'health');
    const pTr = world.getComponent(players[0], 'transform');
    if (pHealth.dead) return;

    const aliveEnemies = world.query('ai', 'health').filter((eid) => {
      return !world.getComponent(eid, 'health').dead;
    });

    if (this.spawnQueue.length > 0) {
      this.spawnCooldown -= dt;
      if (this.spawnCooldown <= 0 && aliveEnemies.length < 7) {
        const nextType = this.spawnQueue.shift();
        const pt = this._pickSpawnPoint(pTr.x);
        spawnEnemy(world, nextType, pt.x, pt.y, this.wave);
        this.spawnCooldown = Math.max(0.55, 1.35 - this.wave * 0.08);
      }
      return;
    }

    if (aliveEnemies.length === 0) {
      this.betweenWaveTimer -= dt;
      if (this.betweenWaveTimer <= 0) {
        this._startNextWave(world, pHealth, pTr);
      }
    }
  }

  /**
   * Build the next NOC incident wave composition and heal player slightly.
   */
  _startNextWave(world, pHealth, pTr) {
    if (this.wave > 0) {
      // Reward surviving a ticket with +22 HP recovery
      pHealth.current = Math.min(pHealth.max, pHealth.current + 22);
      spawnComicPopup(
        world,
        pTr.x,
        pTr.y - 140,
        this.i18n.t('callouts.waveClear'),
        '#22c55e',
        26
      );
    }

    this.wave += 1;
    const ddosCount = 2 + this.wave;
    const switchCount = this.wave >= 2 ? Math.floor(this.wave / 2) : 0;

    const queue = [];
    for (let i = 0; i < ddosCount; i++) queue.push('botnet_ddos');
    for (let j = 0; j < switchCount; j++) queue.push('switch_loop');

    // Interleave brutes among swarmers
    this.spawnQueue = queue.sort(() => Math.random() - 0.5);
    this.spawnCooldown = 0.2;
    this.betweenWaveTimer = 1.8;

    world.eventBus.emit('wave:start', { wave: this.wave });
    spawnComicPopup(
      world,
      pTr.x,
      pTr.y - 170,
      this.i18n.t('callouts.waveStart', { wave: this.wave }),
      '#ffd400',
      30
    );
  }

  /**
   * Pick a spawn point comfortably away from the player's immediate position.
   * @param {number} playerX - Current hero X coordinate.
   * @returns {{ x: number, y: number }} Selected spawn point.
   */
  _pickSpawnPoint(playerX) {
    const candidates = this.arena.spawnPoints.filter(
      (pt) => Math.abs(pt.x - playerX) > 220
    );
    const pool = candidates.length > 0 ? candidates : this.arena.spawnPoints;
    return pool[Math.floor(Math.random() * pool.length)];
  }
}
