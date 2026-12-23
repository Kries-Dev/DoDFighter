import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Fighter } from '../sim/types';
import { CLIPS, Pose, STATE_POSES } from './poses';
import { S } from './scale';

export interface Model { scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip>; map: THREE.Texture; mapRed: THREE.Texture; scale: number }

const steps = (() => { const t = new THREE.DataTexture(new Uint8Array([135, 200, 255, 255]), 4, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();

/** The other team's outfit: blues become crimson, everything else stays. */
function recolor(src: THREE.Texture): THREE.Texture {
  const img = src.image as HTMLImageElement, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], gr = p[i + 1], b = p[i + 2];
    if (b > r * 1.25 && b > gr * 1.15) { p[i] = Math.min(255, b * 0.95 + 14); p[i + 1] = Math.min(gr, r) * 0.7; p[i + 2] = r * 0.7 + b * 0.12; }
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = src.flipY; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.anisotropy = 4;
  return t;
}

export async function loadModel(url: string): Promise<Model> {
  // no fetch: strict page hosts block it even for data inside the page
  const loader = new GLTFLoader();
  loader.register(parser => { (parser as unknown as { textureLoader: THREE.Loader }).textureLoader = new THREE.TextureLoader(); return { name: 'plain-images' }; });
  const data = url.startsWith('data:') ? Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0)).buffer : await (await fetch(url)).arrayBuffer();
  const gltf = await loader.parseAsync(data, '');
  let map!: THREE.Texture;
  gltf.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) map = (m.material as THREE.MeshStandardMaterial).map!; });
  map.anisotropy = 4;
  const clips = new Map(gltf.animations.map(a => {
    // the match decides where a fighter is: keep only the up and down of the hips
    for (const t of a.tracks) if (/Hips\.position$/.test(t.name)) for (let i = 0; i < t.values.length; i += 3) { t.values[i] = 0.02; t.values[i + 2] = 0; }
    return [a.name, a] as const;
  }));
  return { scene: gltf.scene, clips, map, mapRed: recolor(map), scale: 1.74 / 1.0865 };
}

function rapier(): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xe4ecff, metalness: 0.75, roughness: 0.18, emissive: 0x334466, emissiveIntensity: 0.6 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffb53c, metalness: 0.7, roughness: 0.3, emissive: 0x3a2000 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x3a2115, roughness: 0.8 });
  const blade = new THREE.CylinderGeometry(0.009, 0.034, 0.68, 4); blade.scale(1, 1, 0.45); blade.translate(0, 0.41, 0);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(geo, m); q.castShadow = true; g.add(q); return q; };
  add(blade, steel);
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 10), grip);
  const cup = add(new THREE.SphereGeometry(0.062, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2.3), gold); cup.position.y = 0.022; (cup.material as THREE.Material).side = THREE.DoubleSide;
  add(new THREE.CapsuleGeometry(0.009, 0.15, 4, 8), gold).rotation.z = Math.PI / 2; g.children[3].position.y = 0.075;
  add(new THREE.SphereGeometry(0.02, 12, 10), gold).position.y = -0.075;
  const bow = add(new THREE.TorusGeometry(0.066, 0.007, 6, 16, Math.PI), gold); bow.rotation.z = -Math.PI / 2; bow.position.y = -0.005;
  return g;
}
// how the grip sits in the right palm (hand bone space, model units)
export const GRIP = { p: new THREE.Vector3(0, 0.075, 0.03), r: new THREE.Euler(-Math.PI / 2, 0, 0) };

const LYING = new Set(['fall', 'lie', 'dead', 'getup', 'roll', 'hurt']);

export class FighterView {
  /** For looking at one clip at a time (tools/poses). */
  show(clip: string, at: number, yaw: number) { for (const [n, a] of this.actions) { a.setEffectiveWeight(n === clip ? 1 : 0); if (n === clip) a.time = a.getClip().duration * at * 0.999; } this.mixer.update(0); this.neck.rotateX(-0.34); this.body.rotation.y = yaw; }

