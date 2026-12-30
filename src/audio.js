// ============================================================================
// AETHERCRAFT — Procedural Web Audio Synthesizer (Zero External Audio Files)
// Material Footsteps, Mining/Shatter, Placing, Crafting, Explosion, Ambient Music
// ============================================================================

import { MAT } from './constants.js';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.55;
    this.musicEnabled = true;
    this.noiseBuf = null;
    this._musicTimer = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);

      // Shared white noise buffer for crunch/footsteps/water/explosions
      const len = this.ctx.sampleRate * 1.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  _playNoise({ dur = 0.12, freq = 800, q = 1.2, type = 'bandpass', gain = 0.25, pitchEnd = null }) {
    if (!this.ctx || !this.noiseBuf || this.volume <= 0.005) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(freq, now);
    if (pitchEnd) filt.frequency.exponentialRampToValueAtTime(Math.max(40, pitchEnd), now + dur);
    filt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt).connect(g).connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  _playTone({ freq = 320, freqEnd = null, dur = 0.16, type = 'triangle', gain = 0.18, attack = 0.005 }) {
    if (!this.ctx || this.volume <= 0.005) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g).connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  playStep(mat = MAT.GRASS) {
    const jitter = 0.88 + Math.random() * 0.24;
    if (mat === MAT.STONE || mat === MAT.METAL) {
      this._playNoise({ dur: 0.06, freq: 1100 * jitter, q: 2.2, gain: 0.11 });
      this._playTone({ freq: 150 * jitter, freqEnd: 75, dur: 0.05, gain: 0.08 });
    } else if (mat === MAT.WOOD) {
      this._playTone({ freq: 190 * jitter, freqEnd: 95, dur: 0.07, type: 'triangle', gain: 0.12 });
      this._playNoise({ dur: 0.05, freq: 650 * jitter, q: 1.5, gain: 0.08 });
    } else if (mat === MAT.WATER) {
      this._playNoise({ dur: 0.14, freq: 520 * jitter, pitchEnd: 1200, q: 1.4, gain: 0.14 });
    } else if (mat === MAT.SAND || mat === MAT.SNOW) {
      this._playNoise({ dur: 0.09, freq: 2100 * jitter, q: 0.9, gain: 0.09 });
    } else {
      this._playNoise({ dur: 0.08, freq: 720 * jitter, q: 1.2, gain: 0.10 });
    }
  }

  playHit(mat = MAT.STONE) {
    const j = 0.9 + Math.random() * 0.22;
    if (mat === MAT.STONE || mat === MAT.METAL) {
      this._playTone({ freq: 420 * j, freqEnd: 180, dur: 0.06, type: 'square', gain: 0.07 });
      this._playNoise({ dur: 0.07, freq: 1500 * j, q: 2.4, gain: 0.12 });
    } else if (mat === MAT.WOOD) {
      this._playTone({ freq: 240 * j, freqEnd: 110, dur: 0.08, type: 'triangle', gain: 0.14 });
    } else if (mat === MAT.GLASS) {
      this._playTone({ freq: 2200 * j, freqEnd: 1600, dur: 0.08, type: 'sine', gain: 0.09 });
    } else {
      this._playNoise({ dur: 0.08, freq: 850 * j, q: 1.3, gain: 0.14 });
    }
  }

  playBreak(mat = MAT.STONE) {
    const j = 0.88 + Math.random() * 0.25;
    if (mat === MAT.GLASS) {
      this._playTone({ freq: 2400 * j, freqEnd: 980, dur: 0.16, type: 'sine', gain: 0.16 });
      this._playNoise({ dur: 0.15, freq: 3400, q: 1.8, gain: 0.18 });
    } else if (mat === MAT.STONE || mat === MAT.METAL) {
      this._playTone({ freq: 190 * j, freqEnd: 65, dur: 0.14, type: 'sawtooth', gain: 0.13 });
      this._playNoise({ dur: 0.16, freq: 1200 * j, pitchEnd: 380, q: 1.4, gain: 0.24 });
    } else if (mat === MAT.WOOD) {
      this._playTone({ freq: 260 * j, freqEnd: 95, dur: 0.14, type: 'triangle', gain: 0.20 });
      this._playNoise({ dur: 0.11, freq: 720 * j, q: 1.6, gain: 0.16 });
    } else {
      this._playNoise({ dur: 0.14, freq: 640 * j, pitchEnd: 240, q: 1.1, gain: 0.22 });
    }
  }

  playPlace(mat = MAT.WOOD) {
    const j = 0.92 + Math.random() * 0.16;
    const baseF = mat === MAT.STONE || mat === MAT.METAL ? 210 : mat === MAT.GLASS ? 880 : 165;
    this._playTone({ freq: baseF * j, freqEnd: baseF * 0.65, dur: 0.09, type: 'triangle', gain: 0.18 });
    this._playNoise({ dur: 0.06, freq: 900 * j, q: 1.5, gain: 0.10 });
  }

  playCraft() {
    this._playTone({ freq: 523.25, dur: 0.14, type: 'sine', gain: 0.16 });
    setTimeout(() => this._playTone({ freq: 659.25, dur: 0.16, type: 'sine', gain: 0.16 }), 65);
    setTimeout(() => this._playTone({ freq: 783.99, dur: 0.24, type: 'triangle', gain: 0.14 }), 130);
  }

  playEat() {
    this._playNoise({ dur: 0.10, freq: 1100, q: 1.4, gain: 0.16 });
    setTimeout(() => this._playNoise({ dur: 0.10, freq: 920, q: 1.4, gain: 0.15 }), 90);
  }

  playExplosion() {
    this._playTone({ freq: 110, freqEnd: 28, dur: 0.72, type: 'sawtooth', gain: 0.38 });
    this._playNoise({ dur: 0.95, freq: 540, pitchEnd: 85, type: 'lowpass', q: 0.8, gain: 0.45 });
  }

  playDoor() {
    this._playTone({ freq: 170, freqEnd: 245, dur: 0.13, type: 'triangle', gain: 0.15 });
  }

  playHurt() {
    this._playTone({ freq: 175, freqEnd: 78, dur: 0.18, type: 'sawtooth', gain: 0.18 });
  }

  playAttack() {
    const j = 0.9 + Math.random() * 0.2;
    this._playNoise({ dur: 0.08, freq: 1900 * j, pitchEnd: 520, q: 1.4, gain: 0.19 });
    this._playTone({ freq: 290 * j, freqEnd: 115, dur: 0.09, type: 'triangle', gain: 0.2 });
  }

  playBowDraw() {
    // Subtle taut bowstring pull & wooden limb flex
    this._playNoise({ dur: 0.18, freq: 520, pitchEnd: 1080, q: 2.6, gain: 0.075 });
    this._playTone({ freq: 145, freqEnd: 235, dur: 0.19, type: 'triangle', gain: 0.055, attack: 0.025 });
  }

  playBowRelease(charge = 1.0, isCrit = false) {
    const c = Math.max(0.15, Math.min(1.0, charge));
    const baseFreq = 185 + c * 215;
    // Crisp bowstring twang + arrow whoosh scaled by draw charge
    this._playTone({ freq: baseFreq, freqEnd: baseFreq * 0.44, dur: 0.14 + c * 0.07, type: 'triangle', gain: 0.14 + c * 0.08, attack: 0.004 });
    this._playNoise({ dur: 0.09 + c * 0.06, freq: 1400 + c * 1500, pitchEnd: 480, q: 1.5, gain: 0.12 + c * 0.09 });
    if (isCrit) {
      this._playTone({ freq: 740, freqEnd: 1120, dur: 0.13, type: 'sine', gain: 0.085, attack: 0.005 });
    }
  }

  playMobHurt(hostile = false) {
    const j = 0.88 + Math.random() * 0.24;
    if (hostile) {
      this._playTone({ freq: 145 * j, freqEnd: 72, dur: 0.17, type: 'sawtooth', gain: 0.16 });
      this._playNoise({ dur: 0.10, freq: 620 * j, q: 1.8, gain: 0.14 });
    } else {
      this._playTone({ freq: 340 * j, freqEnd: 185, dur: 0.15, type: 'triangle', gain: 0.15 });
    }
  }

  playMobDefeat() {
    this._playTone({ freq: 440, freqEnd: 660, dur: 0.12, type: 'sine', gain: 0.15 });
    setTimeout(() => this._playTone({ freq: 659.25, freqEnd: 880, dur: 0.18, type: 'triangle', gain: 0.14 }), 70);
  }

  playSonarPing(found = true) {
    if (found) {
      this._playTone({ freq: 987.77, freqEnd: 1480, dur: 0.22, type: 'sine', gain: 0.16 });
      setTimeout(() => this._playTone({ freq: 1480, dur: 0.36, type: 'sine', gain: 0.12 }), 110);
    } else {
      this._playTone({ freq: 280, freqEnd: 180, dur: 0.22, type: 'sine', gain: 0.12 });
    }
  }

  playBounce() {
    this._playTone({ freq: 140, freqEnd: 460, dur: 0.22, type: 'sine', gain: 0.22 });
  }

  playNote(pitchIdx = 0) {
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
    const freq = scale[((pitchIdx % scale.length) + scale.length) % scale.length];
    this._playTone({ freq, dur: 0.38, type: 'triangle', gain: 0.2, attack: 0.008 });
    this._playTone({ freq: freq * 2, dur: 0.22, type: 'sine', gain: 0.07, attack: 0.008 });
  }

  playJukeboxMelody() {
    const notes = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25];
    notes.forEach((f, i) => {
      setTimeout(() => {
        this._playTone({ freq: f, dur: 0.28, type: 'triangle', gain: 0.14, attack: 0.01 });
        this._playTone({ freq: f * 0.5, dur: 0.26, type: 'sine', gain: 0.07, attack: 0.02 });
      }, i * 165);
    });
  }

  playDiscovery() {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((f, i) => {
      setTimeout(() => this._playTone({ freq: f, dur: 0.45, type: 'sine', gain: 0.09, attack: 0.03 }), i * 110);
    });
  }

  // Gentle serene console-style ambient piano/pad notes
  tickAmbientMusic(dt, dayFactor) {
    if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
    this._musicTimer -= dt;
    if (this._musicTimer > 0) return;
    this._musicTimer = 2.6 + Math.random() * 4.2;

    // Peaceful pentatonic / Lydian scale (warm major by day, contemplative minor by night)
    const dayScale = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
    const nightScale = [220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 493.88];
    const scale = dayFactor > 0.35 ? dayScale : nightScale;
    const freq = scale[(Math.random() * scale.length) | 0];
    this._playTone({ freq, dur: 2.8, type: 'sine', gain: 0.042, attack: 0.18 });
    if (Math.random() > 0.45) {
      const harmony = scale[(Math.random() * scale.length) | 0] * 0.5;
      this._playTone({ freq: harmony, dur: 3.4, type: 'triangle', gain: 0.025, attack: 0.35 });
    }
  }
}
