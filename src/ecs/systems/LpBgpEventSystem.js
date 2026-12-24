/**
 * @file LpBgpEventSystem.js
 * @description Random "LP Internet Blue Goblin BGP Heist" event system.
 * Periodically pauses regular waves, clears current mobs off the arena, drops the
 * RL NET BGP Core in the center, and sends the LP Blue Goblin to steal and flee
 * across the map. Players have 30 seconds to defeat the goblin or suffer `bgp_lost`.
 */

import { spawnEventEnemy } from '../../factories/EnemyFactory.js';
import { spawnComicPopup, spawnShockRing, spawnSparks } from '../../factories/VfxFactory.js';

/**
 * Orchestrates the random LP Blue Goblin BGP heist and 30-second chase countdown.
 */
export class LpBgpEventSystem {
  /**
   * @param {object} arenaConfig - Arena bounds and floor level.
   * @param {import('./WaveSpawnerSystem.js').WaveSpawnerSystem} waveSystem - Wave coordinator to pause/resume.
   * @param {import('../../i18n/I18nManager.js').I18nManager} i18n - Localized callout strings.
   * @param {import('../../core/EventBus.js').EventBus | null} [eventBus=null] - Shared event bus.
   * @param {object} [options={}] - Timing and random probability configuration.
   */
  constructor(arenaConfig, waveSystem, i18n, eventBus = null, options = {}) {
    this.arena = arenaConfig;
    this.waveSystem = waveSystem;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.minWave = options.minWave ?? 2;
    this.eventChance = options.eventChance ?? 0.30;
    this.triggerDelay = options.triggerDelay ?? 5.5;
    this.chaseDuration = options.chaseDuration ?? 30;
    this.rng = options.rng ?? Math.random;
    /** @type {boolean} Disabled automatically for Coop guests and PvP matches */
    this.enabled = true;

    this.state = 'inactive'; // 'inactive' | 'approaching' | 'chasing'
    this.goblinId = null;
    this.bgpX = this.arena.width * 0.5;
    this.bgpY = this.arena.floorY;
    this.bgpStolen = false;
    this.timeLeft = this.chaseDuration;
    this.jumpCooldown = 0;
    this.fleeDir = 1;
    this.evaluatedWave = 0;
    this.lastTriggeredWave = -99;
    this.waveElapsed = 0;
    this.savedQueue = [];
  }

  /**
   * Reset all transient event state and unpause wave spawning cleanly.
   * @param {import('../World.js').World | null} [world=null] - Optional ECS World to clear UI state from.
   */
  reset(world = null) {
    this.state = 'inactive';
    this.goblinId = null;
    this.bgpX = this.arena.width * 0.5;
    this.bgpY = this.arena.floorY;
    this.bgpStolen = false;
    this.timeLeft = this.chaseDuration;
    this.jumpCooldown = 0;
    this.fleeDir = 1;
    this.evaluatedWave = 0;
    this.lastTriggeredWave = -99;
    this.waveElapsed = 0;
    this.savedQueue = [];
    if (this.waveSystem) {
      this.waveSystem.pausedByEvent = false;
    }
    if (world?.resources) {
      world.resources.lpEvent = null;
    }
  }

