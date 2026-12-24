/**
 * @file MegachipsPingEventSystem.js
 * @description Random "Cliente Megachips — Ping Oscilando / Perda de Pacotes" event system.
 * Pauses regular waves, clears active mobs off the arena, opens an urgent complaint ticket
 * from Megachips threatening cancellation, and drops oscillating ICMP ping packets from the sky.
 * Players must catch packets before they hit the floor; if packet loss exceeds 25%, Megachips
 * cancels and the player is defeated (`megachips_lost`).
 */

import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';

const COMPLAINT_KEYS = [
  'megachipsEvent.quotes.q0',
  'megachipsEvent.quotes.q1',
  'megachipsEvent.quotes.q2',
  'megachipsEvent.quotes.q3'
];

/**
 * Orchestrates the Megachips falling ping-packet catch challenge.
 */
export class MegachipsPingEventSystem {
  /**
   * @param {object} arenaConfig - Shared arena bounds and floor level.
   * @param {import('./WaveSpawnerSystem.js').WaveSpawnerSystem} waveSystem - Wave coordinator to pause/resume.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized strings provider.
   * @param {import('../../core/EventBus.js').EventBus | null} [eventBus=null] - Shared event bus.
   * @param {object} [options={}] - Optional probability & timing overrides for tests.
   */
  constructor(arenaConfig, waveSystem, i18n, eventBus = null, options = {}) {
    this.arena = arenaConfig;
    this.waveSystem = waveSystem;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.minWave = options.minWave ?? 2;
    this.eventChance = options.eventChance ?? 0.28;
    this.triggerDelay = options.triggerDelay ?? 6.2;
    this.totalPackets = options.totalPackets ?? 20;
    this.maxLossRatio = options.maxLossRatio ?? 0.25;
    this.spawnInterval = options.spawnInterval ?? 0.85;
    this.minFallSpeed = options.minFallSpeed ?? 138;
    this.maxFallSpeed = options.maxFallSpeed ?? 198;
    this.catchRadiusX = options.catchRadiusX ?? 60;
    this.rng = options.rng ?? Math.random;

    /** @type {boolean} Disabled automatically for Coop guests and PvP matches */
    this.enabled = true;

    this.state = 'inactive'; // 'inactive' | 'active'
    this.packets = [];
    this.nextPacketId = 1;
    this.spawnedCount = 0;
    this.caughtCount = 0;
    this.lostCount = 0;
    this.spawnTimer = 0;
    this.anchorX = this.arena.width * 0.5;
    this.quoteIdx = 0;
    this.quoteTimer = 0;
    this.activeQuote = '';

    this.evaluatedWave = 0;
    this.lastTriggeredWave = -99;
    this.waveElapsed = 0;
    this.savedQueue = [];
  }

  /**
   * Maximum allowed lost packets before exceeding 25% loss threshold.
   */
  get maxAllowedLost() {
    return Math.floor(this.totalPackets * this.maxLossRatio);
  }

  /**
   * Reset all transient Megachips event state cleanly.
   * @param {import('../World.js').World | null} [world=null] - Optional ECS World.
   */
  reset(world = null) {
    this.state = 'inactive';
    this.packets = [];
    this.nextPacketId = 1;
    this.spawnedCount = 0;
    this.caughtCount = 0;
    this.lostCount = 0;
    this.spawnTimer = 0;
    this.anchorX = this.arena.width * 0.5;
    this.quoteIdx = 0;
    this.quoteTimer = 0;
    this.activeQuote = '';
    this.evaluatedWave = 0;
    this.lastTriggeredWave = -99;
    this.waveElapsed = 0;
    this.savedQueue = [];

    if (world?.resources) {
      world.resources.megachipsEvent = null;
    }
  }

  /**
   * Immediately trigger the Cliente Megachips packet-loss event.
   * Pauses the wave spawner, clears active mobs, opens the urgent ticket, and begins dropping pings.
   * @param {import('../World.js').World} world - Active ECS World.
   */
  triggerEvent(world) {
    if (this.state !== 'inactive') return;

    const players = world.query('playerControl', 'transform', 'health');
    const pTr = players.length > 0 ? world.getComponent(players[0], 'transform') : null;

    this.waveSystem.pausedByEvent = true;
    this.savedQueue = [...this.waveSystem.spawnQueue];
    this.waveSystem.spawnQueue = [];
    this.lastTriggeredWave = this.waveSystem.wave;
    this.evaluatedWave = this.waveSystem.wave;

    // Clear active regular mobs so the player focuses fully on catching falling pings
    for (const eid of world.query('ai', 'transform')) {
      const tr = world.getComponent(eid, 'transform');
      if (tr) {
        spawnSparks(world, tr.x, tr.y - 50, '#00e5ff', 6);
      }
      world.destroyEntity(eid);
    }

    // Center the drop corridor around the hero's starting position (clamped well inside arena bounds)
    const targetAnchor = pTr ? pTr.x : this.arena.width * 0.5;
    this.anchorX = Math.max(460, Math.min(this.arena.width - 460, targetAnchor));

    this.state = 'active';
    this.packets = [];
    this.spawnedCount = 0;
    this.caughtCount = 0;
    this.lostCount = 0;
    this.spawnTimer = 0.55;
    this.quoteIdx = 0;
    this.quoteTimer = 4.2;
    this.activeQuote = this.i18n.t(COMPLAINT_KEYS[0]);

    this._syncWorldResource(world);

    this.eventBus?.emit('megachipsEvent:started', {
      totalPackets: this.totalPackets,
      maxAllowedLost: this.maxAllowedLost,
      maxLossRatio: this.maxLossRatio
    });
    this.eventBus?.emit('sfx:npcAppear', { npcId: 'megachips' });
    this.eventBus?.emit('camera:shake', { amount: 0.28 });

    if (pTr) {
      spawnShockRing(world, pTr.x, pTr.y - 60, 175, '#f59e0b', 0.48);
      spawnSparks(world, pTr.x, pTr.y - 60, '#00e5ff', 14);
      spawnComicPopup(
        world,
        pTr.x,
        pTr.y - 170,
        this.i18n.t('callouts.megachipsStart'),
        '#f59e0b',
        30
      );
    }
  }

