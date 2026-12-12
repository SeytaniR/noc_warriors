/**
 * @file WaveSpawnerSystem.js
 * @description Manages procedural NOC incident stages (fases procedurais).
 * Drafts escalating enemy compositions from eligible `ENEMIES` archetypes,
 * triggers end-of-stage bosses from the `BOSSES` pool when populated,
 * summons Mestre Fernando between cleared stages for roguelite progression,
 * and emits stage/wave lifecycle events.
 */

import {
  BOSSES,
  ENEMIES,
  getEligibleBossPool,
  getEligibleEnemyPool
} from '../../data/enemies.js';
import { generateStagePlan } from '../../data/stages.js';
import { spawnBoss, spawnEnemy } from '../../factories/EnemyFactory.js';
import { spawnMerchantGiuliano, spawnMentorFernando } from '../../factories/NpcFactory.js';
import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';

/**
 * Orchestrates incident wave progression, mentor interludes, and enemy spawning.
 */
export class WaveSpawnerSystem {
  /**
   * @param {object} arenaConfig - Arena layout with spawn points.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized wave banners.
   * @param {import('../../core/EventBus.js').EventBus | null} [eventBus=null] - Shared event bus.
   * @param {object} [options={}] - Optional custom pools / deterministic RNG injection.
   * @param {Record<string, object>} [options.enemyRegistry=ENEMIES] - Enemy pool registry.
   * @param {Record<string, object>} [options.bossRegistry=BOSSES] - End-of-stage boss pool registry.
   * @param {() => number} [options.rng=Math.random] - Random source in [0, 1).
   */
  constructor(arenaConfig, i18n, eventBus = null, options = {}) {
    this.arena = arenaConfig;
    this.i18n = i18n;
    this.eventBus = eventBus;
    this.enemyRegistry = options.enemyRegistry ?? ENEMIES;
    this.bossRegistry = options.bossRegistry ?? BOSSES;
    this.rng = options.rng ?? Math.random;
    /** @type {number} Probability [0..1] for Giuliano Merchant to replace Fernando on wave >= minWave */
    this.giulianoChance = options.giulianoChance ?? 0.38;
    /** @type {number} Earliest cleared wave where Giuliano may randomly appear */
    this.giulianoMinWave = options.giulianoMinWave ?? 2;
    /** @type {boolean} Allows disabling local wave spawning in PvP and Coop-guest sessions */
    this.enabled = true;
    /** @type {boolean} Temporarily pauses wave spawning during special arena events (LP BGP heist) */
    this.pausedByEvent = false;

    this.wave = 0;
    this.spawnQueue = [];
    this.spawnCooldown = 0;
    this.betweenWaveTimer = 0.6;
    /** @type {object | null} Current procedural stage blueprint */
    this.currentStagePlan = null;
    /** @type {'idle' | 'enemies' | 'boss' | 'mentor'} Active phase within the stage */
    this.stagePhase = 'idle';
    /** @type {string | null} Boss ID queued to spawn when stage regular enemies clear */
    this.pendingBossId = null;
    /** @type {number} Last stage number for which an end-of-stage boss spawned */
    this.bossSpawnedForWave = 0;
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
   * Reset procedural stage, boss, and mentor progression state when restarting a run.
   */
  reset() {
    this.wave = 0;
    this.spawnQueue = [];
    this.spawnCooldown = 0;
    this.betweenWaveTimer = 0.5;
    this.currentStagePlan = null;
    this.stagePhase = 'idle';
    this.pendingBossId = null;
    this.bossSpawnedForWave = 0;
    this.awaitingMentor = false;
    this.mentorSpawnedForWave = 0;
    this.pausedByEvent = false;
  }

  /**
   * Check wave completion, summon Mestre Fernando between waves, and drip-spawn enemies.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    if (!this.enabled || this.pausedByEvent) return;
    const players = world.query('playerControl', 'health', 'transform');
    if (players.length === 0) return;

    const pHealth = world.getComponent(players[0], 'health');
    const pTr = world.getComponent(players[0], 'transform');
    if (pHealth.dead) return;

    const aliveEnemies = world.query('ai', 'health').filter((eid) => {
      return !world.getComponent(eid, 'health').dead;
    });

    if (this.spawnQueue.length > 0) {
      const diff = this.currentStagePlan?.difficulty;
      const maxConcurrent = diff?.maxConcurrent ?? 7;
      this.spawnCooldown -= dt;
      if (this.spawnCooldown <= 0 && aliveEnemies.length < maxConcurrent) {
        const nextType = this.spawnQueue.shift();
        const pt = this._pickSpawnPoint(pTr.x);
        spawnEnemy(world, nextType, pt.x, pt.y, diff ?? this.wave, this.enemyRegistry);
        this.spawnCooldown = diff?.spawnInterval ?? Math.max(0.55, 1.35 - this.wave * 0.08);
      }
      return;
    }

    if (aliveEnemies.length === 0) {
      // Spawn queued end-of-stage Boss (when BOSSES pool is populated) before Mestre Fernando
      if (this.wave > 0 && this.pendingBossId && this.bossSpawnedForWave < this.wave) {
        this._spawnStageBoss(world, pTr);
        return;
      }

      // Summon Mestre Fernando at the end of every cleared stage until dismissed
      if (this.wave > 0) {
        if (this.awaitingMentor) {
          return;
        }
        if (this.mentorSpawnedForWave < this.wave) {
          this.stagePhase = 'mentor';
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
    const isGiuliano =
      this.wave >= this.giulianoMinWave && this.rng() < this.giulianoChance;

    if (isGiuliano) {
      spawnMerchantGiuliano(world, spawnX, spawnY, this.wave);
      world.eventBus.emit('sfx:npcAppear', { npcId: 'giuliano' });
      spawnShockRing(world, spawnX, spawnY - 60, 155, '#22c55e', 0.48);
      spawnSparks(world, spawnX, spawnY - 65, '#a855f7', 16);
      spawnComicPopup(
        world,
        spawnX,
        spawnY - 175,
        this.i18n.t('callouts.giulianoAppear'),
        '#22c55e',
        28
      );
      return;
    }

    spawnMentorFernando(world, spawnX, spawnY, this.wave);
    world.eventBus.emit('sfx:npcAppear', { npcId: 'fernando' });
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
   * Spawn the drafted end-of-stage Boss from `BOSSES` once regular stage enemies are defeated.
   */
  _spawnStageBoss(world, pTr) {
    const bossId = this.pendingBossId;
    this.pendingBossId = null;
    this.bossSpawnedForWave = this.wave;
    this.stagePhase = 'boss';

    if (!bossId) return;

    const halfWidth = this.arena.width * 0.5;
    const rawX = pTr.x <= halfWidth ? this.arena.width - 260 : 260;
    const spawnX = Math.max(180, Math.min(this.arena.width - 180, rawX));
    const spawnY = this.arena.floorY;

    const bossEntityId = spawnBoss(
      world,
      bossId,
      spawnX,
      spawnY,
      this.currentStagePlan?.difficulty ?? this.wave,
      this.bossRegistry
    );
    if (bossEntityId === null) return;

    world.eventBus.emit('stage:bossSpawn', {
      wave: this.wave,
      stage: this.wave,
      bossId,
      entityId: bossEntityId
    });
    world.eventBus.emit('sfx:npcAppear');
    spawnShockRing(world, spawnX, spawnY - 70, 180, '#ff3b30', 0.5);
    spawnSparks(world, spawnX, spawnY - 70, '#ffd400', 18);
    spawnComicPopup(
      world,
      spawnX,
      spawnY - 185,
      this.i18n.t('callouts.bossIncoming'),
      '#ff3b30',
      30
    );
  }

  /**
   * Procedurally generate and start the next NOC incident stage.
   */
  _startNextWave(world, pHealth, pTr) {
    this.wave += 1;
    const plan = generateStagePlan(this.wave, {
      enemyPool: getEligibleEnemyPool(this.wave, this.enemyRegistry),
      bossPool: getEligibleBossPool(this.wave, this.bossRegistry),
      rng: this.rng
    });

    this.currentStagePlan = plan;
    this.spawnQueue = [...plan.enemyQueue];
    this.pendingBossId = plan.bossId;
    this.stagePhase = 'enemies';
    this.spawnCooldown = 0.2;
    this.betweenWaveTimer = 1.8;

    world.eventBus.emit('wave:start', {
      wave: this.wave,
      stage: this.wave,
      difficulty: plan.difficulty,
      hasBoss: plan.hasBoss,
      bossId: plan.bossId
    });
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
