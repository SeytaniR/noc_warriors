/**
 * @file NocArenaScene.js
 * @description Scene orchestrator assembling the ECS World, platforms, systems,
 * and selected hero entity for the RL NET NOC Server Room arena.
 */

import {
  MAPS_BY_ID,
  NOC_ARENA,
  pickMapForRoomCode,
  pickRandomMap
} from '../data/arenaLayout.js';
import { HEROES } from '../data/heroes.js';
import { PETS, DEFAULT_PET_ID } from '../data/pets.js';
import { applyCabeloOutcome } from '../data/cabelo.js';
import { World } from '../ecs/World.js';
import { createPlatform } from '../ecs/components/PlatformComponent.js';
import { spawnComicPopup, spawnShockRing, spawnSparks } from '../factories/VfxFactory.js';
import { spawnHero } from '../factories/HeroFactory.js';
import { spawnPet } from '../factories/PetFactory.js';
import { PlayerInputSystem } from '../ecs/systems/PlayerInputSystem.js';
import { AiSystem } from '../ecs/systems/AiSystem.js';
import { WaveSpawnerSystem } from '../ecs/systems/WaveSpawnerSystem.js';
import { LpBgpEventSystem } from '../ecs/systems/LpBgpEventSystem.js';
import { MegachipsPingEventSystem } from '../ecs/systems/MegachipsPingEventSystem.js';
import { NpcSystem } from '../ecs/systems/NpcSystem.js';
import { PetSystem } from '../ecs/systems/PetSystem.js';
import { AgentDroneSystem } from '../ecs/systems/AgentDroneSystem.js';
import { ProjectileSystem } from '../ecs/systems/ProjectileSystem.js';
import { PhysicsSystem } from '../ecs/systems/PhysicsSystem.js';
import { CollisionSystem } from '../ecs/systems/CollisionSystem.js';
import { CombatSystem } from '../ecs/systems/CombatSystem.js';
import { AnimationSystem } from '../ecs/systems/AnimationSystem.js';
import { ParticleSystem } from '../ecs/systems/ParticleSystem.js';
import { CameraSystem } from '../ecs/systems/CameraSystem.js';
import { RenderSystem } from '../ecs/systems/RenderSystem.js';

/**
 * Coordinates the NOC Warriors arena lifecycle and ECS systems.
 */
