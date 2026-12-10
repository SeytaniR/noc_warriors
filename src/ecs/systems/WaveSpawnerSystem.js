/**
 * @file WaveSpawnerSystem.js
 * @description Manages escalating NOC incident waves (chamados críticos).
 * Spawns Field Technicians (`field_tech`) equipped with EPIs & orange ladders on
 * floor and rack spawn points, summons Mestre Fernando between cleared waves,
 * and emits wave lifecycle events.
 */

import { spawnEnemy } from '../../factories/EnemyFactory.js';
import { spawnMentorFernando } from '../../factories/NpcFactory.js';
import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';

/**
 * Orchestrates incident wave progression, mentor interludes, and enemy spawning.
 */
export class WaveSpawnerSystem {
  /**
   * @param {object} arenaConfig - Arena layout with spawn points.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized wave banners.
   * @param {import('../../core/EventBus.js').EventBus | null} [eventBus=null] - Shared event bus.
   */
  constructor(arenaConfig, i18n, eventBus = null) {
    this.arena = arenaConfig;
    this.i18n = i18n;
    this.eventBus = eventBus;
    this.wave = 0;
    this.spawnQueue = [];
    this.spawnCooldown = 0;
    this.betweenWaveTimer = 0.6;
    /** @type {boolean} True while Mestre Fernando is awaiting player interaction */
    this.awaitingMentor = false;
    /** @type {number} Last wave for which Mestre Fernando already spawned */
    this.mentorSpawnedForWave = 0;

    this._unsubDismissed = this.eventBus
      ? this.eventBus.on('mentor:dismissed', () => {
          this.awaitingMentor = false;
          this.betweenWaveTimer = 0.7;
        })
      : null;
  }

  /**
   * Reset wave and mentor progression state when restarting a run.
   */
  reset() {
    this.wave = 0;
    this.spawnQueue = [];
    this.spawnCooldown = 0;
    this.betweenWaveTimer = 0.5;
    this.awaitingMentor = false;
    this.mentorSpawnedForWave = 0;
  }

  /**
   * Check wave completion, summon Mestre Fernando between waves, and drip-spawn enemies.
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
      // Summon Mestre Fernando at the end of every cleared wave until dismissed
      if (this.wave > 0) {
        if (this.awaitingMentor) {
          return;
        }
        if (this.mentorSpawnedForWave < this.wave) {
          this._summonMentorFernando(world, pHealth, pTr);
          return;
        }
      }

      this.betweenWaveTimer -= dt;
      if (this.betweenWaveTimer <= 0) {
        this._startNextWave(world, pHealth, pTr);
      }
    }
  }

  /**
   * Summon Mestre Fernando onto the arena floor after a wave is cleared.
   */
  _summonMentorFernando(world, pHealth, pTr) {
    this.awaitingMentor = true;
    this.mentorSpawnedForWave = this.wave;

    // HP recovery now comes from Intern Pets (João's energy drink) and Mentor upgrades,
    // so clearing a wave no longer triggers automatic self-healing.
    spawnComicPopup(
      world,
      pTr.x,
      pTr.y - 140,
      this.i18n.t('callouts.waveClear'),
      '#22c55e',
      26
    );

    let spawnX = this.arena.mentorSpawn?.x ?? 840;
    if (Math.abs(pTr.x - spawnX) < 130) {
      const offset = pTr.x <= this.arena.width * 0.5 ? 210 : -210;
      spawnX = Math.max(180, Math.min(this.arena.width - 180, pTr.x + offset));
    }
    const spawnY = this.arena.floorY;

    spawnMentorFernando(world, spawnX, spawnY, this.wave);
    world.eventBus.emit('sfx:npcAppear');
    spawnShockRing(world, spawnX, spawnY - 60, 150, '#ffd400', 0.45);
    spawnSparks(world, spawnX, spawnY - 65, '#ffd400', 14);
    spawnComicPopup(
      world,
      spawnX,
      spawnY - 175,
      this.i18n.t('callouts.fernandoAppear'),
      '#ffd400',
      28
    );
  }

  /**
   * Build the next NOC incident wave composition.
   */
  _startNextWave(world, pHealth, pTr) {
    this.wave += 1;
    const techCount = 1 + Math.ceil(this.wave * 0.75);
    const salesCount = Math.max(1, Math.floor((this.wave + 1) * 0.65));

    const queue = [];
    for (let i = 0; i < techCount; i++) queue.push('field_tech');
    for (let i = 0; i < salesCount; i++) queue.push('sales_rep');

    // Shuffle wave mix cleanly
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }

    this.spawnQueue = queue;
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

  /**
   * Release EventBus subscription.
   */
  destroy() {
    this._unsubDismissed?.();
    this._unsubDismissed = null;
  }
}
