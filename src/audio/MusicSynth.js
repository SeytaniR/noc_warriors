/**
 * @file MusicSynth.js
 * @description Soundtrack player & adaptive music manager.
 * Plays the official Menu theme (`Locked_In_Position` — `./assets/music/menu_theme.mp3`)
 * and Battle theme (`./assets/music/battle_theme.mp3`) with smooth volume ducking
 * for pause/voice-lines, while preserving Cledenir's comical procedural Web Audio
 * elevator "Hold Music" chimes whenever `music:holdMode` is active!
 */

import { MUSIC_TRACKS } from '../data/voices.js';

const HOLD_MELODY = [72, 76, 79, 76, 74, 77, 81, 77];
const HOLD_BASS = [48, 0, 55, 0, 50, 0, 55, 0];

/**
 * Converts a MIDI note number to frequency in Hertz.
 * @param {number} midi - MIDI note value (e.g., 69 = A4).
 * @returns {number} Frequency in Hz.
 */
function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Coordinates Menu & Battle soundtrack tracks plus Hold Music elevator chimes.
 */
export class MusicSynth {
  /**
   * @param {import('./AudioEngine.js').AudioEngine} engine - Shared Web Audio engine.
   * @param {import('../core/EventBus.js').EventBus} eventBus - Shared event bus.
   */
  constructor(engine, eventBus) {
    this.engine = engine;
    this.eventBus = eventBus;

    /** @type {boolean} */
    this.isPlaying = false;
    /** @type {'menu' | 'battle' | null} */
    this.currentTrack = null;
    /** @type {boolean} */
    this.holdMode = false;
    /** @type {Set<string>} Active ducking sources ('pause' | 'voice' | 'hold') */
    this.ducks = new Set();
    /** @type {number} */
    this.stepIndex = 0;
    /** @type {number | null} */
    this.timerId = null;

    /** @type {Record<string, HTMLAudioElement>} */
    this.tracks = {};
    if (typeof Audio !== 'undefined') {
      for (const [id, src] of Object.entries(MUSIC_TRACKS)) {
        const el = new Audio(src);
        el.loop = true;
        el.preload = 'auto';
        this.tracks[id] = el;
      }
    }

    this._unsubs = [
      this.eventBus.on('music:holdMode', (p) => {
        const active = Boolean(p?.active);
        this.holdMode = active;
        this.setDuck('hold', active);
        this._syncHoldLoop();
      }),
      this.eventBus.on('music:duck', (p) => {
        if (p?.source) {
          this.setDuck(p.source, Boolean(p.active));
        }
      }),
      this.eventBus.on('audio:volumeChanged', () => this._applyTrackVolume()),
      this.eventBus.on('input:gesture', () => {
        if (this.isPlaying && this.currentTrack) {
          this._tryPlayTrack(this.currentTrack);
        }
      })
    ];
  }

  /**
   * Start or resume the Battle soundtrack (backwards-compatible default).
   */
  start() {
    this.playTrack('battle', { restart: true });
  }

  /**
   * Switch to and loop either the `'menu'` or `'battle'` soundtrack.
   * @param {'menu' | 'battle'} trackId - Target soundtrack key.
   * @param {object} [opts={}] - Playback options.
   * @param {boolean} [opts.restart=false] - Restart playback from `0s`.
   */
  playTrack(trackId, { restart = false } = {}) {
    if (!MUSIC_TRACKS[trackId]) return;
    this.isPlaying = true;

    for (const [id, el] of Object.entries(this.tracks)) {
      if (id !== trackId) {
        el.pause();
        el.currentTime = 0;
      }
    }

    const switching = this.currentTrack !== trackId;
    this.currentTrack = trackId;
    const activeEl = this.tracks[trackId];
    if (activeEl && (restart || switching)) {
      try {
        activeEl.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata loads
      }
    }

    this._applyTrackVolume();
    this._tryPlayTrack(trackId);
    this._syncHoldLoop();
  }

  /**
   * Enable or disable a named volume-ducking layer (`'pause'`, `'voice'`, `'hold'`).
   * @param {string} source - Ducking reason key.
   * @param {boolean} active - True to duck volume, false to release.
   */
  setDuck(source, active) {
    if (active) {
      this.ducks.add(source);
    } else {
      this.ducks.delete(source);
    }
    this._applyTrackVolume();
  }

  /**
   * Stop all soundtrack playback and elevator hold timers cleanly.
   */
  stop() {
    this.isPlaying = false;
    this.currentTrack = null;
    this.holdMode = false;
    this.ducks.clear();

    for (const el of Object.values(this.tracks)) {
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        // Ignore seek errors
      }
    }
    this._syncHoldLoop();
  }

  /** Compute effective track volume factoring Master, Music, and active ducks. */
  _applyTrackVolume() {
    const vols = this.engine.getVolumes();
    let duckMult = 1;
    if (this.ducks.has('hold')) duckMult *= 0.14;
    else if (this.ducks.has('pause')) duckMult *= 0.35;
    else if (this.ducks.has('voice')) duckMult *= 0.58;

    const vol = Math.max(0, Math.min(1, vols.master * vols.music * duckMult));
    for (const el of Object.values(this.tracks)) {
      el.volume = vol;
    }
  }

  /** Attempt playback on the active `<audio>` element, safely ignoring autoplay blocks. */
  _tryPlayTrack(trackId) {
    const el = this.tracks[trackId];
    if (!el) return;
    if (el.paused) {
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    }
  }

  /** Start or stop Cledenir's procedural elevator Hold Music chime overlay. */
  _syncHoldLoop() {
    const shouldRun = this.isPlaying && this.holdMode;
    if (!shouldRun) {
      if (this.timerId !== null) {
        clearInterval(this.timerId);
        this.timerId = null;
      }
      return;
    }

    if (this.timerId !== null) return;
    this.timerId = setInterval(() => {
      if (!this.isPlaying || !this.holdMode) return;
      const ctx = this.engine.ctx;
      if (!ctx || ctx.state !== 'running' || !this.engine.musicGain) return;

      const idx = this.stepIndex % 8;
      this.stepIndex += 1;
      this._playHoldStep(ctx, this.engine.musicGain, idx);
    }, 205);
  }

  /** Synthesize one step of comical elevator "Hold Music" chimes. */
  _playHoldStep(ctx, out, idx) {
    const t = ctx.currentTime;
    const bassMidi = HOLD_BASS[idx];
    if (bassMidi > 0) {
      this._triggerTone(ctx, out, midiToHz(bassMidi), 'triangle', t, 0.22, 0.14, 900);
    }
    const melMidi = HOLD_MELODY[idx];
    if (melMidi > 0) {
      this._triggerTone(ctx, out, midiToHz(melMidi), 'sine', t, 0.18, 0.12, 2200);
    }
  }

  /** Play a single filtered oscillator note with clean attack/release envelope. */
  _triggerTone(ctx, out, freq, type, start, duration, volume, cutoff) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(filter).connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** Clean up tracks, timers, and EventBus subscriptions. */
  destroy() {
    this.stop();
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