export class NocArenaScene {
  /**
   * @param {object} deps - Scene service dependencies.
   */
  constructor({ eventBus, input, assets, viewport, i18n, gameLoop }) {
    this.eventBus = eventBus;
    this.input = input;
    this.assets = assets;
    this.viewport = viewport;
    this.i18n = i18n;
    this.gameLoop = gameLoop;

    this.selectedHeroId = 'cledenir';
    this.selectedPetId = DEFAULT_PET_ID;
    /** @type {object} Shared mutable arena reference updated atomically on map draft */
    this.activeArena = { ...NOC_ARENA };
    this.lastMapId = NOC_ARENA.id;
    this.cabeloUsed = false;
    this.world = new World(eventBus, { arena: this.activeArena });
    this.heroId = null;
    this.petEntityId = null;

    this.matchConfig = {
      mode: 'solo',
      localUserId: null,
      localNick: '',
      localSlot: 0,
      roomCode: null,
      round: 1,
      players: []
    };
    this.remotePlayers = new Map();
    this.remoteEnemies = new Map();
    this.remoteWave = 1;
    this.remoteStagePhase = 'enemies';
    this._netSyncTimer = 0;
    this._pvpKoSent = false;
    this._lastMeleeHitStamp = '';
    this._consumedProjIds = new Set();

    this.waveSystem = new WaveSpawnerSystem(this.activeArena, i18n, eventBus);
    this.lpEventSystem = new LpBgpEventSystem(this.activeArena, this.waveSystem, i18n, eventBus);
    this.megachipsEventSystem = new MegachipsPingEventSystem(
      this.activeArena,
      this.waveSystem,
      i18n,
      eventBus
    );
    this.npcSystem = new NpcSystem(input, eventBus, i18n);
    this.petSystem = new PetSystem(this.activeArena, i18n, eventBus);
    this.combatSystem = new CombatSystem(eventBus, i18n, gameLoop);
    this.cameraSystem = new CameraSystem(viewport, this.activeArena, eventBus);
    this.renderSystem = new RenderSystem(assets, this.cameraSystem, viewport, this.activeArena, i18n);

    this.world
      .addSystem(new PlayerInputSystem(input, i18n))
      .addSystem(new AiSystem(i18n))
      .addSystem(this.waveSystem)
      .addSystem(this.lpEventSystem)
      .addSystem(this.megachipsEventSystem)
      .addSystem(this.npcSystem)
      .addSystem(this.petSystem)
      .addSystem(new AgentDroneSystem())
      .addSystem(new ProjectileSystem(this.activeArena, i18n))
      .addSystem(new PhysicsSystem(this.activeArena))
      .addSystem(new CollisionSystem())
      .addSystem(this.combatSystem)
      .addSystem(new AnimationSystem())
      .addSystem(new ParticleSystem())
      .addSystem(this.cameraSystem)
      .addSystem(this.renderSystem);

    this._netUnsubs = [
      this.eventBus.on('net:peerState', (msg) => this._onPeerState(msg)),
      this.eventBus.on('net:peerVfx', (msg) => {
        if (this.matchConfig.mode === 'solo') return;
        spawnShockRing(this.world, msg.x, msg.y, msg.radius, msg.color, 0.32);
      }),
      this.eventBus.on('net:coopEnemies', (msg) => this._onCoopEnemies(msg)),
      this.eventBus.on('net:coopHitEnemy', (msg) => this._onCoopHitEnemy(msg)),
      this.eventBus.on('net:pvpTakeHit', (msg) => this._onPvpTakeHit(msg)),
      this.eventBus.on('net:pvpRoundReset', (msg) => this._onPvpRoundReset(msg)),
      this.eventBus.on('net:pvpRoundOver', (msg) => {
        if (msg.room) {
          this.matchConfig.round = msg.nextRound || this.matchConfig.round;
          this.matchConfig.players = msg.room.players || this.matchConfig.players;
        }
      })
    ];
  }

  /**
   * Configure Solo, Coop Host, Coop Guest, or PvP 1v1 session settings.
   * @param {object} config - Match role & lobby roster configuration.
   */
  setMatchConfig(config = {}) {
    this.matchConfig = {
      mode: config.mode || 'solo',
      localUserId: config.localUserId ?? null,
      localNick: config.localNick || '',
      localSlot: config.localSlot ?? 0,
      roomCode: config.roomCode || null,
      round: config.round ?? 1,
      players: Array.isArray(config.players) ? config.players : []
    };
    this.lpEventSystem.enabled =
      this.matchConfig.mode === 'solo' || this.matchConfig.mode === 'coop_host';
    this.megachipsEventSystem.enabled =
      this.matchConfig.mode === 'solo' || this.matchConfig.mode === 'coop_host';
  }

  /**
   * Choose active hero ID before starting or resetting a match.
   * @param {string} heroId - Key from `HEROES` ('cledenir' | 'thiago').
   */
  setHero(heroId) {
    if (HEROES[heroId]) {
      this.selectedHeroId = heroId;
    }
  }

  /**
   * Choose active intern pet ID before starting or resetting a match.
   * @param {string} petId - Key from `PETS` ('gilbert' | 'joao').
   */
  setPet(petId) {
    if (PETS[petId]) {
      this.selectedPetId = petId;
    }
  }

  /**
   * Apply a specific arena definition onto the shared active arena reference.
   * @param {object} mapConfig - Arena entry from `MAP_POOL`.
   */
  applyMap(mapConfig) {
    if (!mapConfig) return;
    Object.assign(this.activeArena, mapConfig);
    this.lastMapId = mapConfig.id;
    if (this.world?.resources) {
      this.world.resources.mapId = mapConfig.id;
    }
  }