  readonly root = new THREE.Group();
  private body: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current = ''; private previous = ''; private blend = 1; private phase = 0; private clock = 0;
  private yaw: number; private lean = 0;
  private mats: THREE.MeshToonMaterial[] = [];
  private outline: THREE.MeshBasicMaterial;
  private neck: THREE.Object3D;
  private flash = 0;
  private ghosts: { root: THREE.Object3D; mat: THREE.MeshBasicMaterial; age: number }[] = [];
  private ghostAt = 0; private ghostNext = 0;
  readonly pos = { x: 0, y: 0, z: 0 };
  private from = { x: 0, y: 0, z: 0 }; private to = { x: 0, y: 0, z: 0 };

  constructor(private scene: THREE.Object3D, model: Model, private team: number, f: Fighter) {
    this.body = SkeletonUtils.clone(model.scene);
    this.body.scale.setScalar(model.scale); this.root.add(this.body);
    this.outline = new THREE.MeshBasicMaterial({ color: 0x0a0818, side: THREE.BackSide });
    this.outline.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n vec4 n4 = skinMatrix * vec4(normal, 0.); n4 = bindMatrixInverse * n4; transformed += normalize(n4.xyz) * 0.0055;')
      // a little further away than the body, so it only shows around edges and never through the cape
      .replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position.z += 0.0022 * gl_Position.w;'); };
    const skins: THREE.SkinnedMesh[] = [];
    this.body.traverse(o => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) skins.push(o as THREE.SkinnedMesh); });
    for (const s of skins) {
      const m = new THREE.MeshToonMaterial({ map: team === 0 ? model.map : model.mapRed, gradientMap: steps, side: THREE.DoubleSide });
      // a rim of light from the city behind them
      m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float rim = pow(1. - max(0., dot(normalize(normal), normalize(vViewPosition))), 3.2); outgoingLight += rim * ${team === 0 ? 'vec3(.35,.5,1.)' : 'vec3(1.,.4,.5)'} * .55;\n#include <opaque_fragment>`); };
      s.material = m; s.castShadow = true; s.receiveShadow = false; s.frustumCulled = false; this.mats.push(m);
      const line = new THREE.SkinnedMesh(s.geometry, this.outline); line.bind(s.skeleton, s.bindMatrix); line.frustumCulled = false; line.position.copy(s.position); line.quaternion.copy(s.quaternion); line.scale.copy(s.scale); s.parent!.add(line);
    }
    this.neck = this.body.getObjectByName('mixamorigHead')!;
    const hand = this.body.getObjectByName('mixamorigRightHand')!;
    const sword = rapier(); sword.position.copy(GRIP.p); sword.rotation.copy(GRIP.r);
    const world = new THREE.Vector3(); this.body.updateWorldMatrix(true, true); hand.getWorldScale(world); sword.scale.setScalar(model.scale / world.x);
    sword.position.multiplyScalar(model.scale / world.x); hand.add(sword);

    this.mixer = new THREE.AnimationMixer(this.body);
    for (const [name, clip] of model.clips) { const a = this.mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); a.setEffectiveTimeScale(0); this.actions.set(name, a); }
    this.yaw = this.yawFor(f.face);
    this.snap(f); this.from = { ...this.to }; scene.add(this.root);
  }

  // turned a little toward the camera, so face and chest stay visible
  private yawFor(face: number) { return face * (Math.PI / 2 - 0.42); }

  /** Remembers where the fighter was and is, once per simulation tick. */
  snap(f: Fighter) { this.from = this.to; this.to = { x: f.x, y: f.y, z: f.z }; }

  hit(power: number) { this.flash = Math.min(1, 0.5 + power * 0.25); }

  update(f: Fighter, alpha: number, dt: number) {
    const p = this.pos, a = this.from, b = this.to;
    p.x = a.x + (b.x - a.x) * alpha; p.y = a.y + (b.y - a.y) * alpha; p.z = a.z + (b.z - a.z) * alpha;
    const jitter = f.freeze > 0 && (f.state === 'hurt' || f.state === 'fall') ? (Math.random() - 0.5) * 0.05 : 0;
    this.root.position.set(p.x * S + jitter, p.y * S, p.z * S);
    this.clock += dt;

    const t = f.t + (f.freeze ? 0 : alpha);
    const pose: Pose = f.state === 'move' ? (CLIPS[f.move] ?? STATE_POSES.idle) : f.state === 'hurt' && f.hurtSide ? STATE_POSES.hurt2 : STATE_POSES[f.state];
    if (pose.clip !== this.current) { this.previous = this.current; this.current = pose.clip; this.blend = this.previous ? 0 : 1; }
    this.blend = Math.min(1, this.blend + dt / (pose.blend ?? 0.07));
    const action = this.actions.get(pose.clip); if (!action) throw new Error('missing clip ' + pose.clip);
    const len = action.getClip().duration;
    if (pose.perUnit) { this.phase += Math.hypot(f.vx, f.vz) * (f.freeze ? 0 : dt * 30) * pose.perUnit; action.time = (this.phase % 1) * len; }
    else if (pose.loop) action.time = (this.clock * pose.loop) % len;
    else action.time = len * along(pose.keys!, t) * 0.999;
    for (const [name, act] of this.actions) act.setEffectiveWeight(name === this.current ? this.blend : name === this.previous ? 1 - this.blend : 0);
    this.mixer.update(0);
    // chin up: the hat hides his face otherwise
    if (!LYING.has(f.state)) this.neck.rotateX(-0.34);

    const target = this.yawFor(f.face); this.yaw += (target - this.yaw) * Math.min(1, dt * 20);
    this.lean += ((pose.lean ?? 0) - this.lean) * Math.min(1, dt * 18);
    this.body.rotation.set(0, this.yaw, 0);
    this.root.rotation.z = -this.lean * f.face;

    this.flash = Math.max(0, this.flash - dt * 6);
    const blink = f.state !== 'move' && f.state !== 'roll' && f.invuln > 0 && Math.floor(this.clock * 14) % 2 ? 0.22 : 0;
    for (const m of this.mats) m.emissive.setScalar(this.flash * 0.9 + blink);
    this.afterimages(f, dt);
  }

  private afterimages(f: Fighter, dt: number) {
    const on = (f.state === 'move' && (f.move === 'lunge' || f.move === 'counter') && f.t > 3 && f.t < 16) || (f.state === 'roll' && f.t < 12);
    this.ghostAt -= dt;
    if (on && this.ghostAt <= 0) {
      this.ghostAt = 0.05;
      let g = this.ghosts[this.ghostNext];
      if (!g) {
        const mat = new THREE.MeshBasicMaterial({ color: this.team === 0 ? new THREE.Color(0.2, 0.5, 1.5) : new THREE.Color(1.5, 0.25, 0.25), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
        const root = SkeletonUtils.clone(this.root); root.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.visible = m.material !== this.outline; m.material = mat; m.castShadow = false; } });
        this.scene.add(root); g = { root, mat, age: 0 }; this.ghosts[this.ghostNext] = g;
      }
      const src: THREE.Object3D[] = [], dst: THREE.Object3D[] = [];
      this.root.traverse(o => src.push(o)); g.root.traverse(o => dst.push(o));
      for (let i = 0; i < src.length; i++) { dst[i].position.copy(src[i].position); dst[i].quaternion.copy(src[i].quaternion); dst[i].scale.copy(src[i].scale); }
      g.age = 0; this.ghostNext = (this.ghostNext + 1) % 4;
    }
    for (const g of this.ghosts) if (g) { g.age += dt; g.root.visible = g.age < 0.28; g.mat.opacity = 0.4 * (1 - g.age / 0.28); }
  }

  dispose() { this.scene.remove(this.root); for (const g of this.ghosts) if (g) this.scene.remove(g.root); }
}

/** Piecewise-linear lookup: [[tick, clip fraction], ...]. */
function along(keys: [number, number][], t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return x + ((y - x) * (t - a)) / (b - a); }
  return keys[keys.length - 1][1];
}
