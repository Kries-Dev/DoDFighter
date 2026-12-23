import * as THREE from 'three';
import type { Match } from '../sim/types';
import { Atlas, BLEND, quad, Sprite, texture, VERT } from './atlas';
import u0 from '../assets/hd/street0.webp?url&inline';
import u1 from '../assets/hd/street1.webp?url&inline';
import u2 from '../assets/hd/street2.webp?url&inline';
import u3 from '../assets/hd/street3.webp?url&inline';
import skyUrl from '../assets/hd/skyline.webp?url&inline';

// Units: x 0..1600 along the street, y up from the foot of the houses. The painting is 1600 x 390 (240 up, 150 down).
// Lights: x, y, reach, colour, flicker (0 steady, 1 breathing, 2 neon, 3 broken, 4 lantern)
const LIGHTS: [number, number, number, [number, number, number], number][] = [
  [68, 74, 75, [1, 0.25, 0.6], 2], [152, 104, 34, [1, 0.22, 0.25], 1], [349, 106, 60, [0.55, 0.8, 1], 3], [470, 80, 80, [1, 0.75, 0.38], 0], [777, 176, 55, [1, 0.72, 0.36], 3],
  [852, 60, 50, [1, 0.72, 0.36], 1], [905, 116, 55, [1, 0.28, 0.14], 4], [1125, 70, 90, [0.25, 1, 0.82], 2], [1262, 75, 62, [1, 0.75, 0.28], 0], [1368, 159, 45, [1, 0.72, 0.3], 4], [1524, 138, 60, [1, 0.45, 0.15], 1],
];
const N = LIGHTS.length;
const rects = (a: number[][]) => a.map(r => `vec4(${r.map(v => v.toFixed(2)).join(',')})`).join(',');
const SWAY = rects([[896.5, 131, 15, 1.5], [928, 129, 20, 1.9], [809, 129, 14, 1.3], [499, 214, 14, 1], [1262, 120, 9, 0.7], [1226, 119, 8, 0.6], [874, 235, 18, 1.4]]); // hanging things: x, pivot y, reach, swing
const LEAF = rects([[463, 194, 17, 0], [1109, 198, 16, 0], [1174, 199, 15, 0], [1281, 194, 14, 0], [1291, 122, 20, 0], [516, 235, 10, 0], [661, 74, 14, 0], [562, 88, 12, 0]]);
const DISC = rects([[426.6, 48, 7.4, 5], [460.3, 48.5, 7.6, -6], [486, 48.5, 7.6, 5.5], [514, 48.5, 7.6, -5], [1270.5, 87.5, 8.2, 3.5], [1250.5, 84, 8, 0]]);            // drums and records: x, y, radius, turns
const SCREEN = rects([[1077, 51.5, 8, 0], [1095, 52, 9, 1], [1122, 53.5, 9.5, 2], [1149, 52, 9, 3], [1183, 60, 15, 4]]);
const ROOM = rects([[21, 38, 117, 92], [459, 28, 531, 105], [452, 182, 508, 226], [820, 44, 882, 82], [866, 187, 891, 235], [1066, 178, 1118, 232], [1250, 184, 1287, 236]]);     // windows with people behind them: x0 y0 x1 y1