  /**
   * Draft a random arena from `MAP_POOL` (or deterministic room map in online mode).
   * @param {() => number} [rng=Math.random] - Random source in `[0, 1)`.
   * @returns {object} Selected arena configuration.
   */
  draftRandomMap(rng = Math.random) {
    const chosen = this.matchConfig.roomCode
      ? pickMapForRoomCode(this.matchConfig.roomCode)
      : pickRandomMap(this.lastMapId, rng);
    this.applyMap(chosen);
    return chosen;
  }

  /**
   * Initialize or reset the arena floor, server-rack platforms, waves, and hero.
   */
  reset() {
    this.world.clearEntities();
    this.world.resources.mapId = this.activeArena.id;
    this.waveSystem.reset();
    this.lpEventSystem.reset(this.world);
    this.megachipsEventSystem.reset(this.world);
    this.npcSystem.reset();
    this.petSystem.reset();

    const mode = this.matchConfig.mode || 'solo';
    this.waveSystem.enabled = mode === 'solo' || mode === 'coop_host';
    this.cabeloUsed = false;
    this.world.resources.cabeloAvailable = mode === 'solo';

    this.remotePlayers.clear();
    this.remoteEnemies.clear();
    this.remoteWave = 1;
    this.remoteStagePhase = 'enemies';
    this._netSyncTimer = 0;
    this._pvpKoSent = false;
    this._lastMeleeHitStamp = '';
    this._consumedProjIds.clear();

    for (const plat of this.activeArena.platforms) {
      const pid = this.world.createEntity();
      this.world.addComponent(pid, 'platform', createPlatform(plat));
    }

    const leftPvpX = Math.round(this.activeArena.width * 0.25);
    const rightPvpX = Math.round(this.activeArena.width * 0.75);
    const spawnX =
      mode === 'pvp'
        ? this.matchConfig.localSlot === 0
          ? leftPvpX
          : rightPvpX
        : mode === 'coop_host' || mode === 'coop_guest'
          ? this.activeArena.playerSpawn.x + (this.matchConfig.localSlot - 0.5) * 90
          : this.activeArena.playerSpawn.x;

    this.heroId = spawnHero(
      this.world,
      this.selectedHeroId,
      spawnX,
      this.activeArena.playerSpawn.y
    );

    if (mode === 'pvp') {
      const tr = this.world.getComponent(this.heroId, 'transform');
      if (tr) tr.facing = this.matchConfig.localSlot === 0 ? 1 : -1;
    }

    this.petEntityId = spawnPet(
      this.world,
      this.selectedPetId,
      this.heroId,
      spawnX - 78,
      this.activeArena.playerSpawn.y
    );

    // Pre-seed remote peer entries so allies/opponents appear immediately
    for (const p of this.matchConfig.players) {
      if (p.userId === this.matchConfig.localUserId) continue;
      const peerX =
        mode === 'pvp'
          ? p.slot === 0
            ? leftPvpX
            : rightPvpX
          : this.activeArena.playerSpawn.x + (p.slot - 0.5) * 90;
      const peerCfg = HEROES[p.heroId] ?? HEROES.cledenir;
      this.remotePlayers.set(p.userId, {
        userId: p.userId,
        nick: p.nick,
        slot: p.slot,
        heroId: p.heroId,
        x: peerX,
        y: this.activeArena.playerSpawn.y,
        targetX: peerX,
        targetY: this.activeArena.playerSpawn.y,
        facing: mode === 'pvp' ? (p.slot === 0 ? 1 : -1) : 1,
        frame: 0,
        hp: peerCfg.maxHp,
        maxHp: peerCfg.maxHp,
        furyActive: false,
        dead: false
      });
    }

    this.world.resources.multiplayer = this._buildMultiplayerView();
    this.cameraSystem.x = spawnX;
    this.cameraSystem.y = this.activeArena.height * 0.55;
    this.emitHudSnapshot();
  }

