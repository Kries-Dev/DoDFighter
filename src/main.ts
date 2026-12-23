import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import darthnoxUrl from './assets/darthnox.glb?url&inline';
import { createMatch, Entry, step } from './sim/sim';
import { CHARACTERS } from './sim/moves';
import { Btn, Match, TICK_RATE } from './sim/types';
import { Effects } from './view/fx';
import { FighterView, loadModel, Model } from './view/fighter';
import { Input } from './view/input';
import { S } from './view/scale';
import { Sound } from './view/audio';
import { createStage } from './view/stage';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const coarse = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene(); scene.background = new THREE.Color(0x130d3a); scene.fog = new THREE.Fog(0x1d1450, 16, 34);
const camera = new THREE.PerspectiveCamera(27, 1, 0.5, 90);
scene.add(new THREE.HemisphereLight(0x8f8cff, 0x53305e, 1.5));
const key = new THREE.DirectionalLight(0xffe2c4, 2.7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
Object.assign(key.shadow.camera, { left: -11, right: 11, top: 6, bottom: -6, near: 1, far: 24 }); scene.add(key, key.target);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: coarse ? 2 : 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.55, 0.5, 1);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
let quality = Math.min(devicePixelRatio, coarse ? 1.5 : 2);
function resize() { composer.setPixelRatio(quality); renderer.setPixelRatio(quality); renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

const sound = new Sound(), fx = new Effects(); scene.add(fx.group);
const stage = createStage(renderer, scene, 1500, 190);
const models: Record<string, Model> = {};
let match: Match, views: FighterView[] = [], playing = false, paused = false, mode = 'duel', slots: number[] = [], endShown = false;

const MODES: Record<string, Entry[]> = {
  demo: [0, 1].map(team => ({ char: 'darthnox', team, cpu: true })),
  duel: [{ char: 'darthnox', team: 0, cpu: false }, { char: 'darthnox', team: 1, cpu: true }],
  local: [0, 1].map(team => ({ char: 'darthnox', team, cpu: false })),
  team: Array.from({ length: 6 }, (_, i) => ({ char: 'darthnox', team: i < 3 ? 0 : 1, cpu: i !== 0 })),
};

function start(name: string) {
  mode = name; playing = name !== 'demo'; paused = false; endShown = false;
  for (const v of views) v.dispose(); fx.reset();
  match = createMatch(MODES[name], (Math.random() * 4294967295) >>> 0);
  views = match.fighters.map(f => new FighterView(scene, models[f.char], f.team, f));
  slots = match.fighters.filter(f => !f.cpu).map(f => f.id);
  accumulator = 0; buildHud();
  $('#menu').hidden = playing; $('#hud').hidden = !playing; $('#touch').hidden = !(playing && coarse); $('#big').className = '';
  if (playing) { say('Fight!'); (document.activeElement as HTMLElement)?.blur(); }
}
function say(text: string, stay = false) { const b = $('#big'); b.textContent = text; b.className = ''; void b.offsetWidth; b.className = stay ? 'stay' : 'show'; }
function menu() { if (!playing) return; if (match.winner !== -1) { start('demo'); return; } paused = !paused; $('#menu').hidden = !paused; }

const bars = new Map<number, { el: HTMLElement; hp: HTMLElement; red: HTMLElement; mp: HTMLElement; box: HTMLElement }>();
function buildHud() {
  bars.clear(); $('#left').replaceChildren(); $('#right').replaceChildren();
  for (const f of match.fighters) {
    const n = slots.indexOf(f.id), who = f.cpu ? 'CPU' : slots.length > 1 ? `Player ${n + 1}` : 'You';
    const el = document.createElement('div'); el.className = 'bar' + (match.fighters.length > 2 && f.cpu ? ' small' : '');
    el.innerHTML = `<div class="n">${CHARACTERS[f.char].name}<em>${who}</em></div><div class="hp"><i class="r"></i><i class="h"></i></div><div class="mp"><i></i></div>`;
    $(f.team === 0 ? '#left' : '#right').append(el);
    bars.set(f.id, { el, hp: el.querySelector('.h')!, red: el.querySelector('.r')!, mp: el.querySelector('.mp i')!, box: el.querySelector('.hp')! });
  }
}
function drawHud() {
  for (const f of match.fighters) {
    const b = bars.get(f.id)!, c = CHARACTERS[f.char];
    b.hp.style.transform = `scaleX(${f.hp / c.hp})`; b.red.style.transform = `scaleX(${f.redHp / c.hp})`; b.mp.style.transform = `scaleX(${f.mp / c.mp})`;
    b.box.classList.toggle('low', f.hp < c.hp * 0.3); b.el.classList.toggle('gone', f.hp <= 0);
  }
}

const input = new Input(e => {
  sound.unlock();
  if (e.code === 'Escape') menu();
  if (e.code === 'KeyM' && !e.repeat) sound.muted = !sound.muted;
  if ((e.code === 'Enter' || e.code === 'Space') && playing && match.winner !== -1 && match.tick > match.overAt + 60) start(mode);
});
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.onclick = () => { sound.unlock(); start(b.dataset.mode!); });
addEventListener('pointerdown', () => { sound.unlock(); if (playing && match.winner !== -1 && match.tick > match.overAt + 60) start(mode); });
$('#pause').onclick = e => { e.stopPropagation(); menu(); };
document.querySelectorAll<HTMLButtonElement>('[data-b]').forEach(b => { const bit = Btn[b.dataset.b as keyof typeof Btn]; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); input.press(bit); }; b.onpointerup = b.onpointercancel = () => input.release(bit); });
{
  const stick = $('#stick'), knob = $('#stick i'), dirs = Btn.left | Btn.right | Btn.up | Btn.down;
  const move = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    knob.style.transform = `translate(${x * 44}px,${y * 44}px)`;
    const b = (x < -0.35 ? Btn.left : 0) | (x > 0.35 ? Btn.right : 0) | (y < -0.4 ? Btn.up : 0) | (y > 0.4 ? Btn.down : 0), old = input.touch & dirs;
    input.release(old & ~b); if (b & ~old) input.press(b & ~old);
  };
  stick.onpointerdown = e => { stick.setPointerCapture(e.pointerId); move(e); };
  stick.onpointermove = e => { if (stick.hasPointerCapture(e.pointerId)) move(e); };
  stick.onpointerup = stick.onpointercancel = () => { input.release(dirs); knob.style.transform = ''; };
}

