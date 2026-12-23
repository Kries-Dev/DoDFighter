import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import noxData from './assets/hd/nox.json';
import kriesData from './assets/hd/kries.json';
import fxData from './assets/hd/fx.json';
import kfxData from './assets/hd/kfx.json';
import mathildeData from './assets/hd/mathilde.json';
import cod1ehData from './assets/hd/cod1eh.json';
import j4jc3Data from './assets/hd/j4jc3.json';
import godschalkData from './assets/hd/godschalk.json';
import mfxData from './assets/hd/mfx.json';
import gfxData from './assets/hd/gfx.json';
import { createMatch, practice, toMiddle, Entry, step } from './sim/sim';
import { CHARACTERS } from './sim/moves';
import { Btn, Match, TICK_RATE } from './sim/types';
import { Effects } from './view/fx';
import { FighterView } from './view/fighter';
import { Atlas, atlas, loading } from './view/atlas';
import { Input } from './view/input';
import { Sound } from './view/audio';
import { Street } from './view/street';
import { Menu, drill, pads } from './menu';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const coarse = matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the paintings keep their own colours
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05060f);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.16, 0.4, 0.86);
// last touch: a little contrast, soft dark corners, and colours split for a moment on a heavy hit
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uPunch: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float uPunch; varying vec2 vUv; void main(){ vec2 d = (vUv - .5) * uPunch * .0035; vec3 c = vec3(texture2D(tDiffuse, vUv + d).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - d).b); c = clamp(c, 0., 1.); c = mix(c, c * c * (3. - 2. * c), .22); float v = length((vUv - .5) * vec2(1.1, .95)); c *= 1. - .5 * smoothstep(.38, .86, v); gl_FragColor = vec4(c, 1.); }' });
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(grade);
let quality = Math.min(devicePixelRatio, coarse ? 1.5 : 2);
function resize() { composer.setPixelRatio(quality); renderer.setPixelRatio(quality); renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight); }
addEventListener('resize', resize);

const sound = new Sound('music/urban_jungle.mp3'), street = new Street(); street.onThunder = () => { if (playing) sound.thunder(); };
let fx: Effects; const art: Record<string, Atlas> = {};
let match: Match, views: FighterView[] = [], playing = false, paused = false, slots: number[] = [], endShown = false;

// The drawings of a fighter are heavy, so only those in the ring stay in memory.
interface Pack { ppu?: number; pages: number; h: number[]; clips: unknown }
const PACK: Record<string, { file: string; data: Pack; fx?: string }> = { darthnox: { file: 'nox', data: noxData }, kries: { file: 'kries', data: kriesData }, mathilde: { file: 'mathilde', data: mathildeData, fx: 'mfx' }, j4jc3: { file: 'j4jc3', data: j4jc3Data, fx: 'mfx' }, cod1eh: { file: 'cod1eh', data: cod1ehData, fx: 'gfx' }, godschalk: { file: 'godschalk', data: godschalkData, fx: 'gfx' } };
const FX: Record<string, Pack> = { mfx: mfxData, gfx: gfxData };
const sizes = new Map<Atlas, number>();
/** How large the drawings need to be on this screen: 7.4 pixels a unit is the original. */
const sharp = (crowd: number) => Math.min(1, Math.max(0.3, (Math.min(innerWidth, innerHeight, 1600) * quality * 1.25) / 290 / 7.4) * (crowd > 2 ? 0.72 : 1));
const drop = (a: Atlas) => { for (const t of a.tex) t.dispose(); sizes.delete(a); };
async function gather(chars: string[]) {
  const ids = [...new Set(chars)], size = sharp(ids.length), pages = new Set(ids.map(c => PACK[c].fx).filter(q => q) as string[]);
  const old = (a?: Atlas) => !a || sizes.get(a)! < size * 0.9 || (ids.length > 2 && sizes.get(a)! > size * 1.1);
  for (const c in art) if (!ids.includes(c) || old(art[c])) { drop(art[c]); delete art[c]; }
  for (const p in fx.art) if (!pages.has(p) || old(fx.art[p])) { drop(fx.art[p]); delete fx.art[p]; }
  const todo = ids.filter(c => !art[c]), more = [...pages].filter(p => !fx.art[p]); if (!todo.length && !more.length) return;
  const load = $('#load'); load.hidden = false; loading.done = 0; loading.total = more.length + todo.reduce((n, c) => n + PACK[c].data.pages, 0); loading.onStep();
  const get = async (file: string, d: Pack, ppu: number) => { const a = await atlas(d, d.pages > 1 || ppu !== 1 ? Array.from({ length: d.pages }, (_, i) => `art/${file}${i}.webp`) : [`art/${file}.webp`], ppu, size); sizes.set(a, size); for (const t of a.tex) renderer.initTexture(t); return a; };
  for (const p of more) fx.art[p] = await get(p, FX[p], 1);
  for (const c of todo) art[c] = await get(PACK[c].file, PACK[c].data, PACK[c].data.ppu!);
  load.hidden = true;
}