const FRAG = `
uniform sampler2D map; uniform float uI, uTime, uFlash, uTrain; uniform float uL[${N}]; uniform vec3 uP[${N}]; varying vec2 vUv; varying vec2 vW;
const vec4 SWAY[7] = vec4[7](${SWAY}); const vec4 LEAF[8] = vec4[8](${LEAF}); const vec4 DISC[6] = vec4[6](${DISC}); const vec4 SCREEN[5] = vec4[5](${SCREEN}); const vec4 ROOM[7] = vec4[7](${ROOM});
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); } float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec4 tx(vec2 w){ return texture2D(map, clamp(vec2((w.x - uI * 400.) / 400., (w.y + 150.) / 390.), vec2(.0002), vec2(.9998))); }
float person(vec2 p, float s){ p /= s; float d = length(p - vec2(0., 1.)) - .17; vec2 q = p - vec2(0., .32); q.x = abs(q.x) - .16; q.y = max(abs(q.y) - .32, 0.); d = min(d, length(max(vec2(q.x, q.y), 0.)) - .13); return smoothstep(.03, -.03, d); }
void main(){
  vec2 w = vW, d = vec2(0.); float T = uTime;
  if (w.y > 0.) {
    for (int i = 0; i < 7; i++) { vec4 s = SWAY[i]; vec2 r = w - vec2(s.x, s.y - s.z * .75); float m = smoothstep(1., .72, length(r / vec2(s.z * .8, s.z))); d.x += m * s.w * sin(T * (1.1 + .13 * float(i)) + float(i) * 2.1) * max(0., s.y - w.y) / s.z; }
    for (int i = 0; i < 8; i++) { vec4 s = LEAF[i]; float m = smoothstep(s.z, s.z * .45, length(w - s.xy)); d += m * vec2(sin(T * 2.3 + w.y * .35 + float(i)) + .5 * sin(T * 5.1 + w.x * .8), .5 * cos(T * 2.9 + w.x * .5)) * .55; }
    if (w.x > 807. && w.x < 905. && w.y > 86. && w.y < 117.) { float k = (117. - w.y) / 31.; float e = smoothstep(807., 812., w.x) * smoothstep(905., 900., w.x) * smoothstep(86., 89., w.y); d += e * k * vec2(1.3 * sin(T * 1.7 + w.x * .11), 1.1 * sin(T * 2.6 + w.x * .22)); }
    if (w.x > 14. && w.x < 118. && w.y > 104. && w.y < 118.) d.x += 0.;
    for (int i = 0; i < 6; i++) { vec4 s = DISC[i]; vec2 r = w - s.xy; float l = length(r); if (l < s.z) { float a = s.w * T * .8 * (i > 3 ? 1. : (.55 + .45 * sin(T * .35 + float(i)))); float cs = cos(a), sn = sin(a); d += mat2(cs, sn, -sn, cs) * r - r; } }
  }
  vec4 c = tx(w + d); vec3 col = c.a > .01 ? c.rgb / c.a : vec3(0.);
  float lum = max(col.r, max(col.g, col.b));
  if (w.y > 0.) {
    // people moving behind the lit windows
    for (int i = 0; i < 7; i++) { vec4 r = ROOM[i]; if (w.x > r.x && w.x < r.z && w.y > r.y && w.y < r.w) {
      float wide = r.z - r.x, S = i == 3 ? 34. : 52., s = 0.; float base = r.y - (r.y > 150. ? 26. : S * .28);
      for (int k = 0; k < 3; k++) { if (k > 0 && wide < 60.) break; float f = float(k) + float(i) * 3.7; float cyc = T * (.045 + .02 * h1(f)) + h1(f + 4.), walk = abs(fract(cyc) * 2. - 1.); float x = r.x - 14. + (wide + 28.) * smoothstep(.12, .88, walk); float bob = abs(sin(T * (i == 0 ? 7.4 : 5.) + f)) * (i == 0 ? 2.2 : 1.); s = max(s, person(w - vec2(x, base + bob), S * (.92 + .16 * h1(f + 9.)))); }
      col *= 1. - s * .72 * smoothstep(.2, .5, lum); } }
    for (int i = 0; i < 5; i++) { vec4 s = SCREEN[i]; float m = smoothstep(s.z, s.z * .5, length(w - s.xy)) * smoothstep(.45, .8, lum); float q = floor(T * (6. + s.w)) + s.w * 17.; vec3 hue = .5 + .5 * cos(6.283 * (h1(floor(q / 3.)) + vec3(0., .33, .67))); col = mix(col, lum * (.45 + 1.1 * hue) * (.75 + .5 * h1(q)), m * .75); }
  } else {
    // wet ground: the painted reflections run and shiver, drops make rings
    float depth = -w.y / 150.; float bright = smoothstep(.13, .4, lum), amp = (w.y < -44. ? 1. : .35);
    vec2 o = vec2(sin(w.y * 1.5 + T * 3.1) * .8 + sin(w.y * .55 - T * 2.2 + w.x * .02) * 1.3, sin(w.x * .5 + T * 2.) * .35) * amp;
    vec4 r = tx(w + o); float rl = max(r.r, max(r.g, r.b)); col = mix(col, r.rgb, max(bright, smoothstep(.13, .4, rl)) * .9);
    float ring = 0.;
    for (int k = 0; k < 3; k++) { vec2 g = vec2(w.x, w.y * 2.1) / (17. + float(k) * 6.) + float(k) * 7.3; vec2 id = floor(g); float t = T * 1.15 + h2(id + float(k)) * 9., n = floor(t); t = fract(t); vec2 at = .5 + (vec2(h2(id + n), h2(id - n * 1.7)) - .5) * .5; float l = length(fract(g) - at), R = t * .42; ring += (smoothstep(.035, .0, abs(l - R)) + .6 * smoothstep(.03, 0., abs(l - R * .55))) * (1. - t) * (1. - t); }
    col += ring * (.10 + lum * .9) * vec3(.75, .88, 1.);
    float sheen = smoothstep(.6, 1., sin(w.x * .012 + sin(w.y * .06) * 1.4 + T * .13)) * .035; col += sheen * vec3(.5, .7, 1.);
  }
  // every lamp has a life of its own, and its reflection follows it
  float g = 1.; vec3 add = vec3(0.);
  for (int i = 0; i < ${N}; i++) { vec3 p = uP[i]; vec2 q = w.y > 0. ? w - p.xy : vec2((w.x - p.x) * 1.25, 0.); float m = exp(-dot(q, q) / (p.z * p.z)); g += (uL[i] - 1.) * m; }
  col *= clamp(g, .12, 1.6);
  col = pow(col, vec3(.88)) * 1.06;
  col += (uFlash * .5 * vec3(.55, .62, 1.) * (.25 + lum)) + uTrain * vec3(1., .75, .35) * .05 * smoothstep(420., 0., abs(w.x - 678.)) * smoothstep(-.4, 1., sin(w.x * .05 + T * 26.));
  gl_FragColor = vec4(col, 1.) * c.a;
}`;
const SKY = `uniform sampler2D map; uniform float uTime, uFlash; varying vec2 vUv; varying vec2 vW; float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){ vec2 p = vUv; float cloud = smoothstep(.62, .8, p.y); vec4 a = texture2D(map, p); vec3 col = a.rgb; float purple = smoothstep(.02, .12, a.r - a.g) * cloud; col += purple * .10 * sin(p.x * 14. - uTime * .5 + sin(p.y * 30.));
  float lit = smoothstep(.55, .8, col.r) * step(col.b, col.r); vec2 id = floor(p * vec2(110., 46.)); float on = h2(id + floor(uTime * .11 + h2(id) * 9.)); col = mix(col, vec3(.10, .15, .32), lit * step(.72, on));
  col += uFlash * (vec3(.6, .6, .95) * (.35 + cloud)); gl_FragColor = vec4(col * 1.05, 1.); }`;
