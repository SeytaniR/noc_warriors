/**
 * @file VoiceManager.js
 * @description Non-overlapping Web Audio voice-line manager playing English
 * character lines on Hero/Pet selection, combat skills, Ultimates, intern
 * energy-drink deliveries, and Mestre Fernando appearances.
 */

import { VOICE_CLIPS, SELECT_VOICE_IDS } from '../data/voices.js';

const SKILL_CLIP_MAP = {
  'sfx:shock90v': 'cledenir_skill',
  'sfx:holdMusic': 'cledenir_skill',
  'sfx:grappleCast': 'cledenir_skill',
  'sfx:shieldParry': 'thiago_skill',
  'sfx:boomerang': 'thiago_skill',
  'sfx:bombThrow': 'thiago_skill',
  'sfx:smokeBomb': 'filipe_skill',
  'sfx:batarang': 'filipe_skill',
  'sfx:spawnAgent': 'filipe_skill',
  'sfx:versatileBuff': 'bruno_skill',
  'sfx:gankSlash': 'bruno_skill',
  'sfx:ashCloud': 'paulo_skill',
  'sfx:smokeBreak': 'paulo_skill',
  'sfx:windBlade': 'paulo_skill'
};

const ULT_CLIP_MAP = {
  'sfx:sipFury': 'cledenir_ult',
  'sfx:ocarina': 'thiago_ult',
  'sfx:batSwarm': 'filipe_ult',
  'sfx:oxStampede': 'bruno_ult',
  'sfx:guardianUlt': 'paulo_ult'
};

/**
 * Coordinates preloading, anti-spam cooldowns, and single-channel voice playback.
 */
export class VoiceManager {
  /**
   * @param {import('./AudioEngine.js').AudioEngine} engine - Shared Web Audio engine.
   * @param {import('../core/EventBus.js').EventBus} eventBus - Shared event bus.
   */
  constructor(engine, eventBus) {
    this.engine = engine;
    this.eventBus = eventBus;

    this.activeHeroId = 'cledenir';
    this.activePetId = 'gilbert';
    this.killCounter = 0;
    this.lastBattleVoiceAt = -Infinity;
    this.battleCooldownMs = 3400;
    this.lastPlayedClipId = null;

    /** @type {AudioBufferSourceNode | null} */
    this.activeSource = null;
    this.playToken = 0;
    /** @type {Map<string, Promise<ArrayBuffer | null>>} */
    this.rawCache = new Map();
    /** @type {Map<string, AudioBuffer>} */
    this.bufferCache = new Map();

    this._unsubs = this._bindEvents();
  }

  /** Preload the 7 Title Screen selection clips quietly in background. */
  preloadSelectClips() {
    for (const id of SELECT_VOICE_IDS) {
      this._fetchRaw(id);
    }
  }

  /**
   * Preload combat, pet, and mentor clips for the chosen Hero + Pet loadout.
   * @param {string} heroId - Active hero ID.
   * @param {string} petId - Active pet ID.
   */
  preloadLoadoutClips(heroId, petId) {
    const ids = [
      `${heroId}_skill`,
      `${heroId}_ult`,
      `${heroId}_battle`,
      `${petId}_leave`,
      `${petId}_deliver`,
      'fernando_appear',
      'fernando_vanish',
      'cabelo_offer',
      'cabelo_full',
      'cabelo_sick',
      'cabelo_dead'
    ];
    for (const id of ids) {
      if (VOICE_CLIPS[id]) this._fetchRaw(id);
    }
  }

  /**
   * Play a voice clip immediately (stopping any previous line so voices never overlap).
   * @param {string} clipId - Key from `VOICE_CLIPS`.
   * @param {object} [opts={}] - Playback priority and optional clock override.
   * @param {'normal' | 'high'} [opts.priority='normal'] - High bypasses combat cooldown.
   * @param {number} [opts.nowMs=Date.now()] - Current timestamp in ms.
   * @returns {boolean} True when accepted for playback.
   */
  play(clipId, { priority = 'normal', nowMs = Date.now() } = {}) {
    if (!VOICE_CLIPS[clipId]) return false;

    if (priority === 'normal' && nowMs - this.lastBattleVoiceAt < this.battleCooldownMs) {
      return false;
    }

    this.lastBattleVoiceAt = nowMs;
    this.lastPlayedClipId = clipId;
    const token = ++this.playToken;

    this._stopActiveSource();
    this._playAsync(clipId, token);
    return true;
  }

