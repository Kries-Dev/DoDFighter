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

// shot: page with its drawings, clip, light it throws on the street
const HERO: Record<string, [page: string, clip: string, light: [number, number, number] | null]> = {
  pole: ['mfx', 'staff', null], staff: ['mfx', 'staff', null], tornado: ['mfx', 'tornado', [1, 0.25, 0.4]], bolt: ['mfx', 'bolt', [0.75, 0.45, 1]], flame: ['mfx', 'fire', [1, 0.5, 0.15]], guard: ['mfx', 'guard', null], quake: ['mfx', '', null],
  star: ['gfx', 'star', null], kunai: ['gfx', 'kunai', null], smoke: ['gfx', 'smoke', null], rope: ['gfx', 'kunai', null], bullet: ['gfx', '', null], beam: ['gfx', '', [1, 0.75, 0.25]], skull: ['gfx', 'skull', [0.45, 0.95, 0.25]], angel: ['gfx', 'angel', [1, 0.85, 0.4]], coin: ['gfx', 'coin', null], safe: ['gfx', 'safe', null],
};

export class Effects {
  group = new THREE.Group(); shake = 0; zoom = 0;
  private pops: Pop[] = []; private shapes: Shape[] = []; private waves: { s: Sprite; m: Sprite; g: THREE.Mesh }[] = []; private shadows: THREE.Mesh[] = [];
  private bits: Bit[] = []; private inst: THREE.InstancedBufferGeometry; private A: THREE.InstancedBufferAttribute; private B: THREE.InstancedBufferAttribute; private emit = 0;
  glow: { x: number; c: THREE.Vector3 } | null = null;

