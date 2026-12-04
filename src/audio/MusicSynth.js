/**
 * @file MusicSynth.js
 * @description Procedural Web Audio step-sequencer soundtrack.
 * Plays an energetic synth-rock NOC action loop during combat, and dynamically
 * morphs into a comical cheesy elevator "Hold Music" bossa/chime progression
 * whenever Cledenir's Hold Music aura is active!
 */

/** Minor pentatonic / synth-rock bass & lead pattern (MIDI note numbers) */
const ACTION_BASS = [40, 40, 43, 40, 45, 45, 43, 38];
const ACTION_LEAD = [64, 0, 67, 71, 72, 0, 71, 67];

/** Cheesy elevator bossa/URA hold music chords (MIDI notes) */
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
 * Lightweight procedural step sequencer for adaptive combat/hold music.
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
    /** @type {boolean} */
    this.holdMode = false;
    /** @type {number} */
    this.stepIndex = 0;
    /** @type {number | null} */
    this.timerId = null;

    this._unsubs = [
      this.eventBus.on('music:holdMode', (p) => {
        this.holdMode = Boolean(p?.active);
      })
    ];
  }

  /**
   * Start or resume the procedural soundtrack loop.
   */
  start() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this._scheduleLoop();
  }

  /**
   * Stop the soundtrack loop cleanly.
   */
  stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  /**
   * Drive a 16th-note / 8th-note interval timer that schedules short self-stopping notes.
   */
  _scheduleLoop() {
    if (this.timerId !== null) clearInterval(this.timerId);
    // 145 BPM eighth-note grid (~206ms per step)
    this.timerId = setInterval(() => {
      if (!this.isPlaying) return;
      const ctx = this.engine.ctx;
      if (!ctx || ctx.state !== 'running' || !this.engine.musicGain) return;

      const idx = this.stepIndex % 8;
      this.stepIndex += 1;

      if (this.holdMode) {
        this._playHoldStep(ctx, this.engine.musicGain, idx);
      } else {
        this._playActionStep(ctx, this.engine.musicGain, idx);
      }
    }, 205);
  }

  /**
   * Synthesize one step of driving NOC synth-rock groove.
   * @param {AudioContext} ctx - Active audio context.
   * @param {GainNode} out - Music gain bus.
   * @param {number} idx - Step index 0..7.
   */
  _playActionStep(ctx, out, idx) {
    const t = ctx.currentTime;
    const bassMidi = ACTION_BASS[idx];
    if (bassMidi > 0) {
      this._triggerTone(ctx, out, midiToHz(bassMidi), 'sawtooth', t, 0.16, 0.14, 480);
    }

    const leadMidi = ACTION_LEAD[idx];
    if (leadMidi > 0) {
      this._triggerTone(ctx, out, midiToHz(leadMidi), 'square', t, 0.12, 0.06, 1600);
    }
  }

  /**
   * Synthesize one step of comical elevator "Hold Music" chimes.
   * @param {AudioContext} ctx - Active audio context.
   * @param {GainNode} out - Music gain bus.
   * @param {number} idx - Step index 0..7.
   */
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

  /**
   * Play a single filtered oscillator note with clean attack/release envelope.
   * @param {AudioContext} ctx - AudioContext.
   * @param {GainNode} out - Output bus.
   * @param {number} freq - Note frequency in Hz.
   * @param {OscillatorType} type - Oscillator waveform.
   * @param {number} start - Start timestamp.
   * @param {number} duration - Note duration in seconds.
   * @param {number} volume - Peak gain.
   * @param {number} cutoff - Lowpass cutoff frequency in Hz.
   */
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

  /**
   * Clean up timers and EventBus subscriptions.
   */
  destroy() {
    this.stop();
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
  }
}
