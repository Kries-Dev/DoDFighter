import * as THREE from 'three';
import { SHOTS } from '../sim/moves';
import type { GameEvent, Match, Shot } from '../sim/types';
import { Atlas, BLEND, depthScale, ground, quad, Sprite, VERT } from './atlas';

const TEAM = [new THREE.Vector3(0.35, 0.65, 1), new THREE.Vector3(1, 0.42, 0.3)];
// round light, shadow, shock ring, wall cracks
const SHAPE = `uniform float uKind, uK, uSeed; uniform vec3 uC; varying vec2 vUv; varying vec2 vW; float h(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){ vec2 p = vUv * 2. - 1.; float l = length(p); float a = 0., add = 0.; vec3 c = uC;
  if (uKind < .5) { a = pow(max(0., 1. - l), 2.) * uK; add = 1.; }
  else if (uKind < 1.5) { a = smoothstep(1., .35, l) * uK; }
  else if (uKind < 2.5) { float R = 1. - pow(1. - uK, 3.); float w = .10 * (1. - uK); a = smoothstep(w, w * .5, abs(l - R * .85)); vec3 ink = vec3(.03, .03, .08); c = mix(ink, uC * 1.05, smoothstep(w * .62, w * .4, abs(l - R * .85))); a *= smoothstep(1., .7, uK); }
  else { float an = atan(p.y, p.x) / 6.2832 + .5, n = 13., s = floor(an * n), f = fract(an * n) - .5; float len = .45 + .55 * h(s + uSeed); float st = l * 8., j0 = h(floor(st) + s * 3. + uSeed), j1 = h(floor(st) + 1. + s * 3. + uSeed); float jag = (mix(j0, j1, fract(st)) - .5) * .8; float w = (.02 * (1. - l / len) + .006) ; float d = abs(f - jag * smoothstep(0., .3, l)) * l; a = step(l, len) * smoothstep(w, w * .5, d) * step(.05, l); float cr = smoothstep(.02, .0, abs(l - .38 - .06 * h(s + 5.)) ) * step(.35, h(s + 2.)); a = max(a, cr); c = mix(vec3(.02, .02, .05), uC, smoothstep(w * .5, w * .2, d) * .9); a *= uK; }
  gl_FragColor = vec4(c * a, a * (1. - add)); }`;

interface Bit { x: number; y: number; vx: number; vy: number; g: number; floor: number; len: number; wid: number; rot: number; spin: number; life: number; age: number; c: [number, number, number]; aim: boolean }
interface Pop { s: Sprite; age: number; dur: number; x: number; y: number; size: number; on: boolean }
interface Shape { q: THREE.Mesh; m: THREE.ShaderMaterial; age: number; dur: number; from: number; on: boolean }
const BITS = 260;
const BURST = [0, 0, 1, 2, 3, 3, 9, 10, 11]; // the frames with the big black middle would hide the fighters

export class Effects {
  group = new THREE.Group(); shake = 0; zoom = 0;
  private pops: Pop[] = []; private shapes: Shape[] = []; private waves: { s: Sprite; m: Sprite; g: THREE.Mesh }[] = []; private shadows: THREE.Mesh[] = [];
  private bits: Bit[] = []; private inst: THREE.InstancedBufferGeometry; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private emit = 0;
  glow: { x: number; c: THREE.Vector3 } | null = null;