// steam, drawn like ink: three flat tones
const STEAM = `uniform float uTime, uSeed; uniform vec3 uC; varying vec2 vUv; varying vec2 vW; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
void main(){ vec2 p = vUv; float x = (p.x - .5 - .12 * sin(p.y * 3. - uTime * .7 + uSeed) * p.y) / (.16 + p.y * .32); vec2 q = vec2(x * 1.6 + uSeed, p.y * 3.4 - uTime * .55); float v = n(q * 1.3) * .6 + n(q * 2.9 + 4.) * .3 + n(q * 6.) * .1; v *= smoothstep(1., .1, abs(x)) * smoothstep(1., .45, p.y) * smoothstep(0., .1, p.y); float t = floor(smoothstep(.16, .62, v) * 4.) / 4.; gl_FragColor = vec4(uC, 1.) * t * .24; }`;
const RAIN = `uniform float uTime, uAspect, uCam; varying vec2 vUv; varying vec2 vW; float h(float n){ return fract(sin(n * 127.1) * 43758.5453); }
void main(){ float a = 0.; for (int k = 0; k < 3; k++) { float f = float(k), S = 26. + f * 22.; vec2 p = vec2(vUv.x * uAspect + uCam * (.0022 + .0016 * f) + vUv.y * .13, vUv.y); float c = floor(p.x * S), r = h(c + f * 91.); float sp = 2.6 + r * 1.2 - f * .5, L = .16 - f * .035; float y = fract(p.y + uTime * sp + r * 7.); float on = step(.45, h(c * 3.1 + f + floor(p.y + uTime * sp + r * 7.))); float xx = abs(fract(p.x * S) - .5); a += on * smoothstep(.09 + .02 * f, .02, xx) * smoothstep(0., L * .15, y) * smoothstep(L, L * .4, y) * (.34 - f * .08); } gl_FragColor = vec4(.72, .84, 1., 1.) * a; }`;

