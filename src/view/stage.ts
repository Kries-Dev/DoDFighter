import * as THREE from 'three';
import skyline from '../assets/skyline.webp';
import { S } from './scale';

// Rooftop at night: the painted skyline far behind, everything the fighters touch is real 3D.
export interface Stage { group: THREE.Group; update(cameraX: number, time: number): void; ready: Promise<void> }

function rand(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

function floorTextures() {
  const W = 2048, H = 512, r = rand(77);
  const make = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const color = make(), rough = make(), bump = make();
  const g = color.getContext('2d')!, q = rough.getContext('2d')!, b = bump.getContext('2d')!;
  g.fillStyle = '#15122a'; g.fillRect(0, 0, W, H);
  q.fillStyle = 'rgb(200,200,200)'; q.fillRect(0, 0, W, H);
  b.fillStyle = '#333'; b.fillRect(0, 0, W, H);
  const T = 64, palette = ['#4a3f74', '#3d4a80', '#574078', '#6a3f6e', '#3a5578', '#5a4a6a', '#454a78'];
  for (let y = 0; y < H / T; y++) for (let x = 0; x < W / T; x++) {
    const px = x * T, py = y * T, m = 1.5 + r();
    g.fillStyle = palette[Math.floor(r() * palette.length)]; g.fillRect(px + m, py + m, T - 2 * m, T - 2 * m);
    const shade = 110 + r() * 70; b.fillStyle = `rgb(${shade},${shade},${shade})`; b.fillRect(px + m, py + m, T - 2 * m, T - 2 * m);
    if (r() < 0.2) { // a painted flower tile
      g.save(); g.translate(px + T / 2, py + T / 2); g.rotate(r() * 1.5);
      g.fillStyle = r() < 0.5 ? '#c08a4e' : '#4e9aa6'; g.globalAlpha = 0.75;
      for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.ellipse(0, 14, 6, 12, 0, 0, 7); g.fill(); }
      g.fillStyle = '#e8c880'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.restore();
    }
    for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(0,0,0,${r() * 0.13})`; g.fillRect(px + r() * T, py + r() * T, 2 + r() * 12, 1 + r() * 5); }
  }
  for (let k = 0; k < 46; k++) { // cracks
    let x = r() * W, y = r() * H, a = r() * 7;
    for (const c of [g, b]) { c.strokeStyle = 'rgba(6,4,16,.8)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); }
    for (let n = 0; n < 9; n++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y); b.lineTo(x, y); }
    g.stroke(); b.stroke();
  }
  for (let k = 0; k < 34; k++) { // puddles: smooth and dark
    const x = r() * W, y = r() * H, w = 40 + r() * 120, h = 10 + r() * 24;
    for (const [c, inner] of [[q, 'rgba(12,12,12,1)'], [g, 'rgba(8,8,30,.55)'], [b, 'rgba(120,120,120,1)']] as const) {
      const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, inner); grad.addColorStop(0.72, inner); grad.addColorStop(1, 'rgba(0,0,0,0)');
      c.save(); c.translate(x, y); c.scale(w, h); c.fillStyle = grad; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore();
    }
  }
  const tex = (c: HTMLCanvasElement, srgb = false) => {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  return { map: tex(color, true), roughnessMap: tex(rough), bumpMap: tex(bump) };
}

export function createStage(renderer: THREE.WebGLRenderer, scene: THREE.Scene, width: number, depth: number): Stage {
  const group = new THREE.Group(), w = width * S, d = depth * S;
  let done!: () => void; const ready = new Promise<void>(res => (done = res));

  const skyMat = new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, color: 0xd8d8e8 });
  const skyW = 33, sky = new THREE.Mesh(new THREE.PlaneGeometry(skyW, skyW * 658 / 1672), skyMat);
  sky.position.set(w / 2, 4.35, -9); group.add(sky);
  new THREE.TextureLoader().load(skyline, t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; skyMat.map = t; skyMat.needsUpdate = true;
    const env = new THREE.Texture(t.image); env.colorSpace = THREE.SRGBColorSpace; env.mapping = THREE.EquirectangularReflectionMapping; env.needsUpdate = true;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(env).texture; scene.environmentIntensity = 0.9; pmrem.dispose(); done();
  }, undefined, () => done());

  const tex = floorTextures(), fw = w + 16, fd = d + 5.2;
  for (const t of Object.values(tex)) t.repeat.set(fw / 20.48 * 1.4, fd / 5.12 * 1.4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), new THREE.MeshStandardMaterial({ ...tex, bumpScale: 1.2, metalness: 0.08, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(w / 2, 0, d / 2 + 1.2); floor.receiveShadow = true; group.add(floor);

  const concrete = new THREE.MeshStandardMaterial({ color: 0x4b4268, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x1a1730, roughness: 0.5, metalness: 0.6 });
  const box = (bw: number, bh: number, bd: number, x: number, y: number, z: number, m: THREE.Material = concrete, ry = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; group.add(b); return b;
  };
  const back = -1.35;
  box(fw, 0.42, 0.3, w / 2, 0.21, back); box(fw, 0.07, 0.42, w / 2, 0.45, back, new THREE.MeshStandardMaterial({ color: 0x6b5f8e, roughness: 0.7 }));
  for (let x = -7; x < w + 8; x += 1.9) box(0.05, 0.75, 0.05, x, 0.82, back, metal);
  box(fw, 0.045, 0.045, w / 2, 1.2, back, metal); box(fw, 0.03, 0.03, w / 2, 0.85, back, metal);

  // lamp posts, their light pools and a string of bulbs between them
  const bulbs: THREE.MeshBasicMaterial[] = [];
  const posts = [2.2, w / 3 + 0.9, (2 * w) / 3 - 0.9, w - 2.2];
  const glow = (hex: number, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
  posts.forEach((x, i) => {
    box(0.09, 3.3, 0.09, x, 1.65, back + 0.05, metal); box(0.09, 0.07, 0.8, x, 3.28, back + 0.4, metal);
    const warm = i % 2 === 0, lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), glow(warm ? 0xffb35c : 0xff5fc0, 3.2));
    lamp.position.set(x, 3.14, back + 0.75); group.add(lamp);
    const l = new THREE.PointLight(warm ? 0xffa850 : 0xff50b8, 26, 11, 1.7); l.position.copy(lamp.position); l.position.y -= 0.15; l.position.z += 0.2; group.add(l);
  });
  const colors = [0xffc46b, 0xff7ab8, 0x7ad8ff, 0xffe49a];
  for (let i = 0; i + 1 < posts.length; i++) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 20; k++) { const u = k / 20; pts.push(new THREE.Vector3(posts[i] + (posts[i + 1] - posts[i]) * u, 3.2 - Math.sin(Math.PI * u) * 0.75, back + 0.05)); }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.012, 5), metal));
    for (let k = 1; k < 20; k += 1) {
      const m = glow(colors[k % 4], 1.8); m.userData = { base: m.color.clone(), k }; bulbs.push(m);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), m); b.position.copy(pts[k]); b.position.y -= 0.06; group.add(b);
    }
  }
  // clutter behind the lane
  const wood = new THREE.MeshStandardMaterial({ color: 0x6d4a35, roughness: 0.9 });
  box(0.7, 0.7, 0.55, 6.1, 0.35, -0.95, wood, 0.12); box(0.55, 0.5, 0.45, 6.75, 0.25, -0.98, wood, -0.2); box(0.5, 0.45, 0.45, 6.2, 0.92, -0.97, wood, 0.4);
  box(1.5, 0.95, 0.6, w - 7, 0.48, -0.98, new THREE.MeshStandardMaterial({ color: 0x59618a, roughness: 0.45, metalness: 0.5 }));
  for (let k = 0; k < 6; k++) box(1.36, 0.03, 0.02, w - 7, 0.18 + k * 0.13, -0.67, metal);
  const leaf = new THREE.MeshStandardMaterial({ color: 0x2f7d5b, roughness: 0.7, side: THREE.DoubleSide }), r = rand(5);
  for (const x of [0.6, 9.2, w / 2 + 1.2, w - 9.6, w - 0.7]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.4, 14), new THREE.MeshStandardMaterial({ color: 0xa3563f, roughness: 0.8 }));
    pot.position.set(x, 0.2, -0.95); pot.castShadow = true; group.add(pot);
    for (let k = 0; k < 13; k++) {
      const len = 0.55 + r() * 0.6, geo = new THREE.PlaneGeometry(0.11, len, 1, 5); geo.translate(0, len / 2, 0);
      const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / len; p.setZ(i, u * u * len * 0.6); p.setX(i, p.getX(i) * (1 - u * 0.85) * (0.5 + u * 2 > 1 ? 1 : 0.5 + u * 2)); }
      geo.computeVertexNormals();
      const l = new THREE.Mesh(geo, leaf); l.position.set(x, 0.38, -0.95); l.rotation.set(0, r() * 7, 0); l.castShadow = true; group.add(l);
    }
  }
  scene.add(group);
  return { group, ready, update(cameraX, time) {
    sky.position.x = w / 2 + (cameraX - w / 2) * 0.72;
    for (const b of bulbs) b.color.copy(b.userData.base).multiplyScalar(0.8 + 0.35 * Math.sin(time * 1.7 + b.userData.k * 2.1));
  } };
}