  private odd: { s: Sprite; g: THREE.Mesh }[] = [];
  constructor(private a: Atlas, private k: Atlas) {
    for (let i = 0; i < 14; i++) { const s = new Sprite({ ...a, ppu: 5 }, 400 + i); s.mesh.visible = false; this.group.add(s.mesh); this.pops.push({ s, age: 0, dur: 1, x: 0, y: 0, size: 1, on: false }); }
    for (let i = 0; i < 14; i++) { const q = this.shape(2, 390); q.visible = false; this.shapes.push({ q, m: q.material as THREE.ShaderMaterial, age: 0, dur: 1, from: 1, on: false }); }
    const g = this.inst = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 0, -1, 0, 1, 0, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(BITS * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(BITS * 4), 4); g.setAttribute('iA', this.A); g.setAttribute('iB', this.B); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ ...BLEND, vertexShader: 'attribute vec4 iA, iB; varying vec2 p; varying vec3 c; void main(){ p = position.xy; c = iB.rgb; float s = sin(iA.w), k = cos(iA.w); vec2 q = position.xy * vec2(iA.z, iB.a); q = vec2(q.x * k - q.y * s, q.x * s + q.y * k) + iA.xy; gl_Position = projectionMatrix * viewMatrix * vec4(q, 0., 1.); }',
      fragmentShader: 'varying vec2 p; varying vec3 c; void main(){ float d = abs(p.x) + abs(p.y); vec3 k = mix(vec3(1.), c, smoothstep(.22, .42, d)); k = mix(k, vec3(.03, .02, .08), smoothstep(.7, .78, d)); gl_FragColor = vec4(k, 1.) * smoothstep(1., .92, d); }' });
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 450; this.group.add(q);
  }
  private shape(kind: number, order: number) { const m = new THREE.ShaderMaterial({ ...BLEND, vertexShader: VERT, fragmentShader: SHAPE, uniforms: { uKind: { value: kind }, uK: { value: 1 }, uSeed: { value: 0 }, uC: { value: new THREE.Vector3(1, 1, 1) } } }), q = quad(m, order); this.group.add(q); return q; }
  private pop(x: number, y: number, size: number, dur: number, cool = false) {
    const p = this.pops.find(o => !o.on) ?? this.pops[0]; p.on = true; p.age = 0; p.dur = dur; p.x = x; p.y = y; p.size = size; p.s.mesh.rotation.z = Math.random() * 6.28; p.s.u.uSwap.value = cool ? 2 : 0; p.s.mesh.visible = true;
  }
  private put(kind: number, x: number, y: number, w: number, h: number, dur: number, c: THREE.Vector3) {
    const s = this.shapes.find(o => !o.on) ?? this.shapes[0]; s.on = true; s.age = 0; s.dur = dur; s.from = kind; s.m.uniforms.uKind.value = kind; s.m.uniforms.uC.value.copy(c); s.m.uniforms.uSeed.value = Math.floor(Math.random() * 99); s.q.position.set(x, y, 0); s.q.scale.set(w, h, 1); s.q.visible = true; s.q.renderOrder = kind === 3 ? 60 : 390;
  }
  private spray(n: number, x: number, y: number, floor: number, dir: number, speed: number, c: [number, number, number], len = 9, up = 0.5, g = 520) {
    for (let i = 0; i < n; i++) { if (this.bits.length >= BITS) this.bits.shift(); const a = (Math.random() - 0.5) * 2.6 + (dir < 0 ? Math.PI : 0), v = speed * (0.35 + Math.random() * 0.9); this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + up * speed * 0.6, g, floor, len: len * (0.5 + Math.random()), wid: 1.1 + Math.random() * 1.5, rot: 0, spin: 0, life: 0.25 + Math.random() * 0.35, age: 0, c, aim: true }); }
  }
  reset() { this.bits = []; for (const p of this.pops) { p.on = false; p.s.mesh.visible = false; } for (const s of this.shapes) { s.on = false; s.q.visible = false; } this.shake = this.zoom = 0; }

  event(e: GameEvent, team: number) {
    const s = depthScale(e.z), y = ground(e.z) + e.y * s, f = ground(e.z), foe = TEAM[1 - team] ?? TEAM[0], gold: [number, number, number] = [1, 0.62, 0.12], water: [number, number, number] = [0.55, 0.78, 1];
    switch (e.kind) {
      case 'hit': this.pop(e.x, y, 0.36 + e.power * 0.08, 0.2); this.spray(9, e.x, y, f, e.face, 260, gold); this.shake = Math.max(this.shake, 1.8); break;
      case 'knock': this.pop(e.x, y, 0.58 + e.power * 0.1, 0.3); this.put(2, e.x, y, 150, 150, 0.32, new THREE.Vector3(1, 0.8, 0.4)); this.spray(20, e.x, y, f, e.face, 430, gold, 14); this.shake = Math.max(this.shake, 4.5); this.zoom = 1; break;
      case 'wall': { const edge = e.x < 800 ? 12 : 1588; this.put(3, edge, y + 6, 250, 250, 0.9, new THREE.Vector3(0.85, 0.92, 1)); this.pop(edge, y + 6, 0.8, 0.26); this.put(2, edge, y + 6, 230, 230, 0.4, new THREE.Vector3(0.8, 0.9, 1)); this.spray(34, edge, y, f, e.face, 460, [0.75, 0.78, 0.9], 12, 0.7); this.shake = 9; this.zoom = 1; break; }
      case 'block': this.pop(e.x, y, 0.34, 0.16, true); this.spray(8, e.x, y, f, -e.face, 240, [0.5, 0.75, 1], 7); break;
      case 'break': this.pop(e.x, y, 0.8, 0.28, true); this.put(2, e.x, y, 150, 150, 0.35, foe); this.spray(26, e.x, y, f, e.face, 380, [0.6, 0.8, 1], 12); this.shake = Math.max(this.shake, 4); break;
      case 'parry': this.put(2, e.x, y, 200, 200, 0.4, new THREE.Vector3(1, 0.85, 0.4)); this.pop(e.x, y, 0.5, 0.2); this.spray(22, e.x, y, f, 1, 360, [1, 0.9, 0.5], 12); this.zoom = 1; break;
      case 'cast': this.put(2, e.x, y, 95, 95, 0.3, TEAM[team] ?? TEAM[0]); break;
      case 'thud': this.put(2, e.x, f, 110 * e.power, 32 * e.power, 0.35, new THREE.Vector3(0.45, 0.65, 0.9)); this.splash(e.x, f, 12 * e.power, 190, water); this.shake = Math.max(this.shake, 1.6 * e.power); break;
      case 'land': case 'jump': this.put(2, e.x, f, 62, 18, 0.3, new THREE.Vector3(0.4, 0.6, 0.85)); this.splash(e.x, f, 7, 130, water); break;
      case 'step': this.splash(e.x, f, 4 * e.power, 105, water); break;
      case 'burst': this.shake = Math.max(this.shake, 2.5 + e.power * 2.6); this.zoom = Math.max(this.zoom, e.power * 0.4); this.put(2, e.x, f, 150 * e.power, 44 * e.power, 0.4, TEAM[team] ?? TEAM[0]); this.splash(e.x, f, 12 * e.power, 200 + 60 * e.power, water); break;
      case 'swap': this.put(2, e.x, y, 110, 110, 0.3, new THREE.Vector3(0.3, 0.45, 1)); for (let i = 0; i < 18; i++) this.spray(1, e.x + (Math.random() - 0.5) * 24, y + (Math.random() - 0.5) * 60, f, Math.random() < 0.5 ? -1 : 1, 130, [0.05, 0.05, 0.14], 11, 0.4, 60); break;
      case 'click': this.pop(e.x + e.face * 8, y - 2, 0.12, 0.14, true); break;
      case 'ko': this.pop(e.x, y, 1.15, 0.5); this.put(2, e.x, y, 330, 330, 0.6, new THREE.Vector3(1, 0.7, 0.35)); this.spray(40, e.x, y, f, e.face, 520, gold, 18); this.shake = 9; this.zoom = 1.6; break;
    }
  }
  private splash(x: number, f: number, n: number, v: number, c: [number, number, number]) { for (let i = 0; i < n; i++) { if (this.bits.length >= BITS) this.bits.shift(); const a = 0.35 + Math.random() * 2.4; this.bits.push({ x: x + (Math.random() - 0.5) * 18, y: f, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (0.5 + Math.random() * 0.7), g: 620, floor: f - 1, len: 3 + Math.random() * 3.5, wid: 0.9 + Math.random() * 0.8, rot: 0, spin: 0, life: 0.5, age: 0, c, aim: true }); } }

  sync(m: Match, part: number, time: number, dt: number, at: (id: number) => { x: number; y: number; z: number }) {
    while (this.shadows.length < m.fighters.length) { const q = this.shape(1, 45); (q.material as THREE.ShaderMaterial).uniforms.uC.value.set(0.01, 0.01, 0.03); this.shadows.push(q); }
    this.shadows.forEach((q, i) => { const f = m.fighters[i]; q.visible = !!f && !(f.state === 'dead' && f.t > 75); if (!f) return; const p = at(f.id), k = 1 / (1 + p.y / 90), flat = f.state === 'lie' || f.state === 'dead' ? 1.5 : 1; q.position.set(p.x, ground(p.z) + 1, 0); q.scale.set(66 * k * flat, 15 * k, 1); (q.material as THREE.ShaderMaterial).uniforms.uK.value = 0.75 * k; });
    const waves = m.shots.filter(s => s.kind === 'crescent'), odd = m.shots.filter(s => s.kind !== 'crescent');
    while (this.waves.length < waves.length) { const s = new Sprite({ ...this.a, ppu: 6.4 }, 300), r = new Sprite({ ...this.a, ppu: 6.4 }, 41); r.u.uMirror.value = 1; r.u.uAlpha.value = 0.8; this.group.add(s.mesh, r.mesh); this.waves.push({ s, m: r, g: this.shape(0, 46) }); }
    this.glow = null; this.emit += dt;
    this.waves.forEach((w, i) => {
      const s = waves[i]; w.s.mesh.visible = w.m.mesh.visible = w.g.visible = !!s; if (!s) return;
      const x = s.x - s.vx * (1 - part), k = depthScale(s.z) * Math.min(1, 0.55 + (s.t + part) * 0.12), y = ground(s.z) + 43 * k, c = TEAM[s.team] ?? TEAM[0], fr = (time * 24) % 10;
      w.s.set('wave', fr, x, y + 1.2 * Math.sin(time * 30), s.face, k); w.m.set('wave', fr, x, ground(s.z) - 36 * k, s.face, k, -0.8); w.s.u.uSwap.value = w.m.u.uSwap.value = s.team ? 2 : 0; w.m.u.uTime.value = time; w.s.mesh.renderOrder = 100 + s.z;
      const u = (w.g.material as THREE.ShaderMaterial).uniforms; u.uC.value.copy(c); u.uK.value = 0.62 + 0.1 * Math.sin(time * 37); w.g.position.set(x, ground(s.z) + 12, 0); w.g.scale.set(330, 200, 1); this.glow = { x, c };
      if (this.emit > 0.018) for (let n = 0; n < 2; n++) { if (this.bits.length >= BITS) this.bits.shift(); this.bits.push({ x: x - s.face * (8 + Math.random() * 26), y: y + (Math.random() - 0.5) * 78, vx: -s.face * (30 + Math.random() * 120), vy: (Math.random() - 0.3) * 70, g: -60, floor: -999, len: 3 + Math.random() * 7, wid: 1 + Math.random() * 1.6, rot: 0, spin: 0, life: 0.25 + Math.random() * 0.3, age: 0, c: [c.x * 0.8, c.y * 0.8, c.z], aim: true }); }
    });
    while (this.odd.length < odd.length) { const s = new Sprite({ ...this.k, ppu: 1 }, 300), g = this.shape(0, 46); this.group.add(s.mesh); this.odd.push({ s, g }); }
    this.odd.forEach((o, i) => { const s = odd[i]; o.s.mesh.visible = o.g.visible = !!s; if (s) this.special(o.s, o.g, s, s.t + part, time); });
    if (this.emit > 0.018) this.emit = 0;
  }
  /** Kries: hanging cut, void burst, sphere of cuts, cross cut, rift. t in ticks. */
  private special(p: Sprite, g: THREE.Mesh, s: Shot, t: number, time: number) {
    const K = SHOTS[s.kind], left = K.life - t, d = depthScale(s.z), y = ground(s.z), c = TEAM[s.team] ?? TEAM[0], u = (g.material as THREE.ShaderMaterial).uniforms, wide = K.box[1] - K.box[0], end = Math.max(0, Math.min(1, left / 5));
    let light = end; p.u.uSwap.value = s.team ? 2 : 0; p.mesh.rotation.z = 0; p.mesh.renderOrder = 101 + s.z; p.u.uAlpha.value = 1; p.u.uFlash.value = 0;
    if (s.kind === 'cut') { // a new thin cut every few ticks, each at another angle
      const n = Math.floor(t / 3.5), q = (t / 3.5) % 1, a = [1.15, -0.7, 0.35, 1.9, -0.2, 0.9, -1.2][n % 7], S = (0.165 + 0.025 * (n % 3)) * d; p.set('rift', q < 0.4 ? 13 : 14, s.x, y + 44 * d, s.face, S, q < 0.4 ? 0.8 : 1.6); p.mesh.position.set(s.x, y + (44 + 7 * Math.sin(n * 2.1)) * d, 0); p.mesh.rotation.z = a; p.u.uAlpha.value = Math.min(1, 1.5 - q) * end; light *= 0.6;
    } else if (s.kind.startsWith('burst')) {
      const grow = 0.55 + 0.45 * Math.min(1, t / 4), S = (wide * 1.3) / 640 * d * grow; p.set('surge', Math.min(8, (t / K.life) * 9.4), s.x, y - 8, s.face, S, s.kind === 'burst3' ? 1.05 : 1.12); p.mesh.position.y += 0.43 * 640 * S; p.u.uAlpha.value = end; p.u.uFlash.value = Math.max(0, 0.8 - t * 0.3);
    } else if (s.kind === 'sphere') {
      const on = Math.min(1, t / 3), closing = K.last ? Math.max(0, t - K.last.at) : 0, S = (wide * 1.12) / 470 * d * on * (closing ? Math.max(0.05, 1 + Math.min(closing, 2) * 0.12 - Math.max(0, closing - 2) * 0.24) : 1); p.set('sphere', (t * 0.8) % 11, s.x, y + 50 * d, s.face, S); p.u.uFlash.value = closing > 0 && closing < 2 ? 0.8 : 0;
    } else if (s.kind === 'cross') { p.set('cross', Math.min(8, t * 0.6), s.x, y + 46 * d, s.face, (wide * 1.35) / 563 * d * (0.8 + 0.2 * Math.min(1, t / 2))); p.u.uFlash.value = Math.max(0, 0.7 - t * 0.35);
    } else { // rift: a hairline first, then it tears open
      const from = K.from ?? 0, f = t < from ? 14 : t < from + 9 ? (t - from) * 1.1 : Math.min(14, 10 + (t - from - 9) * 0.6); p.set('rift', f, s.x, y + 36 * d, s.face, (wide * 1.1) / 666 * d, t < from ? 1 : 1.35); if (t < from) light = 0.3;
    }
    u.uC.value.copy(c).multiplyScalar(0.9); u.uK.value = 0.6 * light; g.position.set(s.x, y + 14, 0); g.scale.set(wide * 2.1 + 90, 170, 1); if (light > 0.3) this.glow = { x: s.x, c };
    if (this.emit > 0.018 && t > (K.from ?? 0)) for (let n = 0; n < (s.kind === 'burst3' ? 3 : 1); n++) { if (this.bits.length >= BITS) this.bits.shift(); this.bits.push({ x: s.x + (Math.random() - 0.5) * wide, y: y + Math.random() * 60, vx: (Math.random() - 0.5) * 90, vy: 60 + Math.random() * 190, g: 60, floor: y - 2, len: 3 + Math.random() * 8, wid: 1 + Math.random() * 1.8, rot: 0, spin: 0, life: 0.3 + Math.random() * 0.3, age: 0, c: Math.random() < 0.5 ? [0.04, 0.04, 0.12] : [c.x, c.y, c.z], aim: true }); }
  }
  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * (this.shake * 5 + 4)); this.zoom = Math.max(0, this.zoom - dt * 2.6);
    for (const p of this.pops) if (p.on) { p.age += dt; const k = p.age / p.dur; if (k >= 1) { p.on = false; p.s.mesh.visible = false; continue; } const size = p.size * (0.55 + 0.6 * Math.min(1, k * 4)); p.s.set('burst', BURST[Math.min(8, Math.floor(k * 9))], p.x, p.y, 1, size); p.s.u.uAlpha.value = Math.min(1, (1 - k) * 3); }
    for (const s of this.shapes) if (s.on) { s.age += dt; const k = s.age / s.dur; if (k >= 1) { s.on = false; s.q.visible = false; } else s.m.uniforms.uK.value = s.from === 3 ? Math.min(1, (1 - k) * 2) : k; }
    this.bits = this.bits.filter(b => (b.age += dt) < b.life); let n = 0;
    for (const b of this.bits) { b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y < b.floor) { b.y = b.floor; b.vy *= -0.3; b.vx *= 0.5; } const k = 1 - b.age / b.life; this.A.setXYZW(n, b.x, b.y, b.len * (0.4 + 0.6 * k), Math.atan2(b.vy, b.vx)); this.B.setXYZW(n, b.c[0], b.c[1], b.c[2], b.wid * k); n++; }
    this.inst.instanceCount = n; this.A.needsUpdate = this.B.needsUpdate = true;
  }
}
