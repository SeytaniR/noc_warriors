/**
 * @file AudioEngine.js
 * @description Core Web Audio API engine managing the lazy AudioContext,
 * master/SFX/music GainNodes, localStorage volume persistence, and safe
 * browser autoplay unlocking on the first user gesture.
 */

const STORAGE_KEY = 'noc_warriors_audio_prefs';

/**
 * Provides shared AudioContext and gain buses for procedural SFX and Music.
 */
export class AudioEngine {
  /**
   * @param {import('../core/EventBus.js').EventBus} eventBus - Shared event bus.
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
    /** @type {AudioContext | null} */
    this.ctx = null;
    /** @type {GainNode | null} */
    this.masterGain = null;
    /** @type {GainNode | null} */
    this.sfxGain = null;
    /** @type {GainNode | null} */
    this.voiceGain = null;
    /** @type {GainNode | null} */
    this.musicGain = null;

    this.prefs = this._loadPrefs();

    this._onGesture = this.unlock.bind(this);
    this.eventBus.on('input:gesture', this._onGesture);
  }

  /**
   * Lazily initialize AudioContext and gain graph on first user gesture.
   * Safe to call repeatedly; resumes suspended contexts automatically.
   * @returns {AudioContext | null} Active AudioContext or null if unsupported.
   */
  unlock() {
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext || window.webkitAudioContext
        : null;

    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._applyGains();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  /**
   * Update master, SFX, or music volume (0..1) and persist preferences.
   * @param {'master' | 'sfx' | 'music'} channel - Target gain bus.
   * @param {number} value - Linear volume between 0 and 1.
   */
  setVolume(channel, value) {
    const clamped = Math.max(0, Math.min(1, Number(value) || 0));
    this.prefs[channel] = clamped;
    this._applyGains();
    this._savePrefs();
    this.eventBus.emit('audio:volumeChanged', this.getVolumes());
  }

  /**
   * Read current volume settings.
   * @returns {{ master: number, sfx: number, music: number }} Volume preferences.
   */
  getVolumes() {
    return { ...this.prefs };
  }

  /**
   * Get current Web Audio time safely.
   * @returns {number} Current audio context clock in seconds.
   */
  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /**
   * Apply stored volume curves onto live GainNodes without clicking.
   */
  _applyGains() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.voiceGain || !this.musicGain) {
      return;
    }
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.prefs.master, t, 0.015);
    this.sfxGain.gain.setTargetAtTime(this.prefs.sfx, t, 0.015);
    this.voiceGain.gain.setTargetAtTime(Math.min(1.35, this.prefs.sfx * 1.25), t, 0.015);
    this.musicGain.gain.setTargetAtTime(this.prefs.music, t, 0.015);
  }

  /**
   * Load volume preferences from localStorage with balanced defaults.
   * @returns {{ master: number, sfx: number, music: number }} Saved or default volumes.
   */
  _loadPrefs() {
    const defaults = { master: 0.75, sfx: 0.85, music: 0.45 };
    try {
      if (typeof localStorage === 'undefined') return defaults;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        master: typeof parsed.master === 'number' ? parsed.master : defaults.master,
        sfx: typeof parsed.sfx === 'number' ? parsed.sfx : defaults.sfx,
        music: typeof parsed.music === 'number' ? parsed.music : defaults.music
      };
    } catch {
      return defaults;
    }
  }

  /**
   * Persist current volume preferences to localStorage.
   */
  _savePrefs() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.prefs));
      }
    } catch {
      // Ignore storage failures
    }
  }

  /**
   * Dispose AudioContext and unsubscribe listeners.
   */
  destroy() {
    this.eventBus.off('input:gesture', this._onGesture);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