  /**
   * Tick random rollout check or active falling ping packets simulation.
   * @param {import('../World.js').World} world - Active ECS World.
   * @param {number} dt - Fixed timestep in seconds.
   */
  update(world, dt) {
    if (!this.enabled) return;

    const players = world.query('playerControl', 'transform', 'health', 'combat');
    if (players.length === 0) return;

    const playerId = players[0];
    const pTr = world.getComponent(playerId, 'transform');
    const pHealth = world.getComponent(playerId, 'health');
    const pCombat = world.getComponent(playerId, 'combat');
    const pPc = world.getComponent(playerId, 'playerControl');

    if (pHealth.dead) return;

    if (this.state === 'inactive') {
      const lpActive = Boolean(world.resources?.lpEvent?.active);
      if (
        !lpActive &&
        this.waveSystem.stagePhase === 'enemies' &&
        !this.waveSystem.awaitingMentor &&
        !this.waveSystem.pausedByEvent &&
        this.waveSystem.wave >= this.minWave &&
        this.waveSystem.wave !== this.evaluatedWave &&
        this.waveSystem.wave - this.lastTriggeredWave >= 2
      ) {
        this.waveElapsed += dt;
        if (this.waveElapsed >= this.triggerDelay) {
          this.evaluatedWave = this.waveSystem.wave;
          this.waveElapsed = 0;
          if (this.rng() < this.eventChance) {
            this.triggerEvent(world);
          }
        }
      } else {
        this.waveElapsed = 0;
      }
      return;
    }

    // Rotate angry customer complaints threatening contract cancellation
    this.quoteTimer -= dt;
    if (this.quoteTimer <= 0) {
      this.quoteIdx = (this.quoteIdx + 1) % COMPLAINT_KEYS.length;
      this.activeQuote = this.i18n.t(COMPLAINT_KEYS[this.quoteIdx]);
      this.quoteTimer = 4.0;
    }

    // Drip-spawn oscillating ping packets from the sky until totalPackets reached
    if (this.spawnedCount < this.totalPackets) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnPacket(pTr);
        this.spawnTimer = this.spawnInterval * (0.82 + this.rng() * 0.36);
      }
    }

    // Advance falling packets & check catch vs ground drop (packet loss)
    const floorHitY = this.arena.floorY - 12;
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const pkt = this.packets[i];
      pkt.age += dt;
      // Oscillating horizontal drift + sudden ping jitter spikes!
      const jitter = Math.sin(pkt.age * pkt.wobbleFreq + pkt.phase);
      pkt.x = Math.max(
        110,
        Math.min(this.arena.width - 110, pkt.baseX + jitter * pkt.wobbleAmp)
      );
      const speedSpike = 1 + Math.max(0, Math.sin(pkt.age * 4.5 + pkt.phase)) * 0.38;
      pkt.y += pkt.fallSpeed * speedSpike * dt;
      // Simulate wildly fluctuating latency readout (ms)
      pkt.pingMs = Math.round(24 + Math.abs(Math.sin(pkt.age * 5.2 + pkt.phase)) * 240);

      // 1. Check player catch (generous vertical & horizontal pickup around hero body)
      const dx = Math.abs(pkt.x - pTr.x);
      if (dx <= this.catchRadiusX && pkt.y >= pTr.y - 128 && pkt.y <= pTr.y + 18) {
        this.packets.splice(i, 1);
        this.caughtCount += 1;
        pPc.score += 15;
        spawnSparks(world, pkt.x, pkt.y, '#22c55e', 8);
        spawnComicPopup(world, pkt.x, pkt.y - 24, this.i18n.t('callouts.megachipsCatch'), '#22c55e', 18);
        this.eventBus?.emit('sfx:critHit');
        continue;
      }

      // 2. Check packet hitting floor -> LOST PACKET!
      if (pkt.y >= floorHitY) {
        this.packets.splice(i, 1);
        this.lostCount += 1;
        spawnShockRing(world, pkt.x, this.arena.floorY - 6, 70, '#ef4444', 0.34);
        spawnSparks(world, pkt.x, this.arena.floorY - 8, '#ef4444', 10);
        spawnComicPopup(
          world,
          pkt.x,
          this.arena.floorY - 58,
          this.i18n.t('callouts.megachipsDrop'),
          '#ef4444',
          22
        );
        this.eventBus?.emit('camera:shake', { amount: 0.22 });
        this.eventBus?.emit('sfx:bombExplode');
      }
    }

    // Check immediate defeat condition: packet loss > 25%
    const lossRatio = this.lostCount / Math.max(1, this.totalPackets);
    if (lossRatio > this.maxLossRatio) {
      this._handleDefeat(world, pTr, pHealth, pCombat, pPc);
      return;
    }

    // Check victory condition: all packets resolved & loss <= 25%
    if (this.spawnedCount >= this.totalPackets && this.packets.length === 0) {
      this._handleVictory(world, pTr, pHealth, pCombat, pPc);
      return;
    }

    this._syncWorldResource(world);
  }

  _spawnPacket(pTr) {
    // Keep spawn corridor reachable around the hero/anchor so players can dash/jump fairly
    const spread = 390;
    const baseRef = this.anchorX * 0.65 + (pTr ? pTr.x : this.anchorX) * 0.35;
    const rawX = baseRef + (this.rng() * 2 - 1) * spread;
    const baseX = Math.max(140, Math.min(this.arena.width - 140, rawX));
    const fallSpeed =
      this.minFallSpeed + this.rng() * (this.maxFallSpeed - this.minFallSpeed);

    const pkt = {
      id: this.nextPacketId++,
      baseX,
      x: baseX,
      y: 42,
      fallSpeed,
      wobbleAmp: 22 + this.rng() * 44,
      wobbleFreq: 2.2 + this.rng() * 2.6,
      phase: this.rng() * Math.PI * 2,
      age: 0,
      pingMs: 28
    };
    this.packets.push(pkt);
    this.spawnedCount += 1;
  }

  _handleVictory(world, pTr, pHealth, pCombat, pPc) {
    pPc.score += 550;
    pHealth.current = Math.min(pHealth.max, pHealth.current + 30);
    pCombat.fury = Math.min(pCombat.maxFury, pCombat.fury + 45);

    spawnShockRing(world, pTr.x, pTr.y - 60, 200, '#22c55e', 0.5);
    spawnSparks(world, pTr.x, pTr.y - 60, '#00e5ff', 22);
    spawnSparks(world, pTr.x, pTr.y - 60, '#ffd400', 18);
    spawnComicPopup(
      world,
      pTr.x,
      pTr.y - 165,
      this.i18n.t('callouts.megachipsWon'),
      '#22c55e',
      28
    );
    this.eventBus?.emit('sfx:upgradePick');
    this.eventBus?.emit('megachipsEvent:won', {
      caught: this.caughtCount,
      lost: this.lostCount,
      bonusScore: 550
    });

    this.waveSystem.spawnQueue = [...this.savedQueue];
    this.savedQueue = [];
    this.waveSystem.pausedByEvent = false;
    this.state = 'inactive';
    this.packets = [];
    world.resources.megachipsEvent = null;
  }

  _handleDefeat(world, pTr, pHealth, pCombat, pPc) {
    spawnShockRing(world, pTr.x, pTr.y - 50, 210, '#ef4444', 0.5);
    spawnSparks(world, pTr.x, pTr.y - 50, '#ef4444', 24);
    spawnComicPopup(
      world,
      pTr.x,
      pTr.y - 160,
      this.i18n.t('callouts.megachipsLost'),
      '#ef4444',
      28
    );

    this.waveSystem.pausedByEvent = false;
    this.savedQueue = [];
    this.state = 'inactive';
    this.packets = [];
    world.resources.megachipsEvent = null;

    pHealth.current = 0;
    pHealth.dead = true;

    this.eventBus?.emit('megachipsEvent:lost', {
      caught: this.caughtCount,
      lost: this.lostCount,
      total: this.totalPackets
    });
    this.eventBus?.emit('game:over', {
      score: pPc.score,
      bestCombo: pCombat.bestCombo,
      enemiesDefeated: pPc.enemiesDefeated ?? 0,
      reason: 'megachips_lost'
    });
  }

  _syncWorldResource(world) {
    if (!world.resources) return;
    world.resources.megachipsEvent = {
      active: this.state === 'active',
      totalPackets: this.totalPackets,
      spawnedCount: this.spawnedCount,
      caughtCount: this.caughtCount,
      lostCount: this.lostCount,
      maxAllowedLost: this.maxAllowedLost,
      maxLossRatio: this.maxLossRatio,
      lossPct: Math.round((this.lostCount / Math.max(1, this.totalPackets)) * 100),
      activeQuote: this.activeQuote,
      packets: this.packets
    };
  }
}