let accumulator = 0, last = 0, time = 0, slow = 0;
const cam = { x: 15, y: 1.5, d: 13 };
function tick() {
  const inputs: Record<number, number> = {}; slots.forEach((id, i) => { inputs[id] = input.read(i); });
  step(match, inputs);
  match.fighters.forEach((f, i) => views[i].snap(f));
  for (const e of match.events) {
    const i = match.fighters.findIndex(f => f.id === e.who);
    // a hit shows in the attacker's color
    fx.event(e, i < 0 ? 0 : match.fighters[i].team);
    if (e.kind === 'hit' || e.kind === 'knock') views[i]?.hit(e.power);
    if (e.kind === 'ko') slow = 0.9;
    if (playing) sound.play(e);
  }
}
function aim(dt: number) {
  const alive = match.fighters.map((f, i) => ({ f, p: views[i].pos })).filter(o => o.f.hp > 0 || match.winner !== -1);
  let lo = 1e9, hi = -1e9, top = 0; for (const { p } of alive) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); top = Math.max(top, p.y); }
  const me = slots.length === 1 ? views[match.fighters.findIndex(f => f.id === slots[0])]?.pos : null;
  const span = Math.min(1000, hi - lo) * S, t = Math.tan((camera.fov * Math.PI) / 360) * 2;
  const d = Math.max(9.4, Math.min(19, (span + 4.2) / (t * camera.aspect))), half = (d * t * camera.aspect) / 2;
  let x = ((lo + hi) / 2) * S; if (me) x = Math.max(me.x * S - half + 1.6, Math.min(me.x * S + half - 1.6, x));
  x = Math.max(Math.min(half - 1.5, 15), Math.min(Math.max(31.5 - half, 15), x)); if (!playing || paused) x -= d * t * camera.aspect * 0.17;
  const k = 1 - Math.exp(-dt * 4.5); cam.x += (x - cam.x) * k; cam.d += (d - cam.d) * k; cam.y += (1.15 + Math.min(1.1, top * S * 0.35) + cam.d * 0.018 - cam.y) * k;
  const s = fx.shake, j = () => (Math.random() - 0.5) * s;
  camera.position.set(cam.x + j(), cam.y + cam.d * 0.17 + j(), 1.9 + cam.d); camera.lookAt(cam.x + j() * 0.5, cam.y, 1.9);
  key.target.position.set(cam.x, 0, 1.9); key.position.set(cam.x - 4.5, 9, 9);
}
let frames = 0, spent = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (now - last) / 1000 || 0); last = now; advance(real);
  // keep it smooth: lower the resolution when this machine can't hold ~50 frames a second
  frames++; spent += real; if (frames === 90) { if (spent / 90 > 0.021 && quality > 0.75) { quality = Math.max(0.75, quality * 0.8); resize(); } frames = 0; spent = 0; }
}
function advance(real: number, render = true) {
  slow = Math.max(0, slow - real); const dt = paused ? 0 : real * (slow > 0 ? 0.35 : 1); time += dt; accumulator += dt * TICK_RATE;
  while (accumulator >= 1) { accumulator--; tick(); }
  match.fighters.forEach((f, i) => views[i].update(f, accumulator, dt));
  fx.sync(match, accumulator, time, id => views[match.fighters.findIndex(f => f.id === id)].pos); fx.update(dt);
  aim(real); stage.update(cam.x, time); drawHud();
  if (match.winner !== -1 && match.tick > match.overAt + 45 && !endShown) {
    endShown = true;
    if (playing) say(match.winner === -2 ? 'Draw' : slots.length > 1 ? `Player ${match.winner + 1} wins` : match.winner === 0 ? 'You win' : 'You lose', true);
  }
  if (!playing && match.winner !== -1 && match.tick > match.overAt + 120) start('demo');
  if (render) composer.render(dt);
}

(async () => {
  try { models.darthnox = await loadModel(darthnoxUrl); } catch (e) { $('#load').textContent = 'The game could not start. Try another browser.'; throw e; }
  await stage.ready; resize(); start('demo'); $('#load').remove();
  if (location.hash === '#test') (window as unknown as Record<string, unknown>).dod = { start, advance, get match() { return match; }, input, views, camera };
  else requestAnimationFrame(t => { last = t; frame(t); });
})();