const pair = location.hash === '#test' ? ['darthnox', 'kries'] : Object.keys(PACK).sort(() => Math.random() - 0.5);
let demo: Entry[] = [{ char: pair[0], team: 0, cpu: true }, { char: pair[1], team: 1, cpu: true }];
let lineup = demo, busy = false;

async function start(entries: Entry[] | null, train = false) {
  if (busy) return; busy = true;
  // behind the menu the last two keep fighting, so nothing needs loading there
  if (entries) demo = [{ ...entries[0], cpu: true }, { ...entries.find(e => e.team === 1)!, cpu: true }];
  const next = entries ?? demo; for (const v of views) v.dispose(); views = []; fx.reset();
  try { await gather(next.map(e => e.char)); } catch (e) { $('#load').innerHTML = '<p>The drawings could not be loaded. Check the connection and reload.</p>'; throw e; }
  busy = false; playing = !!entries; lineup = next; paused = false; endShown = false;
  input.clear();
  match = createMatch(lineup, (Math.random() * 4294967295) >>> 0);
  if (train) practice(match, drill.does, drill.energy);
  views = []; sync();
  slots = match.fighters.filter(f => !f.cpu).map(f => f.id);
  accumulator = 0; combos.clear(); buildHud();
  $('#hud').hidden = !playing; $('#touch').hidden = !(playing && coarse); $('#big').className = '';
  if (playing) { menus.hide(); say(train ? 'Practice' : 'Fight!'); (document.activeElement as HTMLElement)?.blur(); } else menus.show(false);
}
/** One view for each fighter; helpers come and go during a match. */
function sync() {
  const old = new Map(views.map(v => [v.id, v]));
  views = match.fighters.map(f => { const v = old.get(f.id); old.delete(f.id); return v ?? new FighterView(scene, art[f.char], f.team, f); });
  for (const v of old.values()) v.dispose();
}
const resume = () => { paused = false; input.clear(); menus.hide(); $('#touch').hidden = !coarse; };
function say(text: string, stay = false) { const b = $('#big'); b.textContent = text; b.className = ''; void b.offsetWidth; b.className = stay ? 'stay' : 'show'; }
function menu() { if (menus.open) { menus.back(); return; } if (match.winner !== -1) { start(null); return; } paused = true; $('#touch').hidden = true; menus.show(true); }

const bars = new Map<number, { el: HTMLElement; hp: HTMLElement; red: HTMLElement; mp: HTMLElement; box: HTMLElement; ammo: HTMLElement | null }>();
function buildHud() {
  if (match.practice) { $('#sheet').innerHTML = menus.sheet(match.fighters[0].char); shownScore = ''; }
  bars.clear(); $('#left').replaceChildren(); $('#right').replaceChildren();
  for (const f of match.fighters) {
    const n = slots.indexOf(f.id), who = match.practice?.dummy === f.id ? 'Dummy' : f.cpu ? 'CPU' : slots.length > 1 ? `Player ${n + 1}` : 'You';
    const el = document.createElement('div'); el.className = 'bar' + (match.fighters.length > 2 && f.cpu ? ' small' : '');
    el.innerHTML = `<div class="n">${CHARACTERS[f.char].name}<em>${who}</em></div><div class="hp"><i class="r"></i><i class="h"></i></div><div class="mp"><i></i></div>${CHARACTERS[f.char].magazine ? '<div class="ammo"></div>' : ''}`;
    $(f.team === 0 ? '#left' : '#right').append(el);
    bars.set(f.id, { el, hp: el.querySelector('.h')!, red: el.querySelector('.r')!, mp: el.querySelector('.mp i')!, box: el.querySelector('.hp')!, ammo: el.querySelector('.ammo') });
  }
}
let shownScore = '';
function drawHud() {
  const p = playing ? match.practice : undefined, box = $('#drill'); box.hidden = $('#sheet').hidden = !p || menus.open;
  if (p) { const s = `<p><b>${p.last}</b>Last hit</p><p><b>${p.total}</b>Combo, ${p.hits} ${p.hits === 1 ? 'hit' : 'hits'}</p><p><b>${p.best}</b>Best combo</p>`; if (s !== shownScore) box.innerHTML = shownScore = s; }
  [0, 1].forEach(n => { const el = $(n ? '#comboR' : '#comboL'); if (el.innerHTML !== comboText[n] && time < comboUntil[n]) { el.innerHTML = comboText[n]; el.className = 'combo'; void el.offsetWidth; el.className = 'combo on'; } if (time > comboUntil[n]) { el.className = 'combo'; } });
  for (const f of match.fighters) {
    const b = bars.get(f.id), c = CHARACTERS[f.char];
    if (!b) continue;
    b.hp.style.transform = `scaleX(${f.hp / c.hp})`; b.red.style.transform = `scaleX(${f.redHp / c.hp})`; b.mp.style.transform = `scaleX(${f.mp / c.mp})`;
    b.box.classList.toggle('low', f.hp < c.hp * 0.3); b.el.classList.toggle('gone', f.hp <= 0);
    if (b.ammo && b.ammo.dataset.n !== String(f.ammo)) { b.ammo.dataset.n = String(f.ammo); b.ammo.innerHTML = '<b></b>'.repeat(f.ammo) + '<s></s>'.repeat(c.magazine! - f.ammo); }
  }
}

