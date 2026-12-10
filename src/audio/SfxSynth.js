/**
 * @file SfxSynth.js
 * @description 100% procedural Web Audio API sound effects synthesizer.
 * Generates comic-book impacts, Cledenir's badisco/90V/DTMF telecom SFX,
 * and Thiago's Zelda-parody sword slashes, laser beams, boomerang, ping bombs,
 * Hylian shield parries, and Ocarina fanfare!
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
    /** @type {AudioBuffer | null} Cached white noise buffer */
    this.noiseBuffer = null;

    this._unsubs = [
      this.eventBus.on('sfx:jump', () => this.playJump()),
      this.eventBus.on('sfx:dash', () => this.playDash()),
      this.eventBus.on('sfx:attack', (p) => this.playBadiscoWhip(p?.step ?? 0)),
      this.eventBus.on('sfx:swordSlash', (p) => this.playSwordSlash(p?.step ?? 0)),
      this.eventBus.on('sfx:fiberBeam', () => this.playFiberBeam()),
      this.eventBus.on('sfx:boomerang', () => this.playBoomerang()),
      this.eventBus.on('sfx:bombThrow', () => this.playJump()),
      this.eventBus.on('sfx:bombExplode', () => this.playBombExplode()),
      this.eventBus.on('sfx:shieldRaise', () => this.playShieldRaise()),
      this.eventBus.on('sfx:shieldParry', () => this.playShieldParry()),
      this.eventBus.on('sfx:ocarina', () => this.playOcarinaFanfare()),
      this.eventBus.on('sfx:vibeStrike', (p) => this.playBadiscoWhip(p?.step ?? 0)),
      this.eventBus.on('sfx:batarang', () => this.playBatarang()),
      this.eventBus.on('sfx:spawnAgent', () => this.playSpawnAgent()),
      this.eventBus.on('sfx:agentLaser', () => this.playFiberBeam()),
      this.eventBus.on('sfx:smokeBomb', () => this.playSmokeBomb()),
      this.eventBus.on('sfx:batSwarm', () => this.playSipFury()),
      this.eventBus.on('sfx:curseCast', (p) => this.playCurseCast(p?.step ?? 0)),
      this.eventBus.on('sfx:versatileBuff', () => this.playHoldMusicChime()),
      this.eventBus.on('sfx:gankSlash', () => this.playBatarang()),
      this.eventBus.on('sfx:oxStampede', () => this.playOxStampede()),
      this.eventBus.on('sfx:windBlade', () => this.playSwordSlash(1)),
      this.eventBus.on('sfx:ashCloud', () => this.playSmokeBomb()),
      this.eventBus.on('sfx:ashIgnite', () => this.playBombExplode()),
      this.eventBus.on('sfx:smokeBreak', () => this.playHoldMusicChime()),
      this.eventBus.on('sfx:guardianUlt', () => this.playGuardianUlt()),
      this.eventBus.on('sfx:npcAppear', () => this.playNpcAppear()),
      this.eventBus.on('sfx:upgradePick', () => this.playUpgradePick()),
      this.eventBus.on('sfx:npcVanish', () => this.playNpcVanish()),
      this.eventBus.on('sfx:petRun', () => this.playPetRun()),
      this.eventBus.on('sfx:petDeliver', () => this.playPetDeliver()),
      this.eventBus.on('sfx:critHit', () => this.playCritHit()),
      this.eventBus.on('sfx:shieldBlock', () => this.playShieldParry()),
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

  /** Ensure AudioContext and white noise buffer are ready. */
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

  /** Crisp upward pitch chirp for jump. */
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

  /** Fast dash whoosh. */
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

  /** Badisco cable whip swoosh + plastic handset clack. */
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

  /** Crisp Master-Fiber blade swoosh (and 360 spin shimmer on step 2). */
  playSwordSlash(step = 0) {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1400 + step * 350, t);
    hp.frequency.exponentialRampToValueAtTime(3600, t + 0.11);
    hp.Q.value = 3.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(step === 2 ? 0.34 : 0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (step === 2 ? 0.24 : 0.13));
    noise.connect(hp).connect(gain).connect(out);
    noise.start(t);
    noise.stop(t + 0.25);
  }

  /** Classic Zelda-style optic sword beam pew! */
  playFiberBeam() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1480, t);
    osc.frequency.exponentialRampToValueAtTime(460, t + 0.15);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  /** Spinning boomerang flutter. */
  playBoomerang() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 520;
    lfo.frequency.value = 18;
    lfoGain.gain.value = 180;
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    lfo.connect(lfoGain).connect(osc.frequency);
    osc.connect(gain).connect(out);
    lfo.start(t);
    osc.start(t);
    lfo.stop(t + 0.35);
    osc.stop(t + 0.35);
  }

  /** Heavy Remote Ping Bomb detonation! */
  playBombExplode() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(950, t);
    lp.frequency.exponentialRampToValueAtTime(120, t + 0.38);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.42, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    noise.connect(lp).connect(gain).connect(out);
    noise.start(t);
    noise.stop(t + 0.42);
  }

  /** Subtle energy hum when Thiago raises the SLA Shield. */
  playShieldRaise() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.1);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  /** Metallic Hylian clang + chime on Perfect SLA Shield Parry! */
  playShieldParry() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    [880, 1318.5, 1760].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  /** Nostalgic 4-note Zelda-inspired Ocarina flute arpeggio! */
  playOcarinaFanfare() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const notes = [587.33, 698.46, 880, 1174.66];
    notes.forEach((freq, idx) => {
      const start = t + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.26);
      osc.connect(gain).connect(out);
      osc.start(start);
      osc.stop(start + 0.28);
    });
  }

  /** Fast metallic Bat-Batarang slice flutter. */
  playBatarang() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, t);
    osc.frequency.exponentialRampToValueAtTime(1620, t + 0.11);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  /** Digital AI Subagent boot-up triad chime. */
  playSpawnAgent() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    [523.25, 659.25, 1046.5].forEach((freq, i) => {
      const s = t + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, s);
      gain.gain.exponentialRampToValueAtTime(0.001, s + 0.16);
      osc.connect(gain).connect(out);
      osc.start(s);
      osc.stop(s + 0.17);
    });
  }

  /** Stealth Smoke Bomb poof + tactical blink whoosh. */
  playSmokeBomb() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + 0.24);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    noise.connect(lp).connect(gain).connect(out);
    noise.start(t);
    noise.stop(t + 0.26);
  }

  /** Dark arcane Cursed Staff swoosh + eerie warlock pulse. */
  playCurseCast(step = 0) {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240 + step * 55, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.16);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  /** Thundering Albion T8 Transport Ox war-horn + stampede rumble! */
  playOxStampede() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    [98, 146.83].forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 1.15, t + 0.35);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  /** Punchy comic impact thud + crack. */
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

  /** Coiled phone-cord throw zip for Alligator Grapple. */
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

  /** Sharp metallic alligator-clip clamp snap. */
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

  /** Iconic 90V AC telecom ring-voltage shock. */
  playShock90v() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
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

  /** DTMF tone + dreamy hold-music chime. */
  playHoldMusicChime() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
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

  /** Dramatic rising overdrive chord for Fúria do SIP Trunk. */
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

  /** Low crunch when hero takes damage. */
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

  /** Digital pop-down when enemy explodes. */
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

  /** NOC outage double-beep when a wave starts. */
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

  /** Crisp click for UI modal buttons. */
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

  /** Mystical golden chime arpeggio when Mestre Fernando appears in the arena. */
  playNpcAppear() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const s = t + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, s);
      gain.gain.setValueAtTime(0.001, s);
      gain.gain.linearRampToValueAtTime(0.18, s + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, s + 0.34);
      osc.connect(gain).connect(out);
      osc.start(s);
      osc.stop(s + 0.36);
    });
  }

  /** Triumphant chord when choosing a Knowledge Upgrade from Mestre Fernando. */
  playUpgradePick() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((freq, idx) => {
      const s = t + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.17, s);
      gain.gain.exponentialRampToValueAtTime(0.001, s + 0.36);
      osc.connect(gain).connect(out);
      osc.start(s);
      osc.stop(s + 0.38);
    });
  }

  /** Signature descending mystical vanish swoosh ("ziiiiiiip") for Mestre Fernando. */
  playNpcVanish() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400, t);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.42);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.46);
  }

  /** Deep resonant brass + chime war-cry for Paulo's Guardião da OLT Ultimate B. */
  playGuardianUlt() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    [130.81, 196, 261.63, 392].forEach((freq, idx) => {
      const s = t + idx * 0.04;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, s);
      gain.gain.setValueAtTime(0.16, s);
      gain.gain.exponentialRampToValueAtTime(0.001, s + 0.58);
      osc.connect(gain).connect(out);
      osc.start(s);
      osc.stop(s + 0.6);
    });
  }

  /** High crystalline spark for critical certification hits. */
  playCritHit() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.exponentialRampToValueAtTime(2100, t + 0.09);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  /** Playful rapid mini-footstep chirps when an Intern Pet sprints off for energy drinks. */
  playPetRun() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;
    [440, 587.33, 783.99].forEach((freq, idx) => {
      const s = t + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, s);
      gain.gain.setValueAtTime(0.14, s);
      gain.gain.exponentialRampToValueAtTime(0.001, s + 0.07);
      osc.connect(gain).connect(out);
      osc.start(s);
      osc.stop(s + 0.08);
    });
  }

  /** Crisp soda-can pop + upbeat energy powerup chime on Intern Pet delivery. */
  playPetDeliver() {
    const h = this._ready();
    if (!h) return;
    const { ctx, out } = h;
    const t = ctx.currentTime;

    // Fizzy carbonated can-open snap
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    noise.connect(hp).connect(nGain).connect(out);
    noise.start(t);
    noise.stop(t + 0.15);

    // Bright ascending energy chime
    [659.25, 880, 1318.5].forEach((freq, idx) => {
      const s = t + 0.06 + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, s);
      gain.gain.exponentialRampToValueAtTime(0.001, s + 0.24);
      osc.connect(gain).connect(out);
      osc.start(s);
      osc.stop(s + 0.26);
    });
  }

  /** Unsubscribe all EventBus listeners. */
  destroy() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
