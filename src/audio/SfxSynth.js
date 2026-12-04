/**
 * @file SfxSynth.js
 * @description 100% procedural Web Audio API sound effects synthesizer.
 * Subscribes to EventBus gameplay events to generate crisp comic-book impacts,
 * badisco whip swooshes, 90V AC telephone ring-voltage shocks, alligator-clip
 * grapples, DTMF hold-music chimes, and NOC outage wave alarms.
 */

/**
 * Procedural SFX generator wired directly to EventBus combat/movement channels.
 */
export class SfxSynth {
  /**
   * @param {import('./AudioEngine.js').AudioEngine} engine - Shared Web Audio engine.
   * @param {import('../core/EventBus.js').EventBus} eventBus - Shared event bus.
   */
  constructor(engine, eventBus) {
    this.engine = engine;
    this.eventBus = eventBus;
    /** @type {AudioBuffer | null} Cached white noise buffer for swooshes & cracks */
    this.noiseBuffer = null;

    this._unsubs = [
      this.eventBus.on('sfx:jump', () => this.playJump()),
      this.eventBus.on('sfx:dash', () => this.playDash()),
      this.eventBus.on('sfx:attack', (p) => this.playBadiscoWhip(p?.step ?? 0)),
      this.eventBus.on('combat:hit', (p) => this.playHitImpact(p?.heavy ?? false)),
      this.eventBus.on('sfx:grappleCast', () => this.playGrappleCast()),
      this.eventBus.on('sfx:grappleHook', () => this.playGrappleHook()),
      this.eventBus.on('sfx:shock90v', () => this.playShock90v()),
      this.eventBus.on('sfx:holdMusic', () => this.playHoldMusicChime()),
      this.eventBus.on('sfx:sipFury', () => this.playSipFury()),
      this.eventBus.on('combat:playerHurt', () => this.playPlayerHurt()),
      this.eventBus.on('combat:enemyDefeated', () => this.playEnemyDefeat()),
      this.eventBus.on('wave:start', () => this.playWaveAlarm()),
      this.eventBus.on('sfx:uiClick', () => this.playUiClick())
    ];
  }

  /**
   * Ensure AudioContext and noise buffer are ready.
   * @returns {{ ctx: AudioContext, out: GainNode } | null} Ready audio handles.
   */
  _ready() {
    const ctx = this.engine.unlock();
    if (!ctx || !this.engine.sfxGain) return null;
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 0.6);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return { ctx, out: this.engine.sfxGain };
  }

  /**
   * Crisp upward pitch chirp for jump and double-jump.
   */
  playJump() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.13);

    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  /**
   * Fast coiled-cable air dash whoosh.
   */
  playDash() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + 0.18);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);

    noise.connect(filter).connect(gain).connect(out);
    noise.start(t);
    noise.stop(t + 0.2);
  }

  /**
   * Badisco cable whip swoosh + plastic handset clack, rising slightly per combo step.
   * @param {number} step - Combo index (0, 1, or 2).
   */
  playBadiscoWhip(step = 0) {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const pitchBoost = 1 + step * 0.16;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600 * pitchBoost, t);
    filter.frequency.exponentialRampToValueAtTime(2400 * pitchBoost, t + 0.08);
    filter.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.26, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

    noise.connect(filter).connect(gain).connect(out);
    noise.start(t);
    noise.stop(t + 0.15);

    // Subtle handset click accent
    const osc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340 * pitchBoost, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.06);
    clickGain.gain.setValueAtTime(0.12, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(clickGain).connect(out);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  /**
   * Punchy comic impact thud + crack.
   * @param {boolean} heavy - Amplified bass punch for combo finishers / skills.
   */
  playHitImpact(heavy = false) {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 185 : 145, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + (heavy ? 0.18 : 0.11));
    gain.gain.setValueAtTime(heavy ? 0.45 : 0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.2 : 0.12));
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.21);

    // Crisp transient crack
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(heavy ? 0.3 : 0.18, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    noise.connect(hp).connect(nGain).connect(out);
    noise.start(t);
    noise.stop(t + 0.07);
  }

  /**
   * Coiled phone-cord throw zip for Alligator Grapple.
   */
  playGrappleCast() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, t);
    osc.frequency.exponentialRampToValueAtTime(1450, t + 0.14);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  /**
   * Sharp metallic alligator-clip clamp snap when grapple latches onto an enemy.
   */
  playGrappleHook() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.setValueAtTime(1320, t + 0.035);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  /**
   * Iconic 90V AC telecom ring-voltage shock: 440Hz+480Hz modulated ring + electric zap.
   */
  playShock90v() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    // Telecom ring dual-tone (440 + 480 Hz) modulated by 20Hz LFO
    const ringA = ctx.createOscillator();
    const ringB = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const ringGain = ctx.createGain();

    ringA.type = 'sine';
    ringB.type = 'sine';
    ringA.frequency.value = 440;
    ringB.frequency.value = 480;

    lfo.type = 'sine';
    lfo.frequency.value = 22;
    lfoGain.gain.value = 0.14;

    ringGain.gain.setValueAtTime(0.26, t);
    ringGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

    lfo.connect(lfoGain).connect(ringGain.gain);
    ringA.connect(ringGain);
    ringB.connect(ringGain);
    ringGain.connect(out);

    lfo.start(t);
    ringA.start(t);
    ringB.start(t);
    lfo.stop(t + 0.44);
    ringA.stop(t + 0.44);
    ringB.stop(t + 0.44);

    // High-voltage sawtooth arc burst
    const zap = ctx.createOscillator();
    const zapGain = ctx.createGain();
    zap.type = 'sawtooth';
    zap.frequency.setValueAtTime(920, t);
    zap.frequency.exponentialRampToValueAtTime(140, t + 0.25);
    zapGain.gain.setValueAtTime(0.22, t);
    zapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
    zap.connect(zapGain).connect(out);
    zap.start(t);
    zap.stop(t + 0.28);
  }

  /**
   * Classic DTMF keypad tone + dreamy hold-music chime when activating Música de Espera.
   */
  playHoldMusicChime() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    // DTMF '1' (697Hz + 1209Hz) followed by major chord bell arpeggio
    const freqs = [697, 1209, 523.25, 659.25, 783.99];
    freqs.forEach((f, idx) => {
      const start = t + (idx < 2 ? 0 : (idx - 1) * 0.08);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 2 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain).connect(out);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  /**
   * Dramatic rising overdrive chord for Fúria do SIP Trunk!
   */
  playSipFury() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    [110, 220, 329.63, 440].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 0.45);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + 0.54);
    });
  }

  /**
   * Low crunch when Cledenir takes damage.
   */
  playPlayerHurt() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.linearRampToValueAtTime(65, t + 0.22);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  /**
   * Satisfying digital pop-down when a packet/switch enemy explodes.
   */
  playEnemyDefeat() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.22);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  /**
   * Classic NOC critical alert double-beep when a new outage wave begins.
   */
  playWaveAlarm() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    [0, 0.16].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, t + offset);
      osc.frequency.setValueAtTime(660, t + offset + 0.06);
      gain.gain.setValueAtTime(0.22, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.13);
      osc.connect(gain).connect(out);
      osc.start(t + offset);
      osc.stop(t + offset + 0.14);
    });
  }

  /**
   * Subtle crisp click for UI modal buttons.
   */
  playUiClick() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, t);
    osc.frequency.exponentialRampToValueAtTime(1100, t + 0.04);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  /**
   * Unsubscribe all EventBus listeners.
   */
  destroy() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