  /**
   * Advance ECS simulation by fixed step `dt`, sync multiplayer peers, and publish HUD state.
   */
  update(dt) {
    this._interpolateRemoteEntities(dt);
    this.world.update(dt);
    this._tickMultiplayerSync(dt);
    this.world.resources.multiplayer = this._buildMultiplayerView();
    this.emitHudSnapshot();
  }

  _buildMultiplayerView() {
    return {
      mode: this.matchConfig.mode,
      round: this.matchConfig.round,
      players: this.matchConfig.players,
      remotePlayers: Array.from(this.remotePlayers.values()),
      remoteEnemies: Array.from(this.remoteEnemies.values())
    };
  }

  _interpolateRemoteEntities(dt) {
    const blend = Math.min(1, dt * 16);
    for (const peer of this.remotePlayers.values()) {
      peer.x += (peer.targetX - peer.x) * blend;
      peer.y += (peer.targetY - peer.y) * blend;
    }
    for (const enemy of this.remoteEnemies.values()) {
      enemy.x += (enemy.targetX - enemy.x) * blend;
      enemy.y += (enemy.targetY - enemy.y) * blend;
    }
  }

  _onPeerState(msg) {
    if (this.matchConfig.mode === 'solo') return;
    if (msg.userId === this.matchConfig.localUserId) return;
    const prev = this.remotePlayers.get(msg.userId);
    if (prev) {
      prev.nick = msg.nick || prev.nick;
      prev.heroId = msg.heroId || prev.heroId;
      prev.targetX = msg.x;
      prev.targetY = msg.y;
      prev.facing = msg.facing;
      prev.frame = msg.frame;
      prev.hp = msg.hp;
      prev.maxHp = msg.maxHp;
      prev.furyActive = msg.furyActive;
      prev.dead = msg.dead;
    } else {
      this.remotePlayers.set(msg.userId, {
        userId: msg.userId,
        nick: msg.nick || 'PLAYER',
        slot: msg.slot ?? 1,
        heroId: msg.heroId || 'cledenir',
        x: msg.x,
        y: msg.y,
        targetX: msg.x,
        targetY: msg.y,
        facing: msg.facing,
        frame: msg.frame,
        hp: msg.hp,
        maxHp: msg.maxHp,
        furyActive: msg.furyActive,
        dead: msg.dead
      });
    }
  }

  _onCoopEnemies(msg) {
    if (this.matchConfig.mode !== 'coop_guest') return;
    this.remoteWave = msg.wave || 1;
    this.remoteStagePhase = msg.stagePhase || 'enemies';
    const seen = new Set();
    for (const e of msg.enemies || []) {
      seen.add(e.id);
      const prev = this.remoteEnemies.get(e.id);
      if (prev) {
        prev.archetype = e.archetype;
        prev.isBoss = e.isBoss;
        prev.targetX = e.x;
        prev.targetY = e.y;
        prev.facing = e.facing;
        prev.frame = e.frame;
        prev.state = e.state;
        prev.hp = e.hp;
        prev.maxHp = e.maxHp;
        prev.activeTauntText = e.activeTauntText || '';
        prev.sheetKey = e.sheetKey || prev.sheetKey;
        prev.secondStageTriggered = Boolean(e.secondStageTriggered);
      } else {
        this.remoteEnemies.set(e.id, {
          ...e,
          targetX: e.x,
          targetY: e.y
        });
      }
    }
    for (const id of this.remoteEnemies.keys()) {
      if (!seen.has(id)) this.remoteEnemies.delete(id);
    }
  }