  /**
   * Trigger the LP Blue Goblin BGP heist event immediately:
   * pauses wave spawner, clears regular enemies, drops center RL NET BGP, spawns Goblin.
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

    // Clear active regular enemies off the arena so focus shifts entirely to the BGP heist
    for (const eid of world.query('ai', 'transform')) {
      const tr = world.getComponent(eid, 'transform');
      if (tr) {
        spawnSparks(world, tr.x, tr.y - 50, '#0066cc', 6);
      }
      world.destroyEntity(eid);
    }

    this.bgpX = this.arena.width * 0.5;
    this.bgpY = this.arena.floorY;
    this.bgpStolen = false;
    this.timeLeft = this.chaseDuration;
    this.jumpCooldown = 1.4;
    this.state = 'approaching';

    // Spawn Goblin ~520px from center BGP on the side opposite the hero so it enters on-screen cleanly even on wide maps
    const spawnOffset = 520;
    const spawnX =
      pTr && pTr.x < this.arena.width * 0.5
        ? Math.min(this.arena.width - 150, this.bgpX + spawnOffset)
        : Math.max(150, this.bgpX - spawnOffset);
    const goblinId = spawnEventEnemy(
      world,
      'lp_goblin',
      spawnX,
      this.arena.floorY,
      Math.max(1, this.waveSystem.wave || 1)
    );
    this.goblinId = goblinId;
    this.fleeDir = spawnX < this.bgpX ? 1 : -1;

    this._syncWorldResource(world);

    this.eventBus?.emit('lpEvent:started', {
      goblinId,
      bgpX: this.bgpX,
      bgpY: this.bgpY,
      timeLeft: this.timeLeft
    });
    this.eventBus?.emit('sfx:npcAppear', { npcId: 'lp_goblin' });
    this.eventBus?.emit('camera:shake', { amount: 0.3 });

    spawnShockRing(world, this.bgpX, this.bgpY - 46, 175, '#00e5ff', 0.5);
    spawnSparks(world, this.bgpX, this.bgpY - 50, '#ffd400', 16);
    spawnSparks(world, spawnX, this.arena.floorY - 60, '#0066cc', 14);
    spawnComicPopup(
      world,
      this.bgpX,
      this.bgpY - 175,
      this.i18n.t('callouts.lpEventStart'),
      '#38bdf8',
      30
    );
  }

  /**
   * Tick event rollout check or active LP Blue Goblin theft/evasion countdown.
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
      const otherEventActive = Boolean(world.resources?.megachipsEvent?.active);
      if (
        !otherEventActive &&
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

    // Active event: check if player defeated the LP Goblin in time
    const gHealth = this.goblinId ? world.getComponent(this.goblinId, 'health') : null;
    if (!this.goblinId || !gHealth || gHealth.dead) {
      this._handleVictory(world, pTr, pHealth, pCombat, pPc);
      return;
    }

    const gTr = world.getComponent(this.goblinId, 'transform');
    const gPh = world.getComponent(this.goblinId, 'physics');
    const gCombat = world.getComponent(this.goblinId, 'combat');
    const gAi = world.getComponent(this.goblinId, 'ai');
    if (!gTr || !gPh || !gCombat || !gAi) return;

    const stunnedOrHooked = gCombat.stunTimer > 0 || gCombat.grapplePullTimer > 0;
    const speedFactor = gCombat.slowTimer > 0 ? 0.55 : 1;

    if (this.state === 'approaching') {
      if (!stunnedOrHooked && gAi.state !== 'hurt') {
        const dx = this.bgpX - gTr.x;
        const dir = dx >= 0 ? 1 : -1;
        gTr.facing = dir;
        gPh.vx = dir * gAi.moveSpeed * 1.05 * speedFactor;

        if (Math.abs(dx) <= 52) {
          this.state = 'chasing';
          this.bgpStolen = true;
          this.timeLeft = this.chaseDuration;
          this.fleeDir = pTr.x >= gTr.x ? -1 : 1;
          gAi.state = 'flee';

          this.eventBus?.emit('lpEvent:stolen', {
            goblinId: this.goblinId,
            timeLeft: this.timeLeft
          });
          this.eventBus?.emit('camera:shake', { amount: 0.35 });
          this.eventBus?.emit('sfx:batarang');
          spawnShockRing(world, this.bgpX, this.bgpY - 50, 165, '#ffd400', 0.42);
          spawnSparks(world, this.bgpX, this.bgpY - 50, '#0066cc', 18);
          spawnComicPopup(
            world,
            gTr.x,
            gTr.y - 160,
            this.i18n.t('callouts.lpBgpStolen'),
            '#ffd400',
            28
          );
        }
      } else if (gAi.state === 'hurt') {
        gAi.stateTimer -= dt;
        if (gAi.stateTimer <= 0) gAi.state = 'approach_bgp';
      }

      this._syncWorldResource(world, gHealth);
      return;
    }

    // Chasing state: 30-second countdown ticking down while goblin parks & flees across the map
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this._handleDefeat(world, gTr, pHealth, pCombat, pPc);
      return;
    }

    if (gAi.state === 'hurt') {
      gAi.stateTimer -= dt;
      if (gAi.stateTimer <= 0) gAi.state = 'flee';
      this._syncWorldResource(world, gHealth);
      return;
    }

    if (!stunnedOrHooked) {
      // Choose flee direction away from hero, but vault off arena edges to prevent corner trapping
      if (gTr.x < 175) {
        this.fleeDir = 1;
        if (gPh.grounded) {
          gPh.vy = -610;
          gPh.dropThroughTimer = 0;
        }
      } else if (gTr.x > this.arena.width - 175) {
        this.fleeDir = -1;
        if (gPh.grounded) {
          gPh.vy = -610;
          gPh.dropThroughTimer = 0;
        }
      } else if (Math.abs(pTr.x - gTr.x) < 380) {
        this.fleeDir = pTr.x >= gTr.x ? -1 : 1;
      }

      this.jumpCooldown -= dt;
      if (this.jumpCooldown <= 0 && gPh.grounded) {
        if (gTr.y >= this.arena.floorY - 12 || pTr.y >= gTr.y - 30) {
          // Hop onto server rack platforms or leap evasively away
          gPh.vy = -565;
          gPh.dropThroughTimer = 0;
        } else {
          // Drop through elevated rack when player is chasing underneath
          gPh.dropThroughTimer = 0.25;
        }
        this.jumpCooldown = 1.6 + this.rng() * 1.1;
      }

      gTr.facing = this.fleeDir;
      gPh.vx = this.fleeDir * gAi.moveSpeed * speedFactor;
    }

    this._syncWorldResource(world, gHealth);
  }

  _handleVictory(world, pTr, pHealth, pCombat, pPc) {
    pPc.score += 500;
    pHealth.current = Math.min(pHealth.max, pHealth.current + 30);
    pCombat.fury = Math.min(pCombat.maxFury, pCombat.fury + 40);

    spawnShockRing(world, pTr.x, pTr.y - 60, 190, '#22c55e', 0.48);
    spawnSparks(world, pTr.x, pTr.y - 60, '#ffd400', 22);
    spawnSparks(world, pTr.x, pTr.y - 60, '#00e5ff', 14);
    spawnComicPopup(
      world,
      pTr.x,
      pTr.y - 165,
      this.i18n.t('callouts.lpBgpRecovered'),
      '#22c55e',
      30
    );
    this.eventBus?.emit('sfx:upgradePick');
    this.eventBus?.emit('lpEvent:won', {
      bonusScore: 500,
      timeRemaining: this.timeLeft
    });

    this.waveSystem.spawnQueue = [...this.savedQueue];
    this.savedQueue = [];
    this.waveSystem.pausedByEvent = false;
    this.state = 'inactive';
    this.goblinId = null;
    this.bgpStolen = false;
    world.resources.lpEvent = null;
  }

  _handleDefeat(world, gTr, pHealth, pCombat, pPc) {
    spawnShockRing(world, gTr.x, gTr.y - 50, 180, '#ff3b30', 0.45);
    spawnSparks(world, gTr.x, gTr.y - 50, '#0066cc', 20);
    spawnComicPopup(
      world,
      gTr.x,
      gTr.y - 155,
      this.i18n.t('callouts.lpBgpLost'),
      '#ff3b30',
      30
    );

    if (this.goblinId) {
      world.destroyEntity(this.goblinId);
    }

    this.waveSystem.pausedByEvent = false;
    this.savedQueue = [];
    this.state = 'inactive';
    this.goblinId = null;
    world.resources.lpEvent = null;

    pHealth.current = 0;
    pHealth.dead = true;

    this.eventBus?.emit('lpEvent:lost', { bgpLost: true });
    this.eventBus?.emit('game:over', {
      score: pPc.score,
      bestCombo: pCombat.bestCombo,
      enemiesDefeated: pPc.enemiesDefeated ?? 0,
      reason: 'bgp_lost'
    });
  }

  _syncWorldResource(world, gHealth = null) {
    if (!world.resources) return;
    world.resources.lpEvent = {
      active: this.state !== 'inactive',
      state: this.state,
      bgpX: this.bgpX,
      bgpY: this.bgpY,
      bgpStolen: this.bgpStolen,
      timeLeft: this.timeLeft,
      maxTime: this.chaseDuration,
      goblinId: this.goblinId,
      goblinHp: gHealth ? gHealth.current : 220,
      goblinMaxHp: gHealth ? gHealth.max : 220
    };
  }
}
