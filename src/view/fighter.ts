import * as THREE from 'three';
import { SHADOW_TICKS } from '../sim/sim';
import type { Fighter } from '../sim/types';
import { Atlas, depthScale, ground, Sprite } from './atlas';
import { drawing } from './clips';
import type { Street } from './street';

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// which colours each side wears (see atlas.ts)
const LOOK: Record<string, [number, number]> = { darthnox: [0, 1], kries: [3, 4], mathilde: [0, 5], cod1eh: [8, 6], j4jc3: [0, 7], godschalk: [3, 4] };
const FAST = ['lunge', 'dashSlash', 'counter', 'runSlash', 'rising', 'rush', 'swap', 'dive', 'vault', 'vault2', 'launcher', 'launcher2', 'behind', 'headbutt', 'vanish', 'izunadrop'];

export class FighterView {
  private body: Sprite; private mirror: Sprite; private ghosts: Sprite[] = [];
  private from = { x: 0, y: 0, z: 0 }; private to = { x: 0, y: 0, z: 0 };
  private flash = 0; private shake = 0; private trail: { clip: string; i: number; x: number; y: number; face: number; s: number; age: number }[] = []; private lastGhost = 0;
  pos = { x: 0, y: 0, z: 0 };
  private shade: Sprite;
  readonly id: number;
  constructor(private scene: THREE.Scene, a: Atlas, private team: number, f: Fighter) {
    this.id = f.id;
    this.body = new Sprite(a, 100, true); this.mirror = new Sprite(a, 40, true); this.mirror.u.uMirror.value = 1; this.mirror.u.uAlpha.value = 0.62; this.shade = new Sprite(a, 80, true); this.shade.u.uFlash.value = 0.93; this.shade.u.uFlashColor.value.set(0.03, 0.03, 0.09); this.shade.mesh.visible = false; scene.add(this.shade.mesh);
    for (let i = 0; i < 4; i++) { const g = new Sprite(a, 90); g.u.uFlash.value = 0.75; g.u.uFlashColor.value.set(...(team ? [1, 0.25, 0.3] : [0.25, 0.5, 1]) as [number, number, number]); this.ghosts.push(g); }
    for (const s of [this.body, this.mirror, ...this.ghosts]) { s.u.uSwap.value = LOOK[f.char][team]; s.u.uArc.value = f.char === 'mathilde' || f.char === 'j4jc3' || f.char === 'godschalk' ? 2 : 1; scene.add(s.mesh); }
    this.snap(f); this.snap(f);
  }
  snap(f: Fighter) { this.from = this.to; this.to = { x: f.x, y: f.y, z: f.z }; }
  hit(power: number) { this.flash = 1; this.shake = Math.min(1.6, 0.6 + power * 0.5); }
  update(f: Fighter, part: number, dt: number, time: number, street: Street, glow: { x: number; c: THREE.Vector3 } | null, by?: Fighter) {
    const p = this.pos, k = f.freeze > 0 ? 1 : part; p.x = lerp(this.from.x, this.to.x, k); p.y = lerp(this.from.y, this.to.y, k); p.z = lerp(this.from.z, this.to.z, k);
    this.flash = Math.max(0, this.flash - dt * 9); this.shake = Math.max(0, this.shake - dt * 7);
    const [clip, i] = drawing(f, f.t + (f.freeze > 0 ? 0 : part), time), s = depthScale(p.z), gy = ground(p.z), jx = f.freeze > 0 ? Math.sin(time * 130) * this.shake * 2.2 : 0;
    const blink = f.invuln > 1 && (f.state === 'getup' || f.state === 'idle' || f.state === 'walk') ? 0.75 + 0.25 * Math.sin(time * 40) : 1;
    const upside = by?.move === 'izunadrop' && by.t > 9; // carried head down
    if (upside) this.body.set(clip, i, p.x + jx, gy + (p.y + 58) * s, f.face, s, -1); else this.body.set(clip, i, p.x + jx, gy + p.y * s, f.face, s); this.mirror.set(clip, i, p.x + jx, gy - p.y * s * 0.8, f.face, s, -0.8);
    this.body.mesh.renderOrder = 100 + p.z + (f.state === 'move' ? 0.5 : 0); const L = street.lightAt(p.x), u = this.body.u, m = this.mirror.u;
    if (glow && Math.abs(glow.x - p.x) < 190) { const q = 1 - Math.abs(glow.x - p.x) / 190; L.rim.lerp(glow.c, q); L.amb.lerp(glow.c, q * 0.4); L.side = glow.x > p.x ? 1 : -1; }
    u.uRim.value.copy(L.rim); u.uAmb.value.copy(L.amb); u.uRimDir.value.set(0.75 * L.side, 0.6); m.uAmb.value.copy(L.amb); m.uRim.value.copy(L.rim);
    const parry = f.state === 'move' && f.move === 'parry' && f.t < 26; u.uFlash.value = parry ? 0.22 + 0.16 * Math.sin(time * 28) : this.flash * 0.85;
    if (parry) u.uFlashColor.value.set(1, 0.85, 0.4); else u.uFlashColor.value.set(1, 1, 1);
    u.uAlpha.value = blink; m.uTime.value = time;
    // after-images on the fast moves
    const fast = f.freeze <= 0 && (f.state === 'dash' || (f.state === 'move' && FAST.includes(f.move) && f.t < 24) || (f.state === 'roll' && f.t < 12));
    for (const g of this.trail) g.age += dt;
    if (fast && time - this.lastGhost > 0.04) { this.lastGhost = time; this.trail.unshift({ clip, i, x: p.x, y: gy + p.y * s, face: f.face, s, age: 0 }); this.trail.length = Math.min(4, this.trail.length); }
    this.ghosts.forEach((g, n) => { const t = this.trail[n], a = t ? 0.42 - t.age * 2.4 : 0; g.mesh.visible = a > 0; if (t && a > 0) { g.set(t.clip, t.i, t.x, t.y, t.face, t.s); g.u.uAlpha.value = a; } });
    const sh = f.shadow; this.shade.mesh.visible = !!sh;
    if (sh) { const q = depthScale(sh.z), left = SHADOW_TICKS - sh.t, a = Math.min(1, sh.t / 3) * Math.min(1, left / 16); this.shade.set('idle', (time * 6) % 12, sh.x, ground(sh.z), sh.face, q); this.shade.mesh.renderOrder = 99 + sh.z; this.shade.u.uAlpha.value = a * (0.9 + 0.06 * Math.sin(time * 23)); this.shade.u.uRim.value.set(0.5, 0.9, 2.2); this.shade.u.uFlash.value = 0.8; }
    const flicker = (f.char === 'kries' && f.state === 'roll' && f.t > 1 && f.t < 11) || (f.state === 'move' && f.move === 'behind' && f.t > 8 && f.t < 15);
    if (f.summon) { u.uFlash.value = Math.max(u.uFlash.value, 0.34 + 0.08 * Math.sin(time * 9)); u.uFlashColor.value.set(0.75, 0.3, 0.6); } u.uAlpha.value = flicker ? 0.12 : blink; m.uAlpha.value = flicker ? 0.05 : 0.62;
    const gone = f.state === 'dead' && f.t > 75; this.body.mesh.visible = this.mirror.mesh.visible = !gone || Math.floor(time * 14) % 2 === 0 && f.t < 105;
  }
  dispose() { for (const s of [this.body, this.mirror, this.shade, ...this.ghosts]) { this.scene.remove(s.mesh); s.mat.dispose(); } }
}