  _onCoopHitEnemy(msg) {
    if (this.matchConfig.mode !== 'coop_host' || this.heroId === null) return;
    if (!this.world.hasComponent(msg.targetEntityId, 'health')) return;
    this.eventBus.emit('combat:applyDirectHit', {
      attackerId: this.heroId,
      targetId: msg.targetEntityId,
      damage: msg.damage,
      knockbackX: msg.knockbackX,
      knockbackY: msg.knockbackY,
      heavy: msg.heavy
    });
  }

  _onPvpTakeHit(msg) {
    if (this.matchConfig.mode !== 'pvp' || this.heroId === null) return;
    const h = this.world.getComponent(this.heroId, 'health');
    if (!h || h.dead) return;
    this.eventBus.emit('combat:applyDirectHit', {
      attackerId: 0,
      targetId: this.heroId,
      damage: msg.damage,
      knockbackX: msg.knockbackX,
      knockbackY: msg.knockbackY,
      heavy: msg.heavy
    });
  }

  _onPvpRoundReset(msg) {
    if (this.matchConfig.mode !== 'pvp' || this.heroId === null) return;
    if (msg.room) {
      this.matchConfig.round = msg.round || this.matchConfig.round;
      this.matchConfig.players = msg.room.players || this.matchConfig.players;
    }
    this._pvpKoSent = false;
    const h = this.world.getComponent(this.heroId, 'health');
    const tr = this.world.getComponent(this.heroId, 'transform');
    const ph = this.world.getComponent(this.heroId, 'physics');
    const c = this.world.getComponent(this.heroId, 'combat');
    if (h) {
      h.current = h.max;
      h.dead = false;
      h.invulnTimer = 1.0;
    }
    if (tr) {
      const leftPvpX = Math.round(this.activeArena.width * 0.25);
      const rightPvpX = Math.round(this.activeArena.width * 0.75);
      tr.x = this.matchConfig.localSlot === 0 ? leftPvpX : rightPvpX;
      tr.y = this.activeArena.playerSpawn.y;
      tr.facing = this.matchConfig.localSlot === 0 ? 1 : -1;
    }
    if (ph) {
      ph.vx = 0;
      ph.vy = 0;
    }
    if (c) {
      c.activeHitbox = null;
      c.stunTimer = 0;
    }
    for (const pid of this.world.query('projectile')) {
      this.world.destroyEntity(pid);
    }
    spawnShockRing(this.world, tr?.x ?? 840, (tr?.y ?? 660) - 54, 140, '#ffd400', 0.4);
  }

  _tickMultiplayerSync(dt) {
    const mode = this.matchConfig.mode;
    if (mode === 'solo' || this.heroId === null) return;

    const tr = this.world.getComponent(this.heroId, 'transform');
    const ph = this.world.getComponent(this.heroId, 'physics');
    const sp = this.world.getComponent(this.heroId, 'sprite');
    const h = this.world.getComponent(this.heroId, 'health');
    const c = this.world.getComponent(this.heroId, 'combat');
    const pc = this.world.getComponent(this.heroId, 'playerControl');
    if (!tr || !ph || !sp || !h || !c || !pc) return;

    // Report KO in PvP mode
    if (mode === 'pvp' && h.dead && !this._pvpKoSent) {
      this._pvpKoSent = true;
      this.eventBus.emit('net:outPvpKo', {});
    }

    // Check outbound PvP melee & projectile hits against remote opponent
    if (mode === 'pvp' && !h.dead) {
      this._checkLocalAttacksAgainstRemotePeers(tr, c, pc);
    } else if (mode === 'coop_guest' && !h.dead) {
      this._checkLocalAttacksAgainstRemoteEnemies(tr, c);
    }

    // Throttle state broadcasts to ~20 Hz (50ms)
    this._netSyncTimer -= dt;
    if (this._netSyncTimer <= 0) {
      this._netSyncTimer = 0.05;
      this.eventBus.emit('net:outPlayerState', {
        heroId: pc.heroId,
        x: Math.round(tr.x),
        y: Math.round(tr.y),
        vx: Math.round(ph.vx),
        vy: Math.round(ph.vy),
        facing: tr.facing,
        frame: sp.frame,
        hp: Math.ceil(h.current),
        maxHp: h.max,
        furyActive: c.furyActiveTimer > 0,
        dead: h.dead
      });

      if (mode === 'coop_host') {
        const snapshots = [];
        for (const eid of this.world.query('ai', 'transform', 'health', 'sprite')) {
          const eh = this.world.getComponent(eid, 'health');
          if (eh.dead) continue;
          const ea = this.world.getComponent(eid, 'ai');
          const et = this.world.getComponent(eid, 'transform');
          const es = this.world.getComponent(eid, 'sprite');
          snapshots.push({
            id: eid,
            archetype: ea.archetype,
            isBoss: Boolean(ea.isBoss),
            x: Math.round(et.x),
            y: Math.round(et.y),
            facing: et.facing,
            frame: es.frame,
            state: ea.state,
            hp: Math.ceil(eh.current),
            maxHp: eh.max,
            activeTauntText: ea.activeTauntTimer > 0 ? ea.activeTauntText : '',
            sheetKey: es.sheetKey,
            secondStageTriggered: Boolean(ea.secondStageTriggered)
          });
        }
        this.eventBus.emit('net:outCoopEnemies', {
          wave: this.waveSystem.wave,
          stagePhase: this.waveSystem.stagePhase,
          difficultyTier: this.waveSystem.currentStagePlan?.difficulty?.tier ?? 'normal',
          enemies: snapshots
        });
      }
    }
  }

