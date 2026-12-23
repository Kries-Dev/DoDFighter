import * as THREE from 'three';

export type Rect = [page: number, x: number, y: number, w: number, h: number, ax: number, ay: number];
export interface Atlas { ppu: number; clips: Record<string, Rect[]>; tex: THREE.Texture[]; h: number[] }

/** Pictures travel inside the page as data: links, so they load without any network request. */
export async function texture(url: string, half = false): Promise<THREE.Texture> {
  const img = new Image(); img.src = url; await img.decode();
  let source: HTMLImageElement | HTMLCanvasElement = img;
  if (half) { source = document.createElement('canvas'); source.width = img.width >> 1; source.height = img.height >> 1; const g = source.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, source.width, source.height); }
  const t = new THREE.Texture(source); t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}
export async function atlas(data: { h: number[]; clips: unknown }, urls: string[], ppu: number, half: boolean): Promise<Atlas> {
  const tex: THREE.Texture[] = []; for (const u of urls) tex.push(await texture(u, half)); // one by one: gentler on memory
  return { ppu, clips: data.clips as Record<string, Rect[]>, tex, h: data.h };
}

export const PLANE = new THREE.PlaneGeometry(1, 1);
export const BLEND = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
export const quad = (m: THREE.Material, order: number) => { const q = new THREE.Mesh(PLANE, m); q.renderOrder = order; q.frustumCulled = false; return q; };
export const VERT = 'varying vec2 vUv; varying vec2 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }';

/** Depth lane to height on the screen, and the size at that depth. */
export const ground = (z: number) => -13 - z * 0.56;
export const depthScale = (z: number) => 0.94 + (0.12 * z) / 190;

const FRAG = `
uniform sampler2D map; uniform vec4 uR; uniform vec2 uTexel, uRimDir; uniform float uFlip, uSwap, uFlash, uAlpha, uMirror, uTime, uLit, uArc; uniform vec3 uRim, uAmb, uFlashColor;
varying vec2 vUv; varying vec2 vW;
vec4 at(vec2 p){ p = clamp(p, 0., 1.); return texture2D(map, vec2(uR.x + p.x * uR.z, uR.y - (1. - p.y) * uR.w)); }
void main(){
  vec2 p = vUv; p.x = mix(p.x, 1. - p.x, uFlip); float k = 1.;
  if (uMirror > .5) { p.x += (sin(vW.y * .9 + uTime * 5.) * .010 + sin(vW.y * .37 - uTime * 3.1) * .012) * (.4 + p.y); k = (.62 - p.y * .5) * (.8 + .2 * sin(vW.y * 1.7 + uTime * 4.)); }
  vec4 c = at(p); if (c.a < .004) discard; vec3 col = c.rgb / c.a;
  if (uSwap > 1.5) col = mix(col.bgr, vec3(col.b, col.g * .55, col.r * .8), .35);
  else if (uSwap > .5) { float d = smoothstep(.02, .16, col.b - max(col.r, col.g)); col = mix(col, vec3(col.b * 1.12, col.g * .42, col.r * .9), d); }
  // sword arcs keep their drawn streaks and take the fighter's colour
  if (uSwap < 1.5 && uArc > .5) { float t = smoothstep(.55, .85, min(col.r, min(col.g, col.b))); vec3 k2 = uSwap > .5 ? vec3(1., .72, .55) : vec3(.62, .84, 1.); float q = pow(max(col.r, max(col.g, col.b)), 3.5); col = mix(col, mix(k2 * .55, vec3(1.), q * .85) , t); }
  if (uLit > .5) {
    col = pow(col, vec3(.86)) * 1.08; col *= mix(vec3(1.), uAmb, .45);
    vec2 o = uRimDir * uTexel * vec2(mix(1., -1., uFlip), 1.); float e = clamp(c.a - at(p + o).a, 0., 1.), e2 = clamp(c.a - at(p + o * vec2(-1., .4)).a, 0., 1.);
    col += uRim * e * .62 + uRim.zxy * e2 * .12;
  }
  col = mix(col, uFlashColor, uFlash);
  gl_FragColor = vec4(col, 1.) * c.a * uAlpha * k;
}`;

export class Sprite {
  mat: THREE.ShaderMaterial; mesh: THREE.Mesh;
  constructor(public a: Atlas, order = 0, lit = false) {
    this.mat = new THREE.ShaderMaterial({ ...BLEND, vertexShader: VERT, fragmentShader: FRAG, uniforms: { map: { value: null }, uR: { value: new THREE.Vector4() }, uTexel: { value: new THREE.Vector2() }, uRimDir: { value: new THREE.Vector2(0.7, 0.7) },
      uFlip: { value: 0 }, uSwap: { value: 0 }, uFlash: { value: 0 }, uAlpha: { value: 1 }, uMirror: { value: 0 }, uTime: { value: 0 }, uLit: { value: lit ? 1 : 0 }, uArc: { value: 0 }, uRim: { value: new THREE.Vector3(1, 0.8, 0.5) }, uAmb: { value: new THREE.Vector3(1, 1, 1) }, uFlashColor: { value: new THREE.Vector3(1, 1, 1) } } });
    this.mesh = quad(this.mat, order);
  }
  get u() { return this.mat.uniforms; }
  /** Puts a frame with its anchor at x, y. squash < 0 mirrors it downward, for reflections. */
  set(clip: string, i: number, x: number, y: number, face: number, scale = 1, squash = 1) {
    const L = this.a.clips[clip], [pg, rx, ry, w, h, ax, ay] = L[Math.max(0, Math.min(L.length - 1, i | 0))], k = scale / this.a.ppu, u = this.u;
    u.map.value = this.a.tex[pg]; u.uR.value.set(rx / 4096, 1 - ry / this.a.h[pg], w / 4096, h / this.a.h[pg]); u.uTexel.value.set(8 / w, 8 / h); u.uFlip.value = face < 0 ? 1 : 0;
    this.mesh.scale.set(w * k, h * k * squash, 1); this.mesh.position.set(x + face * (w / 2 - ax) * k, y + (ay - h / 2) * k * squash, 0);
  }
}