const input = new Input(e => {
  sound.unlock();
  if (e.code === 'Escape') menu();
  if (e.code === 'KeyM' && !e.repeat && !input.uses('KeyM')) { sound.muted = !sound.muted; if (menus.open) menus.draw(); }
  if (menus.open) menus.key(e);
  if ((e.code === 'Enter' || e.code === 'Space') && playing && match.winner !== -1 && match.tick > match.overAt + 60) start(lineup);
});
input.active = () => playing && !menus.open;
const menus = new Menu(input, { fight: (e, train) => { sound.unlock(); start(e, train); }, resume,
  practising: () => playing && !!match.practice, drill: () => { if (match.practice) { match.practice.does = drill.does; match.practice.energy = drill.energy; } }, middle: () => { toMiddle(match); fx.reset(); combos.clear(); resume(); }, quit: () => start(null), sound, pads: () => {} }); pads.load();
addEventListener('pointerdown', () => { sound.unlock(); if (playing && match.winner !== -1 && match.tick > match.overAt + 60) start(lineup); });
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
const cam = { x: 800, h: 300 };
// hits in a row on one fighter, shown on the side of the one who deals them
const combos = new Map<number, number>();
let comboText = ['', ''], comboUntil = [0, 0];
function tick() {
  const inputs: Record<number, number> = {}; slots.forEach((id, i) => { inputs[id] = input.read(i); });
  step(match, inputs);
  if (views.length !== match.fighters.length || views.some((v, i) => v.id !== match.fighters[i].id)) sync();
  match.fighters.forEach((f, i) => views[i].snap(f));
  for (const f of match.fighters) if (['idle', 'walk', 'run', 'getup', 'defend', 'dead'].includes(f.state)) combos.delete(f.id);
  for (const e of match.events) {
    const i = match.fighters.findIndex(f => f.id === e.who);
    // a hit shows in the attacker's color
    fx.event(e, i < 0 ? 0 : match.fighters[i].team);
    if (e.kind === 'hit' || e.kind === 'knock') views[i]?.hit(e.power);
    if (e.kind === 'hit' || e.kind === 'knock' || e.kind === 'wall') {
      street.excite(e.kind === 'hit' ? 0.4 : 1); const n = (combos.get(e.who) ?? 0) + (e.kind === 'wall' ? 0 : 1); combos.set(e.who, n);
      const side = 1 - match.fighters[i].team; if (playing && (n > 1 || e.kind === 'wall')) { comboText[side] = (n > 1 ? `<b>${n}</b> hits` : '') + (e.kind === 'wall' ? ' <u>Wall bounce!</u>' : ''); comboUntil[side] = time + 1.3; }
    }
    if (e.kind === 'ko') { slow = 0.9; street.excite(1.6); }
    if (playing) sound.play(e);
  }
}
function aim(dt: number) {
  const alive = match.fighters.map((f, i) => ({ f, p: views[i].pos })).filter(o => o.f.hp > 0 || match.winner !== -1);
  let lo = 1e9, hi = -1e9, top = 0; for (const { p } of alive) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); top = Math.max(top, p.y); }
  const me = slots.length === 1 ? views[match.fighters.findIndex(f => f.id === slots[0])]?.pos : null;
  const aspect = innerWidth / innerHeight, span = Math.min(720, hi - lo);
  let h = Math.max(286, Math.min(365, Math.max((span + 190) / aspect, 200 + top * 0.9))); if (!playing || paused) h = 330;
  const half = (h * aspect) / 2; let x = (lo + hi) / 2; if (me) x = Math.max(me.x - half + 95, Math.min(me.x + half - 95, x));
  if (!playing || paused) x -= half * 0.32;
  const k = 1 - Math.exp(-dt * 4.5); cam.x += (x - cam.x) * k; cam.h += (h - cam.h) * k;
  const H = cam.h * (1 - fx.zoom * 0.035), W = H * aspect; cam.x = W >= 1600 ? 800 : Math.max(W / 2, Math.min(1600 - W / 2, cam.x));
  const s = fx.shake, X = cam.x + (Math.random() - 0.5) * s, Y = H / 2 - 134 + (Math.random() - 0.5) * s;
  camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2; camera.position.set(X, Y, 5); camera.updateProjectionMatrix();
  grade.uniforms.uPunch.value = Math.min(1, fx.zoom); return { x: X, y: Y, w: W, h: H };
}
// the fight behind the menu starts again without touching the menu
function restartDemo() { for (const v of views) v.dispose(); fx.reset(); match = createMatch(demo, (Math.random() * 4294967295) >>> 0); views = []; sync(); accumulator = 0; endShown = false; combos.clear(); buildHud(); }
let frames = 0, spent = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (now - last) / 1000 || 0); last = now; advance(real);
  // keep it smooth: lower the resolution when this machine can't hold ~50 frames a second
  frames++; spent += real; if (frames === 90) { if (spent / 90 > 0.021 && quality > 0.75) { quality = Math.max(0.75, quality * 0.8); resize(); } frames = 0; spent = 0; }
}
function advance(real: number, render = true) {
  if (busy) return;
  sound.mood = !playing ? 0.6 : paused ? 0.35 : 1;
  slow = Math.max(0, slow - real); const dt = paused ? 0 : real * (slow > 0 ? 0.35 : 1); time += dt; accumulator += dt * TICK_RATE;
  while (accumulator >= 1) { accumulator--; tick(); }
  match.fighters.forEach((f, i) => views[i].update(f, accumulator, dt, time, street, fx.glow, f.state === 'held' ? match.fighters.find(o => o.hold === f.id) : undefined));
  fx.sync(match, accumulator, time, dt, id => views[match.fighters.findIndex(f => f.id === id)].pos); fx.update(dt);
  street.update(aim(real), time, dt, match); drawHud();
  if (match.winner !== -1 && match.tick > match.overAt + 45 && !endShown) {
    endShown = true;
    if (playing) say(match.winner === -2 ? 'Draw' : slots.length > 1 ? `Player ${match.winner + 1} wins` : match.winner === 0 ? 'You win' : 'You lose', true);
  }
  if (!playing && match.winner !== -1 && match.tick > match.overAt + 120) restartDemo();
  if (render) composer.render(dt);
}

(async () => {
  try {
    // the full-size drawings only where the screen can show them
    const half = coarse || Math.min(screen.width, screen.height) * devicePixelRatio < 1000 || renderer.capabilities.maxTextureSize < 4096 ? 0.5 : 1;
    loading.total = 8; loading.onStep = () => { const p = Math.min(100, Math.round((loading.done / loading.total) * 100)); $('#load b').style.width = p + '%'; };
    const effects = await atlas(fxData, ['art/fx.webp'], 1, half), dark = await atlas(kfxData, ['art/kfx.webp'], 1, half); await street.load(scene, effects, half); fx = new Effects(effects, dark); scene.add(fx.group);
    for (const a of [effects, dark]) for (const t of a.tex) renderer.initTexture(t);
  } catch (e) { $('#load').textContent = 'The game could not start. Try another browser.'; throw e; }
  resize(); await start(null);
  if (location.hash === '#test') (window as unknown as Record<string, unknown>).dod = { start, menus, advance, get match() { return match; }, input, views, camera };
  else requestAnimationFrame(t => { last = t; frame(t); });
})();
