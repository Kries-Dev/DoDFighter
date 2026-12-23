import * as THREE from 'three';
import type { GameEvent, Match } from '../sim/types';
import { S } from './scale';

// Glowing, additive effects. Colors above 1 are picked up by the bloom pass.
const arcShader = (color: THREE.Color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  uniforms: { color: { value: color }, head: { value: 0 }, fade: { value: 1 }, tail: { value: 0.6 } },
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  // v.x runs along the arc, v.y from the inner edge to the blade's tip
  fragmentShader: `varying vec2 v; uniform vec3 color; uniform float head, fade, tail;
    void main(){ float b = head - v.x; float a = b < 0. ? 0. : pow(max(0., 1. - b / tail), 1.6);
      float edge = smoothstep(0., .75, v.y) * (1. - smoothstep(.93, 1., v.y));
      float core = smoothstep(.72, .9, v.y) * (1. - smoothstep(.93, 1., v.y));
      gl_FragColor = vec4(mix(color * .62, vec3(1.5), core * .55 * a), a * edge * fade); }`,
});

/** A flat ring slice in the XY plane, from angle a to b (radians), width tapering to its ends. */
function arcGeometry(inner: number, outer: number, a: number, b: number, taper = 0) {
  const n = 40, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, t = a + (b - a) * u, k = taper ? Math.pow(Math.sin(Math.PI * u), taper) : 1;
    const mid = outer - (outer - inner) * k;
    pos.push(Math.cos(t) * mid, Math.sin(t) * mid, 0, Math.cos(t) * outer, Math.sin(t) * outer, 0);
    uv.push(u, 0, u, 1);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

interface Swipe { start: number; ticks: number; a: number; b: number; r: number; inner: number; x: number; y: number; tilt: number; turn?: number }
// blade trails: when they start in the move, and the arc they draw (degrees, facing right)
const SWIPES: Record<string, Swipe[]> = {
  slash1: [{ start: 2, ticks: 7, a: 95, b: -50, r: 66, inner: 26, x: 10, y: 42, tilt: -0.95 }],
  slash2: [{ start: 2, ticks: 7, a: -60, b: 85, r: 68, inner: 28, x: 10, y: 42, tilt: 0.95 }],
  slash3: [{ start: 4, ticks: 9, a: 135, b: -60, r: 82, inner: 26, x: 8, y: 40, tilt: -0.25 }],
  runSlash: [{ start: 2, ticks: 9, a: 70, b: -50, r: 76, inner: 32, x: 10, y: 40, tilt: -0.9 }],
  airSlash: [{ start: 2, ticks: 8, a: 110, b: -75, r: 66, inner: 26, x: 6, y: 34, tilt: -0.3 }],
  dashSlash: [{ start: 2, ticks: 10, a: 110, b: -70, r: 76, inner: 28, x: 6, y: 34, tilt: -0.3 }],
  crescent: [{ start: 5, ticks: 8, a: 120, b: -70, r: 78, inner: 24, x: 8, y: 42, tilt: -0.5 }],
  rising: [{ start: 2, ticks: 12, a: -85, b: 120, r: 84, inner: 24, x: 4, y: 44, tilt: 0.15 }],
  moon: [{ start: 5, ticks: 10, a: 200, b: -15, r: 104, inner: 48, x: 0, y: 38, tilt: 0 }],
  counter: [{ start: 2, ticks: 8, a: 60, b: -45, r: 98, inner: 36, x: 4, y: 44, tilt: -0.8 }],
};
const rad = (d: number) => (d * Math.PI) / 180;
const BLUE = new THREE.Color(0.35, 0.95, 2.4), RED = new THREE.Color(2.4, 0.5, 0.45), GOLD = new THREE.Color(2.6, 1.7, 0.5);

interface Bit { mesh: THREE.Mesh; age: number; life: number; tick(b: Bit, dt: number): void }

export class Effects {
  readonly group = new THREE.Group();
  private bits: Bit[] = [];
  private arcs = new Map<string, THREE.Mesh>();
  private shots = new Map<number, THREE.Group>();
  private guards = new Map<number, THREE.Mesh>();
  private star: THREE.CanvasTexture;
  private puff: THREE.CanvasTexture;
  private dust: THREE.Points; private dustV: { v: THREE.Vector3; life: number; max: number }[] = []; private next = 0;
  private quad = new THREE.PlaneGeometry(1, 1);
  shake = 0;

  constructor() {
    const canvas = (draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.translate(64, 64); draw(g); return new THREE.CanvasTexture(c); };
    this.star = canvas(g => {
      const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128);
      g.fillStyle = '#fff'; for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); const l = k % 2 ? 36 : 63; g.beginPath(); g.moveTo(-4.5, 0); g.lineTo(0, -l); g.lineTo(4.5, 0); g.fill(); }
    });
    this.puff = canvas(g => { const r = g.createRadialGradient(0, 0, 4, 0, 0, 60); r.addColorStop(0, 'rgba(255,255,255,.7)'); r.addColorStop(0.5, 'rgba(255,255,255,.3)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128); });
    const N = 400, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).fill(-99), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.055, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    this.dust.frustumCulled = false; this.group.add(this.dust);
    for (let i = 0; i < N; i++) this.dustV.push({ v: new THREE.Vector3(), life: 0, max: 1 });
  }

  private sprite(tex: THREE.Texture, color: THREE.Color, x: number, y: number, z: number, size: number, life: number, grow: number, additive: boolean, alpha = 1, spin = 0) {
    const mat = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, depthWrite: false, opacity: alpha, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });
    const mesh = new THREE.Mesh(this.quad, mat); mesh.position.set(x * S, y * S, z * S + 0.25); mesh.scale.setScalar(size * S); mesh.rotation.z = spin;
    this.group.add(mesh);
    this.bits.push({ mesh, age: 0, life, tick: b => { const u = b.age / b.life; mesh.scale.setScalar(size * S * (1 + grow * u)); mat.opacity = alpha * (1 - u) * (1 - u * 0.3); } });
    return mesh;
  }

  private sparks(n: number, x: number, y: number, z: number, dir: number, speed: number, color: THREE.Color) {
    const p = this.dust.geometry.attributes.position as THREE.BufferAttribute, c = this.dust.geometry.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      const k = this.next = (this.next + 1) % this.dustV.length, d = this.dustV[k];
      p.setXYZ(k, x * S, y * S, z * S + 0.2); c.setXYZ(k, color.r, color.g, color.b); c.needsUpdate = true;
      const a = (Math.random() - 0.5) * 2.4;
      d.v.set((dir ? dir * Math.cos(a) : Math.sin(a * 2)) * speed * (0.3 + Math.random()), (Math.sin(a) + 0.5) * speed * (0.3 + Math.random() * 0.8), (Math.random() - 0.5) * speed * 0.5);
      d.life = d.max = 0.25 + Math.random() * 0.35;
    }
  }

  private smoke(n: number, x: number, z: number, size: number) {
    for (let i = 0; i < n; i++) {
      const s = this.sprite(this.puff, new THREE.Color(0.62, 0.56, 0.78), x + (Math.random() - 0.5) * size, 5 + Math.random() * 6, z, size * (0.6 + Math.random() * 0.5), 0.35 + Math.random() * 0.25, 1.3, false, 0.42);
      const vx = (Math.random() - 0.5) * 1.6; const b = this.bits[this.bits.length - 1], old = b.tick;
      b.tick = (q, dt) => { old(q, dt); s.position.x += vx * dt; s.position.y += 0.35 * dt; };
    }
  }

  event(e: GameEvent, team: number) {
    const c = team === 0 ? BLUE : RED, spin = Math.random() * 3;
    switch (e.kind) {
      case 'hit': this.sprite(this.star, new THREE.Color(2.6, 2.1, 1.2), e.x, e.y, e.z, 62, 0.16, 0.5, true, 1, spin); this.sparks(12, e.x, e.y, e.z, e.face, 5, GOLD); this.shake = Math.max(this.shake, 0.05); break;
      case 'knock': this.sprite(this.star, new THREE.Color(3, 2.4, 1.4), e.x, e.y, e.z, 104, 0.22, 0.6, true, 1, spin); this.ring(e.x, e.y, e.z, 34, GOLD); this.sparks(28, e.x, e.y, e.z, e.face, 7.5, GOLD); this.shake = Math.max(this.shake, 0.13); break;
      case 'block': this.sprite(this.star, new THREE.Color(1.2, 1.9, 2.6), e.x, e.y, e.z, 46, 0.14, 0.3, true, 1, spin); this.sparks(8, e.x, e.y, e.z, -e.face, 4, BLUE); break;
      case 'break': case 'parry': this.sprite(this.star, new THREE.Color(1.6, 2.4, 3.2), e.x, e.y, e.z, 110, 0.25, 0.6, true, 1, spin); this.ring(e.x, e.y, e.z, 50, BLUE); this.sparks(34, e.x, e.y, e.z, 0, 7, BLUE); this.shake = 0.12; break;
      case 'cast': this.ring(e.x, 3, e.z, 30, c, true); this.sparks(14, e.x, 10, e.z, 0, 3.5, c); break;
      case 'thud': this.smoke(5 * e.power, e.x, e.z, 34); if (e.power > 1) this.shake = Math.max(this.shake, 0.1); break;
      case 'jump': case 'land': this.smoke(3, e.x, e.z, 22); break;
      case 'step': this.smoke(e.power > 1 ? 4 : 1, e.x, e.z, 18); break;
      case 'ko': this.shake = 0.3; this.ring(e.x, e.y, e.z, 90, GOLD); break;
    }
  }

  private ring(x: number, y: number, z: number, r: number, color: THREE.Color, flat = false) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), mat); mesh.position.set(x * S, y * S, z * S + (flat ? 0 : 0.15)); if (flat) mesh.rotation.x = -Math.PI / 2;
    this.group.add(mesh); this.bits.push({ mesh, age: 0, life: 0.28, tick: b => { const u = b.age / b.life; mesh.scale.setScalar(r * S * (0.4 + 1.3 * Math.sqrt(u))); mat.opacity = 0.8 * (1 - u); } });
  }

  /** Draws everything that follows from the match itself: trails, flying waves, guards. */
  sync(m: Match, alpha: number, time: number, at: (id: number) => { x: number; y: number; z: number }) {
    const seen = new Set<string>();
    for (const f of m.fighters) {
      const color = f.team === 0 ? BLUE : RED, p = at(f.id);
      if (f.state === 'move') (SWIPES[f.move] ?? []).forEach((s, i) => {
        const u = (f.t + (f.freeze ? 0 : alpha) - s.start) / s.ticks;
        if (u < 0 || u > 1.5) return;
        const key = `${f.id}:${f.move}:${i}:${f.team}`; seen.add(key);
        let mesh = this.arcs.get(key);
        if (!mesh) { mesh = new THREE.Mesh(arcGeometry(Math.max(s.inner, s.r * 0.62) * S, s.r * S, rad(s.a), rad(s.b), 0.45), arcShader(f.move === 'moon' || f.move === 'counter' ? new THREE.Color(1.5, 1.7, 2.6) : color)); this.arcs.set(key, mesh); this.group.add(mesh); }
        mesh.visible = true; mesh.position.set((p.x + s.x * f.face) * S, (p.y + s.y) * S, p.z * S + 0.1);
        mesh.rotation.set(s.tilt, f.face > 0 ? 0 : Math.PI, 0, 'YXZ');
        const mat = mesh.material as THREE.ShaderMaterial; mat.uniforms.head.value = Math.min(1.25, 0.12 + u * 3); mat.uniforms.fade.value = Math.max(0, 1 - Math.max(0, u - 0.4) / 0.75) * 0.8;
      });
      // guard shimmer for block and parry
      let g = this.guards.get(f.id);
      const parry = f.state === 'move' && f.move === 'parry';
      if (parry || f.state === 'defend') {
        if (!g) {
          g = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { color: { value: color }, k: { value: 1 }, time: { value: 0 } },
            vertexShader: 'varying vec3 n, e, p; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); p = position; n = normalize(normalMatrix * normal); e = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
            fragmentShader: 'varying vec3 n, e, p; uniform vec3 color; uniform float k, time; void main(){ float f = pow(1. - abs(dot(n, e)), 2.6); float l = .5 + .5 * sin(p.y * 26. - time * 9.); gl_FragColor = vec4(color, f * k * (.55 + .45 * l)); }' }));
          this.guards.set(f.id, g); this.group.add(g);
        }
        g.visible = true; g.position.set(p.x * S, (p.y + 40) * S, p.z * S); g.scale.set(46 * S, 52 * S, 40 * S);
        const u = (g.material as THREE.ShaderMaterial).uniforms; u.k.value = parry ? 1.5 : 0.35; u.time.value = time;
      } else if (g) g.visible = false;
    }
    for (const [key, mesh] of this.arcs) if (!seen.has(key)) mesh.visible = false;

    const live = new Set<number>();
    for (const s of m.shots) {
      live.add(s.id);
      let g = this.shots.get(s.id);
      if (!g) {
        g = new THREE.Group(); const color = s.team === 0 ? BLUE : RED;
        const roof = s.kind === 'roof', n = roof ? 1 : 3;
        for (let i = 0; i < n; i++) {
          const mat = arcShader(roof ? new THREE.Color(1.5, 1.7, 2.6) : color); mat.uniforms.head.value = 1; mat.uniforms.tail.value = 50; mat.uniforms.fade.value = roof ? 0.8 : [1, 0.45, 0.2][i];
          const mesh = new THREE.Mesh(roof ? arcGeometry(82 * S, 104 * S, rad(150), rad(20), 0.8) : arcGeometry(24 * S, 48 * S, rad(82), rad(-82), 0.9), mat);
          if (!roof) mesh.position.x = (-22 - i * 16) * S; g.add(mesh);
        }
        this.shots.set(s.id, g); this.group.add(g);
      }
      const roof = s.kind === 'roof';
      g.position.set((s.x + s.vx * alpha) * S, (s.y + (roof ? 38 : 42)) * S, s.z * S + 0.05); g.scale.x = s.face;
      if (roof) ((g.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.fade.value = Math.min(1, (45 - s.t) / 12) * (0.65 + 0.15 * Math.sin(time * 14));
      else if (Math.random() < 0.6) this.sparks(1, s.x - s.face * 10, 10 + Math.random() * 64, s.z, -s.face, 1.5, s.team === 0 ? BLUE : RED);
    }
    for (const [id, g] of this.shots) if (!live.has(id)) { g.traverse(o => { const q = o as THREE.Mesh; if (q.isMesh) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } }); this.group.remove(g); this.shots.delete(id); }
  }

  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 0.6);
    for (const b of this.bits) { b.age += dt; if (b.age < b.life) b.tick(b, dt); else { this.group.remove(b.mesh); (b.mesh.material as THREE.Material).dispose(); if (b.mesh.geometry !== this.quad) b.mesh.geometry.dispose(); } }
    this.bits = this.bits.filter(b => b.age < b.life);
    const p = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    this.dustV.forEach((d, i) => { if (d.life <= 0) return; d.life -= dt; d.v.y -= 11 * dt; if (d.life <= 0) p.setY(i, -99); else p.setXYZ(i, p.getX(i) + d.v.x * dt, Math.max(0.02, p.getY(i) + d.v.y * dt), p.getZ(i) + d.v.z * dt); });
    p.needsUpdate = true;
  }

  reset() { for (const b of this.bits) this.group.remove(b.mesh); this.bits = []; for (const a of this.arcs.values()) this.group.remove(a); this.arcs.clear(); for (const g of this.guards.values()) this.group.remove(g); this.guards.clear(); this.shake = 0; }
}