  _checkLocalAttacksAgainstRemotePeers(tr, c, pc) {
    const hb = c.activeHitbox;
    if (hb) {
      const hitStamp = `${c.comboStep}:${Math.round(c.attackTimer * 20)}`;
      if (this._lastMeleeHitStamp !== hitStamp) {
        const hx = tr.x + hb.offsetX;
        const hy = tr.y + hb.offsetY;
        for (const peer of this.remotePlayers.values()) {
          if (peer.dead) continue;
          if (
            Math.abs(hx - peer.x) * 2 < hb.width + 62 &&
            Math.abs(hy - (peer.y - 54)) * 2 < hb.height + 108
          ) {
            this._lastMeleeHitStamp = hitStamp;
            const mult = (c.petDamageBuffMult || 1) * (c.furyActiveTimer > 0 ? 1.4 : 1);
            const dmg = Math.min(95, Math.round(hb.damage * mult));
            spawnSparks(this.world, peer.x, peer.y - 56, '#ffd400', 10);
            spawnComicPopup(this.world, peer.x, peer.y - 115, `-${dmg}`, '#ffd400', 24);
            this.eventBus.emit('net:outPvpHit', {
              damage: dmg,
              knockbackX: hb.knockbackX,
              knockbackY: hb.knockbackY,
              heavy: Boolean(hb.heavy)
            });
            break;
          }
        }
      }
    }

    for (const pid of this.world.query('projectile', 'transform')) {
      const proj = this.world.getComponent(pid, 'projectile');
      if (proj.team !== 'player' || this._consumedProjIds.has(pid)) continue;
      const ptr = this.world.getComponent(pid, 'transform');
      for (const peer of this.remotePlayers.values()) {
        if (peer.dead) continue;
        if (Math.hypot(ptr.x - peer.x, ptr.y - (peer.y - 54)) <= proj.radius + 34) {
          this._consumedProjIds.add(pid);
          const dmg = Math.min(95, Math.round(proj.damage));
          spawnSparks(this.world, peer.x, peer.y - 56, '#00e5ff', 10);
          spawnComicPopup(this.world, peer.x, peer.y - 115, `-${dmg}`, '#00e5ff', 24);
          this.eventBus.emit('net:outPvpHit', {
            damage: dmg,
            knockbackX: ptr.facing * 220,
            knockbackY: -120,
            heavy: false
          });
          proj.life = 0;
          break;
        }
      }
    }
  }

