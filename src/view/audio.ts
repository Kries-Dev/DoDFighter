import type { GameEvent } from '../sim/types';

// All sounds are made here from noise and tones, so nothing is borrowed from another game.
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  muted = false;

  /** Browsers only allow sound after a click or key press. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor();
    this.out = c.createGain(); this.out.gain.value = 0.5; this.out.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  private burst(dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, q = 1, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.5, dur + 0.05);
  }
  private tone(dur: number, vol: number, type: OscillatorType, f0: number, f1: number, delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }

  thunder() { if (!this.ctx || this.muted) return; const d = 0.5 + Math.random(); this.burst(2.6, 0.3, 'lowpass', 420, 50, 1, d); this.tone(2.2, 0.22, 'sine', 60, 26, d + 0.1); }

  play(e: GameEvent) {
    if (!this.ctx || this.muted) return;
    const v = 0.94 + Math.random() * 0.12;
    switch (e.kind) {
      case 'swing': this.burst(0.16, 0.32, 'bandpass', 900 * v, 3200 * v, 1.6); break;
      case 'hit': this.burst(0.1, 0.8, 'lowpass', 2600, 300); this.tone(0.12, 0.5, 'triangle', 190 * v, 60); this.burst(0.06, 0.25, 'highpass', 5000, 7000); break;
      case 'knock': this.burst(0.18, 1, 'lowpass', 3200, 200); this.tone(0.24, 0.8, 'sine', 170 * v, 38); this.burst(0.12, 0.35, 'highpass', 4200, 8000); break;
      case 'wall': this.tone(0.45, 1, 'sine', 110 * v, 26); this.burst(0.3, 1, 'lowpass', 1500, 90); this.burst(0.5, 0.35, 'bandpass', 2400, 500, 0.7, 0.05); break;
      case 'draw': this.burst(0.16, 0.35, 'highpass', 3200, 7800); this.tone(0.3, 0.1, 'triangle', 2300, 3600); break;
      case 'click': this.burst(0.035, 0.5, 'highpass', 4200, 2600); this.tone(0.09, 0.22, 'triangle', 1650, 1400, 0.01); break;
      case 'burst': this.tone(0.9, 1, 'sine', 95, 24); this.burst(0.7, 0.9, 'lowpass', 1100 + e.power * 500, 70); this.tone(0.5, 0.22, 'sawtooth', 160, 45); break;
      case 'tear': this.burst(0.5, 0.45, 'bandpass', 900, 5200, 1.4); this.tone(0.5, 0.25, 'sine', 70, 40); break;
      case 'swap': this.burst(0.28, 0.5, 'bandpass', 2600, 300, 1.2); this.tone(0.25, 0.3, 'sine', 210, 60); break;
      case 'block': this.tone(0.14, 0.22, 'square', 1500 * v, 1100); this.tone(0.2, 0.18, 'triangle', 2700 * v, 2400); this.burst(0.05, 0.4, 'highpass', 3000, 6000); break;
      case 'break': this.burst(0.35, 0.7, 'bandpass', 3800, 700, 0.8); this.tone(0.3, 0.3, 'square', 900, 120); break;
      case 'parry': this.tone(0.5, 0.35, 'triangle', 1800, 1750); this.tone(0.6, 0.25, 'sine', 2700, 2650); this.burst(0.08, 0.5, 'highpass', 5000, 9000); break;
      case 'cast': this.tone(0.3, 0.18, 'sawtooth', 220, 880); this.burst(0.35, 0.28, 'bandpass', 500, 2600, 2); break;
      case 'thud': this.tone(0.18, 0.7 * Math.min(1, e.power), 'sine', 95, 34); this.burst(0.12, 0.35, 'lowpass', 700, 120); break;
      case 'jump': this.burst(0.1, 0.12, 'bandpass', 500, 1300, 1); break;
      case 'land': case 'step': this.burst(0.05, 0.14, 'lowpass', 700, 200); break;
      case 'nomp': this.tone(0.12, 0.12, 'square', 170, 120); break;
      case 'ko': this.tone(0.9, 0.6, 'sine', 120, 28); this.burst(0.7, 0.4, 'lowpass', 1800, 80); break;
    }
  }
}
