import type { GameEvent } from '../sim/types';

// The music is Kries's own track, "Urban Jungle". All sounds are made here from noise and tones, so nothing is borrowed from another game.
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private off = false; private song: GainNode | null = null; private level = 1; private tune = true;
  get muted() { return this.off; }
  set muted(v: boolean) { this.off = v; this.mix(); }
  /** Music on or off, remembered in this browser. */
  get music() { return this.tune; }
  set music(v: boolean) { this.tune = v; try { localStorage.setItem('dod-music-1', v ? '1' : '0'); } catch { /* not remembered */ } this.mix(); if (v) void this.startSong(); }
  /** 1 during a fight, lower in the menus. */
  set mood(v: number) { if (v !== this.level) { this.level = v; this.mix(); } }
  constructor(private track: string) {
    try { this.tune = localStorage.getItem('dod-music-1') !== '0'; } catch { /* on */ }
    document.addEventListener('visibilitychange', () => { if (this.ctx) void (document.hidden ? this.ctx.suspend() : this.ctx.resume()); });
  }
  private mix() { if (this.song && this.ctx) this.song.gain.setTargetAtTime(this.off || !this.tune ? 0 : 0.5 * this.level, this.ctx.currentTime, 0.25); }
  private loading = false;
  /** The song is fetched only when it will be heard; the game goes on without it if that fails. */
  private async startSong() {
    if (this.loading || !this.ctx || !this.tune) return; this.loading = true;
    try {
      const c = this.ctx, r = await fetch(this.track); if (!r.ok) throw new Error(String(r.status));
      const s = c.createBufferSource(); s.buffer = await c.decodeAudioData(await r.arrayBuffer()); s.loop = true;
      this.song = c.createGain(); this.song.gain.value = 0; s.connect(this.song).connect(c.destination); s.start(); this.mix();
    } catch { this.loading = false; }
  }

  /** Browsers only allow sound after a click or key press. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor();
    this.out = c.createGain(); this.out.gain.value = 0.5; this.out.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    void this.startSong();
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
      case 'gun': this.burst(0.05, 1, 'highpass', 2600, 900); this.burst(0.22, 0.9, 'lowpass', 2600 * v, 160); this.tone(0.12, 0.7, 'square', 150 * v, 45); break;
      case 'dry': this.burst(0.03, 0.4, 'highpass', 3800, 3000); break;
      case 'throw': this.burst(0.13, 0.35, 'bandpass', 2200 * v, 5200, 2.2); break;
      case 'whirl': this.burst(1.1, 0.5, 'bandpass', 350, 1500, 1.6); this.tone(0.9, 0.18, 'sine', 90, 210); break;
      case 'bolt': this.burst(0.12, 1, 'highpass', 6000, 1500); this.burst(1, 1, 'lowpass', 2200, 60, 1, 0.03); this.tone(0.9, 0.8, 'sine', 90, 24, 0.03); break;
      case 'fire': this.burst(0.9, 0.7, 'lowpass', 1500, 320, 1.2); this.burst(0.8, 0.25, 'bandpass', 600, 2100, 0.8, 0.05); break;
      case 'beam': this.tone(0.9, 0.22, 'sawtooth', 880, 420); this.tone(0.95, 0.3, 'sine', 160, 90); this.burst(0.9, 0.5, 'bandpass', 3200, 1300, 1.2); break;
      case 'slam': this.tone(0.6, 1, 'sine', 90, 22); this.burst(0.4, 1, 'lowpass', 1300, 80); this.burst(0.5, 0.3, 'bandpass', 2800, 700, 0.7, 0.04); break;
      case 'heal': [523, 659, 784, 1047].forEach((n, i) => this.tone(0.35, 0.16, 'triangle', n, n, i * 0.06)); break;
      case 'rope': this.burst(0.3, 0.4, 'bandpass', 900, 3400, 2); break;
      case 'smoke': this.burst(0.5, 0.7, 'lowpass', 900, 160); this.tone(0.2, 0.4, 'sine', 140, 50); break;
      case 'coin': this.tone(0.5, 0.2, 'triangle', 2350, 2330); this.tone(0.6, 0.12, 'sine', 3520, 3500, 0.02); break;
      case 'whistle': this.tone(0.16, 0.22, 'sine', 1900, 2700); this.tone(0.3, 0.24, 'sine', 2700, 2100, 0.17); break;
      case 'grab': this.burst(0.08, 0.6, 'lowpass', 1200, 300); this.tone(0.1, 0.4, 'triangle', 150, 80); break;
      case 'nomp': this.tone(0.12, 0.12, 'square', 170, 120); break;
      case 'ko': this.tone(0.9, 0.6, 'sine', 120, 28); this.burst(0.7, 0.4, 'lowpass', 1800, 80); break;
    }
  }
}