  _checkLocalAttacksAgainstRemoteEnemies(tr, c) {
    const hb = c.activeHitbox;
    if (hb) {
      const hitStamp = `${c.comboStep}:${Math.round(c.attackTimer * 20)}`;
      if (this._lastMeleeHitStamp !== hitStamp) {
        const hx = tr.x + hb.offsetX;
        const hy = tr.y + hb.offsetY;
        for (const enemy of this.remoteEnemies.values()) {
          if (
            Math.abs(hx - enemy.x) * 2 < hb.width + 64 &&
            Math.abs(hy - (enemy.y - 56)) * 2 < hb.height + 110
          ) {
            this._lastMeleeHitStamp = hitStamp;
            spawnSparks(this.world, enemy.x, enemy.y - 54, '#ffd400', 8);
            this.eventBus.emit('net:outCoopHitEnemy', {
              targetEntityId: enemy.id,
              damage: Math.round(hb.damage * (c.petDamageBuffMult || 1)),
              knockbackX: hb.knockbackX,
              knockbackY: hb.knockbackY,
              heavy: Boolean(hb.heavy)
            });
            break;
          }
        }
      }
    }
  }

  /**
   * Apply a chosen Bar do Cabelo (King Dog) mystery snack outcome once per run.
   * @param {'full_heal' | 'stomach_ache' | 'food_poisoning'} outcome - Shuffled snack outcome.
   * @returns {{ revived: boolean, reason?: string, hpAfter: number, stomachAcheSeconds: number }}
   */
  resolveCabeloChoice(outcome) {
    this.cabeloUsed = true;
    this.world.resources.cabeloAvailable = false;
    const h = this.heroId !== null ? this.world.getComponent(this.heroId, 'health') : null;
    const c = this.heroId !== null ? this.world.getComponent(this.heroId, 'combat') : null;
    const tr = this.heroId !== null ? this.world.getComponent(this.heroId, 'transform') : null;
    const pc = this.heroId !== null ? this.world.getComponent(this.heroId, 'playerControl') : null;
    if (!h || !c || !tr || !pc) {
      return { revived: false, reason: 'food_poisoning', hpAfter: 0, stomachAcheSeconds: 0 };
    }

    const res = applyCabeloOutcome(outcome, h, c);
    if (outcome === 'full_heal') {
      spawnShockRing(this.world, tr.x, tr.y - 54, 210, '#22c55e', 0.55);
      spawnSparks(this.world, tr.x, tr.y - 54, '#ffd400', 22);
      spawnComicPopup(
        this.world,
        tr.x,
        tr.y - 150,
        this.i18n.t('callouts.cabeloFull'),
        '#4ade80',
        28
      );
      this.eventBus.emit('sfx:upgradePick');
    } else if (outcome === 'stomach_ache') {
      spawnShockRing(this.world, tr.x, tr.y - 54, 185, '#a3e635', 0.55);
      spawnSparks(this.world, tr.x, tr.y - 54, '#84cc16', 18);
      spawnComicPopup(
        this.world,
        tr.x,
        tr.y - 150,
        this.i18n.t('callouts.cabeloSick'),
        '#a3e635',
        26
      );
      this.eventBus.emit('sfx:bombExplode');
    } else {
      spawnShockRing(this.world, tr.x, tr.y - 54, 220, '#ef4444', 0.6);
      spawnSparks(this.world, tr.x, tr.y - 54, '#ef4444', 24);
      spawnComicPopup(
        this.world,
        tr.x,
        tr.y - 150,
        this.i18n.t('callouts.cabeloDead'),
        '#ef4444',
        28
      );
      this.eventBus.emit('camera:shake', { amount: 0.45 });
      this.eventBus.emit('sfx:bombExplode');
    }
    this.emitHudSnapshot();
    return res;
  }

  /**
   * Tick visual-only effects (screen shake decay) during hitstop frames.
   */
  tickVisual(dt) {
    this.cameraSystem.tickVisual(dt);
  }