  /** Bind all EventBus triggers for selection, battle, pets, and Mestre Fernando. */
  _bindEvents() {
    const unsubs = [
      this.eventBus.on('ui:selectHero', (p) => {
        if (!p?.heroId) return;
        this.activeHeroId = p.heroId;
        this.play(`${p.heroId}_select`, { priority: 'high' });
      }),
      this.eventBus.on('ui:selectPet', (p) => {
        if (!p?.petId) return;
        this.activePetId = p.petId;
        this.play(`${p.petId}_select`, { priority: 'high' });
      }),
      this.eventBus.on('ui:startGame', () => this._onRunStart()),
      this.eventBus.on('ui:restartGame', () => this._onRunStart()),
      this.eventBus.on('combat:enemyDefeated', () => {
        this.killCounter += 1;
        if (this.killCounter % 3 === 0) {
          this.play(`${this.activeHeroId}_battle`, { priority: 'normal' });
        }
      }),
      this.eventBus.on('wave:start', (p) => {
        if ((p?.wave ?? 1) >= 2) {
          this.play(`${this.activeHeroId}_battle`, { priority: 'normal' });
        }
      }),
      this.eventBus.on('sfx:petRun', (p) => {
        const petId = p?.petId ?? this.activePetId;
        this.play(`${petId}_leave`, { priority: 'normal' });
      }),
      this.eventBus.on('sfx:petDeliver', (p) => {
        const petId = p?.petId ?? this.activePetId;
        this.play(`${petId}_deliver`, { priority: 'high' });
      }),
      this.eventBus.on('sfx:npcAppear', (p) => {
        if (p?.npcId && p.npcId !== 'fernando') return;
        this.play('fernando_appear', { priority: 'high' });
      }),
      this.eventBus.on('sfx:npcVanish', (p) => {
        if (p?.npcId && p.npcId !== 'fernando') return;
        this.play('fernando_vanish', { priority: 'high' });
      }),
      this.eventBus.on('cabelo:triggerPortal', () => {
        this.play('cabelo_offer', { priority: 'high' });
      }),
      this.eventBus.on('cabelo:outcome', (p) => {
        const clipMap = {
          full_heal: 'cabelo_full',
          stomach_ache: 'cabelo_sick',
          food_poisoning: 'cabelo_dead'
        };
        const clipId = clipMap[p?.outcome];
        if (clipId) this.play(clipId, { priority: 'high' });
      })
    ];

    for (const [ev, clipId] of Object.entries(SKILL_CLIP_MAP)) {
      unsubs.push(this.eventBus.on(ev, () => this.play(clipId, { priority: 'normal' })));
    }
    for (const [ev, clipId] of Object.entries(ULT_CLIP_MAP)) {
      unsubs.push(this.eventBus.on(ev, () => this.play(clipId, { priority: 'high' })));
    }

    return unsubs;
  }

  /** Reset battle momentum counter and preload active loadout clips. */
  _onRunStart() {
    this.killCounter = 0;
    this.preloadLoadoutClips(this.activeHeroId, this.activePetId);
    this.play(`${this.activeHeroId}_battle`, { priority: 'high' });
  }

  /** Fetch and cache raw MP3 bytes safely. */
  _fetchRaw(clipId) {
    if (typeof fetch !== 'function') return Promise.resolve(null);
    if (this.rawCache.has(clipId)) return this.rawCache.get(clipId);
    const url = VOICE_CLIPS[clipId];
    const req = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .catch(() => null);
    this.rawCache.set(clipId, req);
    return req;
  }

  /** Decode (if needed) and play the requested voice buffer cleanly. */
  async _playAsync(clipId, token) {
    const ctx = this.engine.unlock();
    if (!ctx) return;

    let buffer = this.bufferCache.get(clipId) ?? null;
    if (!buffer) {
      const raw = await this._fetchRaw(clipId);
      if (!raw || token !== this.playToken) return;
      try {
        buffer = await ctx.decodeAudioData(raw.slice(0));
        this.bufferCache.set(clipId, buffer);
      } catch {
        return;
      }
    }

    if (token !== this.playToken) return;
    const out = this.engine.voiceGain ?? this.engine.sfxGain;
    if (!out) return;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(out);
    src.onended = () => {
      if (this.activeSource === src) {
        this.activeSource = null;
        this.eventBus.emit('music:duck', { source: 'voice', active: false });
      }
    };

    this.activeSource = src;
    this.eventBus.emit('music:duck', { source: 'voice', active: true });
    src.start(0);
  }

  /** Stop any currently playing voice source without leaving stale ducking. */
  _stopActiveSource() {
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
      } catch {
        // Ignore already-stopped nodes
      }
      this.activeSource = null;
    }
    this.eventBus.emit('music:duck', { source: 'voice', active: false });
  }

  /** Release EventBus listeners and stop active voice playback. */
  destroy() {
    this._stopActiveSource();
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