export interface Light { rim: THREE.Vector3; amb: THREE.Vector3; side: number }

/** The living street: painted panels, moving skyline and train, lamps, onlookers, steam, rain. */
export class Street {
  private level = LIGHTS.map(() => 1); private mats: THREE.ShaderMaterial[] = []; private sky!: THREE.Mesh; private skyMat!: THREE.ShaderMaterial; private rain!: THREE.Mesh; private rainMat!: THREE.ShaderMaterial; private steam: THREE.ShaderMaterial[] = [];
  private cars: Sprite[] = []; private folk: { s: Sprite; m: Sprite | null; clip: string; x: number; y: number; scale: number; fps: number; face: number; turns: boolean }[] = [];
  private flash = 0; private nextFlash = 6; private cheer = 0;
  onThunder = () => {};

  async load(scene: THREE.Scene, fx: Atlas, half: boolean) {
    const make = (frag: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ ...BLEND, vertexShader: VERT, fragmentShader: frag, uniforms });
    this.skyMat = make(SKY, { map: { value: await texture(skyUrl, half) }, uTime: { value: 0 }, uFlash: { value: 0 } }); this.sky = quad(this.skyMat, 0); this.sky.scale.set(500, 250, 1); scene.add(this.sky);
    for (let i = 0; i < 6; i++) { const c = new Sprite({ ...fx, ppu: 6.15 }, 2); this.cars.push(c); scene.add(c.mesh); }
    const P = LIGHTS.map(l => new THREE.Vector3(l[0], l[1], l[2]));
    for (const [i, u] of [u0, u1, u2, u3].entries()) {
      const m = make(FRAG, { map: { value: await texture(u, half) }, uI: { value: i }, uTime: { value: 0 }, uFlash: { value: 0 }, uTrain: { value: 0 }, uL: { value: this.level }, uP: { value: P } }), q = quad(m, 10);
      q.scale.set(400, 390, 1); q.position.set(200 + i * 400, 45, 0); this.mats.push(m); scene.add(q);
    }
    for (const [x, y, w, h, c, order] of [[868, 62, 60, 110, [1, 0.8, 0.6], 12], [372, -58, 70, 120, [0.7, 0.8, 1], 60], [1484, -56, 70, 125, [1, 0.8, 0.65], 60], [1016, 158, 50, 90, [0.7, 0.8, 0.95], 12]] as [number, number, number, number, number[], number][]) {
      const m = make(STEAM, { uTime: { value: 0 }, uSeed: { value: x * 0.37 }, uC: { value: new THREE.Vector3(...(c as [number, number, number])) } }), q = quad(m, order); q.scale.set(w, h, 1); q.position.set(x, y + h / 2, 0); this.steam.push(m); scene.add(q);
    }
    const add = (clip: string, x: number, y: number, tall: number, fps: number, face: number, turns: boolean, mirror: boolean) => {
      const H = fx.clips[clip][0][4], a = { ...fx, ppu: H / tall }, s = new Sprite(a, 95, true), m = mirror ? new Sprite(a, 39, true) : null; scene.add(s.mesh);
      if (m) { m.u.uMirror.value = 1; m.u.uAlpha.value = 0.5; scene.add(m.mesh); } this.folk.push({ s, m, clip, x, y, scale: 1, fps, face, turns });
    };
    add('bouncer', 186, -5, 92, 7, 1, false, true); add('girl', 1196, -6, 92, 11, -1, true, true); add('cat', 636, 49.5, 19, 8, 1, true, false);
    this.rainMat = make(RAIN, { uTime: { value: 0 }, uAspect: { value: 1.7 }, uCam: { value: 0 } }); this.rain = quad(this.rainMat, 900); scene.add(this.rain);
  }
  excite(k: number) { this.cheer = Math.max(this.cheer, k); }
  /** The colour a fighter gets from the lamps nearby. */
  lightAt(x: number): Light {
    const rim = new THREE.Vector3(0.36, 0.42, 0.7), amb = new THREE.Vector3(0.92, 0.95, 1.08); let side = 1, top = 0;
    LIGHTS.forEach((l, i) => { const d = (x - l[0]) / (l[2] * 1.5), w = Math.exp(-d * d) * Math.min(1.2, this.level[i]); rim.x += l[3][0] * w * 0.75; rim.y += l[3][1] * w * 0.75; rim.z += l[3][2] * w * 0.75; amb.x += (l[3][0] - 0.55) * w * 0.55; amb.y += (l[3][1] - 0.55) * w * 0.55; amb.z += (l[3][2] - 0.55) * w * 0.55; if (w > top) { top = w; side = l[0] >= x ? 1 : -1; } });
    return { rim, amb: amb.addScalar(this.flash * 0.6), side };
  }
  update(cam: { x: number; y: number; w: number; h: number }, t: number, dt: number, m: Match) {
    LIGHTS.forEach((l, i) => { const n = (f: number) => { const v = Math.sin(Math.floor(t * f) * 12.9898 + i * 78.2) * 43758.5; return v - Math.floor(v); };
      this.level[i] = [1, 1 + 0.12 * Math.sin(t * 1.7 + i), (n(0.6) > 0.72 && n(17) > 0.55 ? 0.45 : 1.04) + 0.05 * Math.sin(t * 40), n(0.45) > 0.6 ? (n(13) > 0.5 ? 0.25 : 1.1) : 1, 1 + 0.16 * Math.sin(t * 5.3 + i) * Math.sin(t * 2.9)][l[4]]; });
    this.flash = Math.max(0, this.flash - dt * 2.6); this.nextFlash -= dt; if (this.nextFlash < 0) { this.flash = 1; this.nextFlash = this.nextFlash > -1 && Math.random() < 0.35 ? 0.16 : 13 + Math.random() * 14; if (this.nextFlash > 1) this.onThunder(); }
    const span = 1500, run = ((t * 150) % span) - 620, train = run > -300 && run < 420 ? 1 : 0, off = (cam.x - 678) * 0.2;
    for (const q of this.mats) { q.uniforms.uTime.value = t; q.uniforms.uFlash.value = this.flash; q.uniforms.uTrain.value = train; }
    this.skyMat.uniforms.uTime.value = t; this.skyMat.uniforms.uFlash.value = this.flash; this.sky.position.set(678 + off, 130, 0);
    this.cars.forEach((c, i) => c.set('train', 0, 678 + off + run - i * 97.5, 131.5, 1));
    for (const s of this.steam) s.uniforms.uTime.value = t;
    this.cheer = Math.max(0, this.cheer - dt * 0.5);
    let mid = 0; for (const f of m.fighters) mid += f.x / m.fighters.length;
    for (const f of this.folk) { if (f.turns && Math.abs(mid - f.x) > 50) f.face = mid > f.x ? 1 : -1; const n = f.s.a.clips[f.clip].length, live = f.clip === 'girl' ? 0.25 + this.cheer * 1.1 : 1; (f as { p?: number }).p = ((f as { p?: number }).p ?? 0) + dt * f.fps * live; const i = (f as { p?: number }).p! % n, L = this.lightAt(f.x);
      f.s.set(f.clip, i, f.x, f.y, f.face); f.s.u.uRim.value.copy(L.rim).multiplyScalar(0.45); f.s.u.uAmb.value.copy(L.amb).multiplyScalar(0.72); f.s.u.uRimDir.value.set(0.7 * L.side, 0.6); if (f.m) { f.m.set(f.clip, i, f.x, f.y, f.face, 1, -0.7); f.m.u.uTime.value = t; f.m.u.uAmb.value.copy(L.amb); } }
    this.rain.scale.set(cam.w, cam.h, 1); this.rain.position.set(cam.x, cam.y, 0); this.rainMat.uniforms.uTime.value = t; this.rainMat.uniforms.uAspect.value = cam.w / cam.h; this.rainMat.uniforms.uCam.value = cam.x;
  }
}