  /**
   * Render current ECS state onto the 2D canvas context.
   */
  render(ctx) {
    this.world.render(ctx);
  }

  /**
   * Publish lightweight HUD telemetry over EventBus for HudController.
   */
  emitHudSnapshot() {
    if (this.heroId === null) return;
    const h = this.world.getComponent(this.heroId, 'health');
    const c = this.world.getComponent(this.heroId, 'combat');
    const pc = this.world.getComponent(this.heroId, 'playerControl');
    const upg = this.world.getComponent(this.heroId, 'upgradeStats');
    const pet = this.petEntityId !== null ? this.world.getComponent(this.petEntityId, 'pet') : null;
    if (!h || !c || !pc) return;

    this.eventBus.emit('hud:update', {
      mapId: this.activeArena.id,
      heroId: pc.heroId,
      hp: h.current,
      maxHp: h.max,
      fury: c.fury,
      maxFury: c.maxFury,
      furyActive: c.furyActiveTimer > 0,
      holdMusicActive: c.holdMusicTimer > 0,
      parryActive: c.parryTimer > 0,
      wave:
        this.matchConfig.mode === 'coop_guest' ? this.remoteWave : this.waveSystem.wave,
      stagePhase:
        this.matchConfig.mode === 'coop_guest'
          ? this.remoteStagePhase
          : this.waveSystem.stagePhase,
      difficultyTier: this.waveSystem.currentStagePlan?.difficulty?.tier ?? 'normal',
      score: pc.score,
      combo: c.comboCount,
      bestCombo: c.bestCombo,
      knowledgeLevel: upg?.level ?? 0,
      shieldCharges: upg?.shieldCharges ?? 0,
      petId: pet?.petId ?? this.selectedPetId,
      petState: pet?.state ?? 'leaving',
      petTimer: pet?.timer ?? 0,
      petDamageBuffTimer: c.petDamageBuffTimer ?? 0,
      cooldowns: { ...c.cooldowns }
    });
  }

  /**
   * Build a serializable run-summary payload ready for future online ranking/leaderboards.
   * Preserves SLA score, max combo, stage reached, stages cleared, and Fernando upgrade depth.
   * @returns {{
   *   heroId: string,
   *   petId: string,
   *   stage: number,
   *   stagesCleared: number,
   *   score: number,
   *   bestCombo: number,
   *   enemiesDefeated: number,
   *   knowledgeLevel: number,
   *   difficultyTier: string,
   *   timestamp: number
   * }} Serializable run summary record.
   */
  getRunSummary() {
    const c = this.heroId !== null ? this.world.getComponent(this.heroId, 'combat') : null;
    const pc = this.heroId !== null ? this.world.getComponent(this.heroId, 'playerControl') : null;
    const upg = this.heroId !== null ? this.world.getComponent(this.heroId, 'upgradeStats') : null;
    const currentStage = this.waveSystem.wave;
    const stagesCleared =
      this.waveSystem.mentorSpawnedForWave >= currentStage && currentStage > 0
        ? currentStage
        : Math.max(0, currentStage - 1);

    return {
      heroId: pc?.heroId ?? this.selectedHeroId,
      petId: this.selectedPetId,
      stage: currentStage,
      stagesCleared,
      score: pc?.score ?? 0,
      bestCombo: c?.bestCombo ?? 0,
      enemiesDefeated: pc?.enemiesDefeated ?? 0,
      knowledgeLevel: upg?.level ?? 0,
      difficultyTier: this.waveSystem.currentStagePlan?.difficulty?.tier ?? 'normal',
      timestamp: Date.now()
    };
  }

  /**
   * Clean up scene system listeners.
   */
  destroy() {
    for (const unsub of this._netUnsubs || []) unsub();
    this._netUnsubs = [];
    this.npcSystem.destroy();
    this.waveSystem.destroy();
    this.combatSystem.destroy();
    this.cameraSystem.destroy();
  }
}