  private odd: { s: Sprite; g: THREE.Mesh }[] = []; private tiles: Sprite[] = []; private lines: THREE.Mesh[] = []; private tile = 0; private line = 0;
  /** Drawings that only some fighters need; filled in when they join. */
  art: Record<string, Atlas> = {};
  private dark: Atlas;
  constructor(private a: Atlas, k: Atlas) {
    this.dark = { ...k, ppu: 1 };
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
      case 'gun': this.pop(e.x + e.face * 6, ground(e.z) + 69 * s, 0.17, 0.1); this.spray(3, e.x - e.face * 30, ground(e.z) + 68 * s, f, -e.face, 110, gold, 4, 1.4); this.glowFor(e.x, 0.08, [1, 0.8, 0.45]); break;
      case 'bolt': this.shake = 7; this.zoom = 1; this.put(2, e.x, f, 260, 76, 0.45, new THREE.Vector3(0.75, 0.45, 1)); this.spray(26, e.x, f + 8, f, 1, 420, [0.75, 0.5, 1], 13, 1.2); this.spray(14, e.x, f + 8, f, -1, 420, [1, 0.9, 0.6], 11, 1.2); break;
      case 'beam': this.shake = Math.max(this.shake, 4); this.put(2, e.x + e.face * 14, ground(e.z) + 68 * s, 120, 120, 0.3, new THREE.Vector3(1, 0.8, 0.3)); break;
      case 'slam': { const q = e.power < 1 ? 0.5 : 1, n = Math.round(12 * q); // the hammer's shock is half the size of a real fall
        this.shake = Math.max(this.shake, q < 1 ? 5 : 8); this.zoom = Math.max(this.zoom, 0.8 * q); this.put(3, e.x, f, 230 * q, 74 * q, 0.8, new THREE.Vector3(0.7, 0.75, 0.9)); this.put(2, e.x, f, 280 * q, 82 * q, 0.42, new THREE.Vector3(0.6, 0.75, 1)); this.splash(e.x, f, 26 * q, 300 * q, water);
        this.spray(n, e.x, f + 4, f, 1, 300 * q, [0.35, 0.36, 0.44], 8, 1.3); this.spray(n, e.x, f + 4, f, -1, 300 * q, [0.35, 0.36, 0.44], 8, 1.3); break; }
      case 'heal': for (let i = 0; i < 22; i++) this.spray(1, e.x + (Math.random() - 0.5) * 50, f + Math.random() * 60, -999, 1, 26, i % 3 ? [0.35, 1, 0.5] : [1, 0.9, 0.4], 7, 6, -90); this.put(2, e.x, y, 110, 110, 0.45, new THREE.Vector3(0.45, 1, 0.55)); break;
      case 'smoke': for (let i = 0; i < 16; i++) this.spray(1, e.x + (Math.random() - 0.5) * 60, y, f, i % 2 ? 1 : -1, 150, [0.24, 0.22, 0.32], 12, 0.7, 40); break;
      case 'coin': this.pop(e.x, ground(e.z) + 60 * s, 0.1, 0.16); this.spray(6, e.x, ground(e.z) + 58 * s, f, e.face, 140, gold, 5); break;
      case 'grab': this.pop(e.x, y, 0.26, 0.14, true); break;
      case 'whistle': this.put(2, e.x + e.face * 14, ground(e.z) + 50 * s, 60, 60, 0.25, new THREE.Vector3(1, 1, 1)); break;
      case 'ko': this.pop(e.x, y, 1.15, 0.5); this.put(2, e.x, y, 330, 330, 0.6, new THREE.Vector3(1, 0.7, 0.35)); this.spray(40, e.x, y, f, e.face, 520, gold, 18); this.shake = 9; this.zoom = 1.6; break;
    }
  }
  private flash: { x: number; until: number; c: THREE.Vector3 } | null = null; private now = 0;
  private glowFor(x: number, dur: number, c: [number, number, number]) { this.flash = { x, until: this.now + dur, c: new THREE.Vector3(...c) }; }
  /** A straight line between two points: rope, or the track of a bullet. */
  private stretch(x0: number, y0: number, x1: number, y1: number, wide: number, order: number, bullet: boolean) {
    let q = this.lines[this.line++];
    if (!q) { q = quad(new THREE.ShaderMaterial({ ...BLEND, vertexShader: VERT, uniforms: { uHot: { value: 0 }, uLen: { value: 1 } }, fragmentShader: `uniform float uHot, uLen; varying vec2 vUv; void main(){ float d = abs(vUv.y * 2. - 1.); vec4 c;
      if (uHot > .5) { float a = pow(vUv.x, 1.6) * smoothstep(1., .2, d); c = vec4(mix(vec3(1., .62, .15), vec3(1., 1., .9), smoothstep(.55, .1, d)) * a, a * .5); }
      else { float t = fract(vUv.x * uLen / 5. + d * .3); vec3 k = mix(vec3(.45, .30, .17), vec3(.80, .62, .38), step(.5, t)); c = vec4(mix(k, vec3(.05, .03, .05), smoothstep(.55, .7, d)), 1.); }
      gl_FragColor = c; }` }), order); this.group.add(q); this.lines.push(q); }
    const m = q.material as THREE.ShaderMaterial, l = Math.hypot(x1 - x0, y1 - y0); m.uniforms.uHot.value = bullet ? 1 : 0; m.uniforms.uLen.value = l; q.visible = l > 1; q.renderOrder = order; q.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); q.scale.set(l, wide, 1); q.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  }
  private splash(x: number, f: number, n: number, v: number, c: [number, number, number]) { for (let i = 0; i < n; i++) { if (this.bits.length >= BITS) this.bits.shift(); const a = 0.35 + Math.random() * 2.4; this.bits.push({ x: x + (Math.random() - 0.5) * 18, y: f, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (0.5 + Math.random() * 0.7), g: 620, floor: f - 1, len: 3 + Math.random() * 3.5, wid: 0.9 + Math.random() * 0.8, rot: 0, spin: 0, life: 0.5, age: 0, c, aim: true }); } }

  sync(m: Match, part: number, time: number, dt: number, at: (id: number) => { x: number; y: number; z: number }) {
    this.now = time; this.tile = this.line = 0;
    for (const f of m.fighters) if (f.hold && f.move === 'reel') { const a = at(f.id), b = at(f.hold); this.stretch(a.x + f.face * 30, ground(a.z) + 58, b.x, ground(b.z) + 48, 3.4, 99.5 + Math.max(a.z, b.z), false); }
    while (this.shadows.length < m.fighters.length) { const q = this.shape(1, 45); (q.material as THREE.ShaderMaterial).uniforms.uC.value.set(0.01, 0.01, 0.03); this.shadows.push(q); }
    this.shadows.forEach((q, i) => { const f = m.fighters[i]; q.visible = !!f && !(f.state === 'dead' && f.t > 75); if (!f) return; const p = at(f.id), k = 1 / (1 + p.y / 90), flat = f.state === 'lie' || f.state === 'dead' ? 1.5 : 1; q.position.set(p.x, ground(p.z) + 1, 0); q.scale.set(66 * k * flat, 15 * k, 1); (q.material as THREE.ShaderMaterial).uniforms.uK.value = 0.75 * k; });
    const waves = m.shots.filter(s => s.kind === 'crescent'), odd = m.shots.filter(s => s.kind !== 'crescent');
    while (this.waves.length < waves.length) { const s = new Sprite({ ...this.a, ppu: 6.4 }, 300), r = new Sprite({ ...this.a, ppu: 6.4 }, 41); r.u.uMirror.value = 1; r.u.uAlpha.value = 0.8; this.group.add(s.mesh, r.mesh); this.waves.push({ s, m: r, g: this.shape(0, 46) }); }
    this.glow = null; this.emit += dt;
    // sparks gather at the muzzle before the beam and the skulls, so the other side sees them coming
    for (const f of m.fighters) if (f.state === 'move' && (f.move === 'laser' || f.move === 'chasers') && f.t < 24 && this.emit > 0.018) {
      const p = at(f.id), d = depthScale(p.z), x = p.x + f.face * 44, y = ground(p.z) + 69 * d, k = f.t / 24, green = f.move === 'chasers';
      if (Math.random() < 0.7) this.pop(x, y, 0.05 + 0.13 * k, 0.07); this.put(2, x, y, 14 + 60 * (1 - (f.t % 8) / 8), 14 + 60 * (1 - (f.t % 8) / 8), 0.08, new THREE.Vector3(...(green ? [0.4, 1, 0.25] : [1, 0.8, 0.3]) as [number, number, number]));
      this.spray(1, x, y, ground(p.z), Math.random() < 0.5 ? 1 : -1, 60 + 90 * k, green ? [0.4, 1, 0.25] : [1, 0.8, 0.3], 5); this.glow = { x, c: green ? new THREE.Vector3(0.4, 1, 0.25) : new THREE.Vector3(1, 0.8, 0.3) };
    }
    this.waves.forEach((w, i) => {
      const s = waves[i]; w.s.mesh.visible = w.m.mesh.visible = w.g.visible = !!s; if (!s) return;
      const x = s.x - s.vx * (1 - part), k = depthScale(s.z) * Math.min(1, 0.55 + (s.t + part) * 0.12), y = ground(s.z) + 43 * k, c = TEAM[s.team] ?? TEAM[0], fr = (time * 24) % 10;
      w.s.set('wave', fr, x, y + 1.2 * Math.sin(time * 30), s.face, k); w.m.set('wave', fr, x, ground(s.z) - 36 * k, s.face, k, -0.8); w.s.u.uSwap.value = w.m.u.uSwap.value = s.team ? 2 : 0; w.m.u.uTime.value = time; w.s.mesh.renderOrder = 100 + s.z;
      const u = (w.g.material as THREE.ShaderMaterial).uniforms; u.uC.value.copy(c); u.uK.value = 0.62 + 0.1 * Math.sin(time * 37); w.g.position.set(x, ground(s.z) + 12, 0); w.g.scale.set(330, 200, 1); this.glow = { x, c };
      if (this.emit > 0.018) for (let n = 0; n < 2; n++) { if (this.bits.length >= BITS) this.bits.shift(); this.bits.push({ x: x - s.face * (8 + Math.random() * 26), y: y + (Math.random() - 0.5) * 78, vx: -s.face * (30 + Math.random() * 120), vy: (Math.random() - 0.3) * 70, g: -60, floor: -999, len: 3 + Math.random() * 7, wid: 1 + Math.random() * 1.6, rot: 0, spin: 0, life: 0.25 + Math.random() * 0.3, age: 0, c: [c.x * 0.8, c.y * 0.8, c.z], aim: true }); }
    });
    while (this.odd.length < odd.length) { const s = new Sprite(this.dark, 300), g = this.shape(0, 46); this.group.add(s.mesh); this.odd.push({ s, g }); }
    this.odd.forEach((o, i) => { const s = odd[i]; o.s.mesh.visible = o.g.visible = !!s; if (s) { (o.g.material as THREE.ShaderMaterial).uniforms.uKind.value = 0; if (HERO[s.kind]) this.hero(o.s, o.g, s, s.t + part, part, time, at); else { o.s.a = this.dark; this.special(o.s, o.g, s, s.t + part, time); } } });
    for (let i = this.tile; i < this.tiles.length; i++) this.tiles[i].mesh.visible = false;
    for (let i = this.line; i < this.lines.length; i++) this.lines[i].visible = false;
    if (this.flash && time < this.flash.until) this.glow = this.flash;
    if (this.emit > 0.018) this.emit = 0;
  }
  /** Everything the four newer fighters throw. */
  private hero(p: Sprite, g: THREE.Mesh, s: Shot, t: number, part: number, time: number, at: (id: number) => { x: number; y: number; z: number }) {
    const K = SHOTS[s.kind], [page, clip, light] = HERO[s.kind], a = this.art[page], d = depthScale(s.z), f = ground(s.z), end = Math.max(0, Math.min(1, (K.life - t) / 4)), own = K.follow ? at(s.owner) : null;
    const x = own ? own.x + s.face * s.off : s.x - s.vx * (1 - part), y = f + (own ? own.y : s.y - (K.g ? s.vy * (1 - part) : 0)) * d, reach = K.grow ? Math.min(1, t / K.grow) : 1, order = 101 + s.z;
    p.mesh.visible = !!a && !!clip; g.visible = !!light; if (!a) return;
    p.a = a; p.mesh.rotation.z = 0; p.mesh.renderOrder = order; p.u.uAlpha.value = 1; p.u.uFlash.value = 0; p.u.uSwap.value = 0;
    let gx = x, wide = 200, high = 150, power = 0.5;
    switch (s.kind) {
      case 'pole': { const from = 30, to = K.box[0] + (K.box[1] - K.box[0]) * reach * (end < 1 ? 0.4 + 0.6 * end : 1), cx = x + s.face * (from + to) / 2; p.set('staff', 0, cx, y + 64 * d, s.face, 0.135 * d); p.mesh.scale.x = to - from; p.mesh.position.x = cx; break; }
      case 'staff': p.set('staff', 0, x, y + 44 * d, s.face, 0.13 * d); p.mesh.rotation.z = -s.face * t * 0.75; break;
      case 'tornado': p.set('tornado', (t * 0.55) % 7, x, y - 5, s.face, (150 / 735) * d * Math.min(1, 0.4 + t * 0.12)); p.u.uSwap.value = s.team ? 5 : 0; p.u.uAlpha.value = end; wide = 280; high = 200; if (s.team) this.tint(g, 0.3, 0.5, 1); break;
      case 'star': p.set('star', 0, x, y + 53 * d, s.face, 0.135 * d); p.mesh.rotation.z = -s.face * t * 1.3; break;
      case 'kunai': p.set('kunai', 0, x, y + 12 * d, s.face, 0.125 * d); p.mesh.rotation.z = s.face * Math.atan2(s.vy, Math.abs(s.vx)) + s.vz * -0.04; break;
      case 'smoke': { const k = Math.min(1, t / 7); p.set('smoke', (t * 0.16) % 4, x, y - 6, s.face, 0.23 * d * (0.5 + 0.5 * k) * (1 + (1 - Math.min(1, (K.life - t) / 20)) * 0.12)); p.u.uAlpha.value = 0.9 * k * Math.min(1, (K.life - t) / 20); p.mesh.renderOrder = order + 25; break; }
      case 'rope': { const tip = x + s.face * (K.box[0] + (K.box[1] - K.box[0]) * reach); this.stretch(x + s.face * 38, y + 58 * d, tip - s.face * 14, y + 52 * d, 3.4, order - 0.5, false); p.set('kunai', 0, tip, y + 52 * d, s.face, 0.12 * d); break; }
      case 'bolt': p.set('bolt', Math.min(7, t < 13 ? (t * 0.6) % 4 : 4 + (t - 13) * 0.4), x, y - 14, s.face, (300 / 691) * d, 1.2); p.u.uFlash.value = t < 2 ? 0.7 : 0; wide = 520; high = 380; power = 0.75 * end; break;
      case 'flame': { const k = (0.35 + 0.65 * reach) * (0.7 + 0.3 * end); p.set('fire', (t * 0.6) % 8, x + s.face * (15 + 96 * k), y + 45 * d, s.face, (205 / 768) * k * d); p.u.uAlpha.value = end; gx = x + s.face * 110; wide = 420; high = 240; power = 0.6 * end; break; }
      case 'guard': p.set('guard', (t * 0.5) % 8, x, y - 1, s.face, (112 / 794) * d); break;
      case 'bullet': this.stretch(x - s.face * 62, y + 69 * d, x + s.face * 6, y + 69 * d, 4.2 * d, order, true); break;
      case 'beam': { const len = (K.box[1] - K.box[0] + 24) * reach, n = Math.max(1, Math.round(len / 230)), step = len / n, w = d * (0.55 + 0.45 * end) * Math.min(1, 0.4 + t * 0.2);
        for (let i = 0; i < n; i++) { let q = this.tiles[this.tile++]; if (!q) { q = new Sprite(a, 300); this.group.add(q.mesh); this.tiles.push(q); } q.a = a; q.mesh.visible = true; q.set('laser', (t * 0.7 + i * 3) % 8, x + s.face * (K.box[0] - 2 + step * (i + 0.5)), y + 69 * d, s.face, (step + 0.6) / 666, w * 212 * d / step); q.u.uTail.value = i === n - 1 ? 0.3 : 0; q.mesh.renderOrder = order; q.u.uAlpha.value = end; }
        gx = x + s.face * 170; wide = 460; high = 230; power = 0.6 * end; if (this.emit > 0.018) { this.pop(x + s.face * 46, y + 69 * d, 0.2 + 0.05 * Math.random(), 0.07); this.spray(2, x + s.face * (60 + Math.random() * 220), y + 69 * d, f, s.face, 200, [1, 0.75, 0.2], 7); } break; }
      case 'skull': p.set('skull', (t * 0.6) % 8, x, y + (44 + 3 * Math.sin(time * 9 + s.id)) * d, s.face, 0.175 * d); wide = 230; break;
      case 'angel': p.set('angel', (t * 0.4) % 7, x, y + (18 + 4 * Math.sin(time * 5 + s.id)) * d, 1, 0.115 * d); wide = 150; break;
      case 'coin': p.set('coin', 0, x, y + 6 * d, s.face, 0.085 * d); p.mesh.scale.x *= Math.max(0.12, Math.abs(Math.cos(t * 0.7))); break;
      case 'safe': { p.set('safe', 0, x, y + 38 * d, 1, 0.135 * d); p.mesh.rotation.z = 0.06 * Math.sin(s.id * 7); p.mesh.renderOrder = order + 20; const u = (g.material as THREE.ShaderMaterial).uniforms; g.visible = true; u.uKind.value = 1; u.uC.value.set(0, 0, 0.02); u.uK.value = Math.max(0.2, 0.8 - s.y / 330); g.position.set(x, f, 0); g.scale.set(110, 26, 1); return; }
    }
    if (!light) return;
    const u = (g.material as THREE.ShaderMaterial).uniforms; if (s.kind !== 'tornado' || !s.team) u.uC.value.set(...light); u.uK.value = power; g.position.set(gx, f + 20, 0); g.scale.set(wide, high, 1); this.glow = { x: gx, c: u.uC.value };
    if (this.emit > 0.018 && s.kind !== 'beam') this.spray(1, gx + (Math.random() - 0.5) * wide * 0.4, y + Math.random() * 80, f, Math.random() < 0.5 ? -1 : 1, 90, [u.uC.value.x, u.uC.value.y, u.uC.value.z], 6, 0.9, 80);
  }
  private tint(g: THREE.Mesh, r: number, gr: number, b: number) { (g.material as THREE.ShaderMaterial).uniforms.uC.value.set(r, gr, b); }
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
