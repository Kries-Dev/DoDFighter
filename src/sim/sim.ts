import { Btn, Fighter, GameEvent, Match, Practice, Shot } from './types';
import { CHARACTERS, Hit, Move, SHOTS, ShotSpec } from './moves';
import { think } from './ai';

const GRAVITY = 1.7;
const body = (f: Fighter): [number, number, number, number] => [-17, 17, 0, CHARACTERS[f.char].tall ?? 78];
const LYING_TICKS = 24;
const EDGE = 42;
const WALL = { speed: 6, ticks: 9, dmg: 15, max: 2, vx: 5.5, vy: 9 };
const JUGGLE_MAX = 12;
export const SHADOW_TICKS = 75;

export interface Entry { char: string; team: number; cpu: boolean }

export function createMatch(entries: Entry[], seed: number): Match {
  const m: Match = { tick: 0, rng: (seed >>> 0) || 1, nextId: 1, width: 1600, depth: 190,
    fighters: [], shots: [], winner: -1, overAt: 0, events: [] };
  const counts: Record<number, number> = {};
  for (const e of entries) {
    const n = counts[e.team] = (counts[e.team] ?? 0) + 1;
    const size = entries.filter(o => o.team === e.team).length;
    const side = e.team === 0 ? -1 : 1;
    m.fighters.push(fighter(m, e, m.width / 2 + side * (170 + (n % 2) * 40), (m.depth * n) / (size + 1), side === -1 ? 1 : -1));
  }
  return m;
}

function fighter(m: Match, e: Entry, x: number, z: number, face: 1 | -1): Fighter {
  const c = CHARACTERS[e.char];
  return { id: m.nextId++, char: e.char, team: e.team, cpu: e.cpu, x, y: 0, z, vx: 0, vy: 0, vz: 0, face, state: 'idle', t: 0, move: '', hits: {},
    hp: c.hp, redHp: c.hp, mp: 200, guard: 0, stagger: 0, wall: 0, juggle: 0, invuln: 0, freeze: 0, buttons: 0, taps: [], buffer: 0,
    hurtSide: 0, charge: 0, shadow: null, slow: 0, hold: 0, ammo: c.magazine ?? 0, reload: 0, shot: 0, shotUntil: 0, summon: 0, ai: { until: 0, buttons: 0 } };
}

/** Turns a fresh match into practice: the first fighter of team 2 becomes the dummy. */
export function practice(m: Match, does: Practice['does'], energy: boolean) {
  m.practice = { dummy: m.fighters.find(f => f.team === 1)!.id, does, energy, last: 0, total: 0, hits: 0, best: 0, over: true };
  toMiddle(m);
}
/** Puts both back in the middle of the street. */
export function toMiddle(m: Match) {
  m.shots = []; m.fighters = m.fighters.filter(f => !f.summon);
  for (const f of m.fighters) {
    enter(f, 'idle'); const side = f.team === 0 ? -1 : 1;
    f.x = m.width / 2 + side * 36; f.z = m.depth / 2; f.y = f.vx = f.vy = f.vz = 0; f.face = side === -1 ? 1 : -1;
    f.hold = f.stagger = f.juggle = f.wall = f.freeze = f.invuln = f.slow = f.guard = 0; f.shadow = null;
  }
}
const CALM: Fighter['state'][] = ['idle', 'walk', 'run', 'skid'];
const RELOAD = 240;       // eight seconds without attacking, jumping, blocking or being hit
const BULLETS = 2;        // as many as can hit one fighter before he is back on his feet
const REELING: Fighter['state'][] = ['hurt', 'fall', 'wall', 'lie', 'held', 'dizzy'];
function drill(m: Match, p: Practice) {
  for (const f of m.fighters) {
    if (f.summon) continue;
    const c = CHARACTERS[f.char], reeling = REELING.includes(f.state);
    if (!reeling) { f.hp = f.redHp = c.hp; if (f.id === p.dummy) p.over = true; }
    if (p.energy) f.mp = c.mp;
  }
}
function score(m: Match, o: Fighter, dmg: number, hit: number) {
  const p = m.practice; if (!p || o.id !== p.dummy) return;
  if (p.over) { p.over = false; p.total = p.hits = 0; }
  if (hit) p.last = dmg;
  p.total += dmg; p.hits += hit; p.best = Math.max(p.best, p.total);
}
function dummyButtons(m: Match, f: Fighter, does: Practice['does']): number {
  if (does === 'fight') return think(m, f);
  const foe = m.fighters.find(o => o.team !== f.team && !o.summon);
  if (foe && ['idle', 'walk', 'defend'].includes(f.state)) f.face = foe.x >= f.x ? 1 : -1;
  return does === 'block' ? Btn.defend : does === 'jump' && f.state === 'idle' && f.t > 8 ? Btn.jump : 0;
}

export const cloneMatch = (m: Match): Match => structuredClone(m);

// xorshift32: the same sequence on every machine
export function random(m: Match): number {
  let r = m.rng;
  r ^= r << 13; r ^= r >>> 17; r ^= r << 5;
  m.rng = r >>> 0;
  return m.rng / 4294967296;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

function emit(m: Match, kind: GameEvent['kind'], f: { x: number; y: number; z: number; face: number; id: number }, dx = 0, dy = 40, power = 1) {
  m.events.push({ kind, x: f.x + dx * f.face, y: f.y + dy, z: f.z, face: f.face, power, who: f.id });
}

function enter(f: Fighter, state: Fighter['state'], move = '') {
  f.state = state; f.t = 0; f.move = move; f.hits = {};
}

const moveOf = (f: Fighter): Move | null => (f.state === 'move' ? CHARACTERS[f.char].moves[f.move] : null);

/** Advances the match one tick. inputs: buttons held per fighter id (CPU fighters decide for themselves). */
export function step(m: Match, inputs: Record<number, number>): void {
  m.tick++;
  m.events = [];
  const held: Record<number, number> = {};
  for (const f of m.fighters) held[f.id] = m.practice?.dummy === f.id ? dummyButtons(m, f, m.practice.does) : f.cpu ? think(m, f) : (inputs[f.id] ?? 0);
  for (const f of m.fighters) control(m, f, held[f.id]);
  for (const f of m.fighters) physics(m, f);
  grips(m);
  for (const f of m.fighters) if (f.shadow && (++f.shadow.t > SHADOW_TICKS || f.hp <= 0)) f.shadow = null;
  for (const s of m.shots) fly(m, s);
  for (const f of m.fighters) attack(m, f);
  for (const s of m.shots) shotHits(m, s);
  clash(m);
  m.shots = m.shots.filter(s => !s.dead);
  separate(m);
  for (const f of m.fighters) if (f.summon && (--f.summon === 0 || f.hp <= 0 || m.winner !== -1)) { f.summon = -1; emit(m, 'swap', f, 0, 40); }
  if (m.fighters.some(f => f.summon < 0)) m.fighters = m.fighters.filter(f => f.summon >= 0);
  if (m.practice) drill(m, m.practice);
  if (m.winner === -1) {
    const alive = [...new Set(m.fighters.filter(f => f.hp > 0 && !f.summon).map(f => f.team))];
    if (alive.length <= 1) { m.winner = alive.length ? alive[0] : -2; m.overAt = m.tick; }
  }
}

/** Shots in flight: arcs, steering, and the ones that stay with their owner. */
function fly(m: Match, s: Shot) {
  const k = SHOTS[s.kind]; s.t++;
  if (s.t === k.stop) s.vx = 0;
  if (k.follow) {
    const o = m.fighters.find(f => f.id === s.owner);
    if (!o || o.state !== 'move' || o.move !== s.by || o.hp <= 0) { s.dead = true; return; }
    s.x = o.x + o.face * s.off; s.z = o.z; s.y = o.y;
  }
  if (k.homing) {
    let goal: Fighter | null = null, best = 1e9;
    for (const o of m.fighters) {
      if (o.hp <= 0 || (k.heal ? o.team !== s.team || o.summon : o.team === s.team || !canBeHit(o))) continue;
      const d = k.heal ? (o.hp / CHARACTERS[o.char].hp) * 1000 + Math.abs(o.x - s.x) * 0.01 : Math.abs(o.x - s.x) + Math.abs(o.z - s.z) * 2;
      if (d < best) { best = d; goal = o; }
    }
    if (goal && s.t > 6) {
      const dx = goal.x - s.x, dz = goal.z - s.z;
      s.vx = clamp(s.vx + Math.sign(dx) * k.homing * 0.45, -k.vx, k.vx); s.vz = clamp(dz * 0.2, -k.homing * 1.6, k.homing * 1.6);
      s.y += ((goal.y > 0 ? goal.y * 0.7 : 0) - s.y) * 0.12;
      if (Math.abs(s.vx) > 1) s.face = s.vx > 0 ? 1 : -1;
    }
  }
  s.x += s.vx; s.z = clamp(s.z + s.vz, 0, m.depth);
  if (k.g) {
    s.y += s.vy; s.vy -= k.g;
    if (s.y <= 0) { s.y = 0; s.dead = true; m.events.push({ kind: s.kind === 'safe' ? 'slam' : 'step', x: s.x, y: 0, z: s.z, face: 1, power: 1, who: s.owner }); }
  }
  if (s.t >= k.life || s.x < -340 || s.x > m.width + 340) s.dead = true;
}

/** Moves whoever is in somebody's grip, and lets go when the grip is broken. */
function grips(m: Match) {
  for (const f of m.fighters) {
    if (!f.hold) continue;
    const o = m.fighters.find(p => p.id === f.hold), v = moveOf(f);
    if (!o || o.state !== 'held' || !v || (!v.carry && !v.reel)) { f.hold = 0; continue; }
    if (v.carry === 'swing') { const a = f.t * 0.62; o.x = clamp(f.x + f.face * Math.cos(a) * 66, EDGE, m.width - EDGE); o.z = clamp(f.z + Math.sin(a) * 15, 0, m.depth); o.y = 16; o.face = Math.cos(a) * f.face > 0 ? -1 : 1; }
    if (v.carry === 'drop') { o.x = f.x + f.face * 14; o.z = Math.max(0, f.z - 1); o.y = f.y + 4; o.face = f.face === 1 ? -1 : 1; }
    if (v.reel) {
      const gap = Math.abs(o.x - f.x); o.x += (f.x > o.x ? 1 : -1) * Math.min(v.reel, Math.max(0, gap - 46)); o.y = Math.max(0, o.y - 6); o.z += clamp(f.z - o.z, -2, 2);
      if (gap <= 47) { f.hold = 0; enter(o, 'dizzy'); enter(f, 'idle'); }
    }
    if (v.release && f.t >= v.release.at) letGo(m, f, o, v.release.dmg, v.release.vx, v.release.vy);
  }
  for (const o of m.fighters) if (o.state === 'held' && !m.fighters.some(f => f.hold === o.id)) { enter(o, 'fall'); o.vy = 3; o.y = Math.max(o.y, 0.1); }
}
function letGo(m: Match, f: Fighter, o: Fighter, dmg: number, vx: number, vy: number) {
  f.hold = 0; o.y = Math.max(o.y, 0.1); o.x = clamp(f.x + f.face * 40, EDGE, m.width - EDGE); o.z = clamp(o.z, 0, m.depth);
  strike(m, o, f.x, f.face, { from: 0, to: 0, box: [0, 0, 0, 0], dmg, stagger: 90, push: vx, lift: vy, stop: 6, unblockable: true }, null);
  f.freeze = 6;
}

function control(m: Match, f: Fighter, held: number) {
  const pressed = held & ~f.buttons;
  f.buttons = held;
  for (const b of Object.values(Btn)) if (pressed & b) f.taps.push(b * 1000000 + (m.tick % 1000000));
  if (f.taps.length > 6) f.taps.splice(0, f.taps.length - 6);
  if (pressed & Btn.attack) f.buffer = m.tick + 6;
  if (f.freeze > 0) return;

  const c = CHARACTERS[f.char];
  f.t++;
  if (f.invuln > 0) f.invuln--;
  if (f.slow > 0) f.slow--;
  if (c.magazine && f.ammo < c.magazine) {
    if (!CALM.includes(f.state)) f.reload = 0;
    else if (++f.reload >= RELOAD) { f.ammo = c.magazine; f.reload = 0; emit(m, 'click', f, 20, 50); }
  }
  if (f.shot && m.tick > f.shotUntil && !REELING.includes(f.state)) f.shot = 0;
  if (f.guard > 0 && m.tick % 3 === 0) f.guard--;
  if (f.stagger > 0 && f.state !== 'hurt') f.stagger = Math.max(0, f.stagger - 1);
  if (f.hp > 0) {
    if (m.tick % 12 === 0 && f.hp < f.redHp) f.hp = Math.min(f.redHp, f.hp + 1);
    if (m.tick % 3 === 0) f.mp = Math.min(c.mp, f.mp + (f.hp < c.hp / 3 ? 3 : 2));
  }

  const dx = (held & Btn.right ? 1 : 0) - (held & Btn.left ? 1 : 0);
  const dz = (held & Btn.down ? 1 : 0) - (held & Btn.up ? 1 : 0);
  const special = specialInput(m, f, pressed);

  switch (f.state) {
    case 'idle': case 'walk': {
      if (startSpecial(m, f, special)) return;
      if (pressed & Btn.jump) { enter(f, 'squat'); return; }
      if (f.buffer >= m.tick) { startAttack(m, f); return; }
      if (pressed & Btn.defend) { enter(f, 'defend'); f.vx = f.vz = 0; return; }
      if (dx && doubleTap(m, f, dx > 0 ? Btn.right : Btn.left, pressed)) { f.face = dx as 1 | -1; enter(f, 'run'); return; }
      const pace = f.slow > 0 ? 0.45 : 1; f.vx = dx * c.walk * pace; f.vz = dz * c.walkZ * pace;
      if (dx) f.face = dx as 1 | -1;
      const want = dx || dz ? 'walk' : 'idle';
      if (f.state !== want) enter(f, want);
      return;
    }
    case 'run': {
      if (startSpecial(m, f, special)) return;
      f.vx = f.face * c.run * (f.slow > 0 ? 0.45 : 1); f.vz = dz * c.runZ;
      if (f.t % 7 === 0) emit(m, 'step', f, -6, 0);
      if (pressed & Btn.jump) { f.vy = c.dashV; f.vx = f.face * c.dashVx; f.vz = dz * c.jumpVz; f.y = 0.1; enter(f, 'dash'); emit(m, 'jump', f, 0, 0); return; }
      if (f.buffer >= m.tick) { startMove(m, f, 'runSlash'); return; }
      if (pressed & Btn.defend) { enter(f, 'roll'); f.invuln = 12; if (f.char === 'kries') { leaveShadow(f); emit(m, 'swap', f, 0, 40); } return; }
      if (dx === -f.face) { enter(f, 'skid'); emit(m, 'step', f, 12, 0, 2); }
      return;
    }
    case 'skid':
      f.vx *= 0.78; f.vz = 0;
      if (f.t >= 8) enter(f, 'idle');
      return;
    case 'squat':
      f.vx *= 0.5; f.vz *= 0.5;
      if (f.t >= 3) {
        f.vy = c.jumpV; f.vx = dx * c.jumpVx; f.vz = dz * c.jumpVz; f.y = 0.1;
        if (dx) f.face = dx as 1 | -1;
        enter(f, 'air'); emit(m, 'jump', f, 0, 0);
      }
      return;
    case 'air': case 'dash':
      if (f.buffer >= m.tick) { startMove(m, f, f.state === 'dash' ? 'dashSlash' : 'airSlash'); return; }
      if (f.state === 'air' && dx) f.face = dx as 1 | -1;
      return;
    case 'land':
      f.vx *= 0.6; f.vz = 0;
      if (f.t >= 5) enter(f, 'idle');
      return;
    case 'roll':
      f.vx = f.face * (c.step ?? 9) * (f.t < 12 ? 1 : 0.4); f.vz = dz * 1.5;
      if (f.t >= 16) enter(f, 'idle');
      return;
    case 'defend':
      f.vx *= 0.7; f.vz = 0;
      if (startSpecial(m, f, special)) return;
      if (dx) f.face = dx as 1 | -1;
      if (!(held & Btn.defend) && f.t > 8) enter(f, 'idle');
      return;
    case 'hurt':
      f.vx *= 0.82; f.vz *= 0.8;
      if (f.t >= 12) { enter(f, 'idle'); }
      return;
    case 'held': f.vx = f.vy = f.vz = 0; return;
    case 'dizzy': f.vx = f.vz = 0; if (f.t >= 34) enter(f, 'idle'); return;
    case 'wall':          // stuck against the wall for a moment, open to a follow-up, then back into the fight
      f.vx = f.vz = 0;
      if (f.t >= WALL.ticks) { enter(f, 'fall'); f.vx = f.face * WALL.vx; f.vy = WALL.vy; }
      return;
    case 'lie':
      f.wall = f.juggle = f.shot = 0;
      f.vx *= 0.7; f.vz = 0;
      if (f.t >= LYING_TICKS) { if (f.hp <= 0) enter(f, 'dead'); else { enter(f, 'getup'); f.invuln = 32; f.stagger = 0; } }
      return;
    case 'getup':
      f.vx = f.vz = 0;
      if (f.t >= 18) enter(f, 'idle');
      return;
    case 'dead': f.vx = f.vz = 0; return;
    case 'move': return runMove(m, f, held, special, pressed);
  }
}

function doubleTap(m: Match, f: Fighter, b: number, pressed: number): boolean {
  if (!(pressed & b)) return false;
  const n = f.taps.length;
  if (n < 2) return false;
  const prev = f.taps[n - 2];
  return Math.floor(prev / 1000000) === b && (m.tick % 1000000) - (prev % 1000000) <= 9;
}

/** Defend, direction, then attack or jump, pressed one after the other: "DFA", "DUA", ... */
function specialInput(m: Match, f: Fighter, pressed: number): string {
  if (!(pressed & (Btn.attack | Btn.jump))) return '';
  const n = f.taps.length;
  if (n < 3) return '';
  const [a, b, c] = f.taps.slice(n - 3).map(v => Math.floor(v / 1000000));
  if (a !== Btn.defend || (m.tick % 1000000) - (f.taps[n - 3] % 1000000) > 24) return '';
  const end = c === Btn.attack ? 'A' : c === Btn.jump ? 'J' : '';
  if (b === Btn.right || b === Btn.left) return 'DF' + end + (b === Btn.right ? '+' : '-');
  if (b === Btn.up) return 'DU' + end;
  if (b === Btn.down) return 'DD' + end;
  if (b === Btn.jump) return 'DJ' + end;
  return '';
}

function startSpecial(m: Match, f: Fighter, input: string): boolean {
  if (!input) return false;
  const name = CHARACTERS[f.char].specials[input.slice(0, 3)];
  if (!name) return false;
  const v = CHARACTERS[f.char].moves[name], cost = v.mp ?? 0;
  if (f.mp < cost || (v.swap && !f.shadow)) { emit(m, 'nomp', f, 0, 90); return false; }
  if (input[3]) f.face = input[3] === '+' ? 1 : -1;
  f.mp -= cost;
  startMove(m, f, name);
  emit(m, 'cast', f, 10, 44);
  return true;
}

/** Somebody stands within reach of the fists. */
const foeNear = (m: Match, f: Fighter) => m.fighters.some(o => o.team !== f.team && o.hp > 0 && o.state !== 'lie' && Math.abs(o.z - f.z) < 20 && (o.x - f.x) * f.face > -10 && (o.x - f.x) * f.face < CHARACTERS[f.char].far!.gap);
/** The plain attack: from a distance some fighters shoot or throw instead. */
function startAttack(m: Match, f: Fighter) {
  const c = CHARACTERS[f.char];
  if (!c.far) { startMove(m, f, 'slash1'); return; }
  const near = foeNear(m, f);
  startMove(m, f, near ? 'slash1' : c.far.move);
}

function startMove(m: Match, f: Fighter, name: string) {
  enter(f, 'move', name);
  f.buffer = 0; f.charge = 0;
  f.taps = [];
  if (!CHARACTERS[f.char].moves[name].air) { f.vx *= 0.3; f.vz = 0; }
}

const FIRED: Record<string, GameEvent['kind']> = { burst: 'burst', sphere: 'tear', cross: 'tear', rift: 'tear', bullet: 'gun', bolt: 'bolt', beam: 'beam', tornado: 'whirl', staff: 'throw', rope: 'rope', smoke: 'smoke', coin: 'coin', quake: 'slam', skull: 'fire', angel: 'heal' };
const leaveShadow = (f: Fighter) => { f.shadow = { x: f.x, z: f.z, face: f.face, t: 0 }; };

function fire(m: Match, f: Fighter, s: ShotSpec, from: { x: number; z: number; face: 1 | -1 }, y: number) {
  const c = CHARACTERS[f.char];
  if (s.kind === 'bullet' && c.magazine && f.move === 'shoot') {
    if (f.ammo > 0) { f.ammo--; f.reload = 0; } else if (f.mp >= 20) f.mp -= 20; else { emit(m, 'dry', f, 50, 56); return; }
  }
  const lv = CHARACTERS[f.char].moves[f.move].charge?.levels, kind = s.levels && lv ? s.kind + (f.charge >= lv[1] ? 3 : f.charge >= lv[0] ? 2 : 1) : s.kind, k = SHOTS[kind];
  let x = from.x + from.face * s.x, z = from.z, best = s.seek ?? 0;
  if (s.seek) for (const o of m.fighters) {
    const d = (o.x - from.x) * from.face;
    if (o.team !== f.team && o.hp > 0 && d > -20 && d < best && Math.abs(o.z - from.z) < 70) { best = d; x = o.x; z = o.z; }
  }
  if (kind !== 'guard') x = clamp(x, 0, m.width);
  const face: 1 | -1 = s.back ? (from.face === 1 ? -1 : 1) : from.face;
  if (s.back) x = from.x + face * s.x;
  m.shots.push({ id: m.nextId++, kind, owner: f.id, team: f.team, x, y: y + s.y, z, vx: face * k.vx, vy: k.vy ?? 0, vz: s.vz ?? 0, off: s.x, by: f.move, face, t: 0, hits: {}, dead: false, done: false });
  const noise = FIRED[kind.replace(/\d$/, '')];
  if (noise) m.events.push({ kind: noise, x: k.follow ? f.x + f.face * 40 : x, y: 40, z, face, power: kind === 'burst3' ? 3 : kind === 'burst2' ? 2 : kind === 'quake' ? 0.5 : 1, who: f.id });
}

function runMove(m: Match, f: Fighter, held: number, special: string, pressed: number) {
  const v = moveOf(f)!;
  if (v.charge && f.t === v.charge.at + 1 && held & Btn.attack && f.charge < 60) { f.charge++; f.t--; f.vx = f.vz = 0; return; }
  if (v.swing?.includes(f.t)) emit(m, 'swing', f, 30, 44, f.move === 'slash3' || f.move === 'cyclone' ? 2 : 1);
  for (const [at, kind] of v.sounds ?? []) if (f.t === at) emit(m, kind, f, 10, 44);
  if (v.leaves === f.t) leaveShadow(f);
  if (v.plunge && f.t === v.plunge.at) { f.vy = v.plunge.vy; f.vx = f.face * v.plunge.vx; }
  if (v.heal && f.t === v.heal.at) { f.redHp = Math.min(CHARACTERS[f.char].hp, f.redHp + v.heal.hp); f.hp = Math.min(CHARACTERS[f.char].hp, f.hp + v.heal.hp); emit(m, 'heal', f, 0, 50); }
  if (v.summon && f.t === v.summon.at) {
    const n = fighter(m, { char: f.char, team: f.team, cpu: true }, clamp(f.x - f.face * 46, EDGE, m.width - EDGE), clamp(f.z + 14, 0, m.depth), f.face);
    n.summon = v.summon.ticks; n.hp = n.redHp = v.summon.hp; n.mp = 0; m.fighters.push(n); emit(m, 'swap', n, 0, 40);
  }
  if (v.teleport === f.t) {
    let foe: Fighter | null = null, best = 520;
    for (const o of m.fighters) { const d = Math.abs(o.x - f.x) + Math.abs(o.z - f.z); if (o.team !== f.team && o.hp > 0 && d < best) { best = d; foe = o; } }
    emit(m, 'swap', f, 0, 40);
    if (foe) { f.x = clamp(foe.x - foe.face * 44, EDGE, m.width - EDGE); f.z = foe.z; f.face = foe.x >= f.x ? 1 : -1; emit(m, 'swap', f, 0, 40); }
  }
  if (v.grab && !f.hold && f.t >= v.grab.from && f.t <= v.grab.to) for (const o of m.fighters) {
    if (o.team === f.team || !canBeHit(o) || Math.abs(o.z - f.z) > (v.grab.z ?? 16) || !overlap(f.x, f.y, f.face, v.grab.box, o.x, o.y, body(o))) continue;
    startMove(m, f, v.grab.then); f.hold = o.id; enter(o, 'held'); o.freeze = 0; emit(m, 'grab', o, 0, 44); return;
  }
  if (v.jump && f.t >= v.jump.from && pressed & Btn.jump) {
    const cost = CHARACTERS[f.char].moves[v.jump.move].mp ?? 0;
    if (f.mp >= cost) { f.mp -= cost; startMove(m, f, v.jump.move); return; }
  }
  if (v.swap === f.t && f.shadow) {
    emit(m, 'swap', f, 0, 40);
    const s = f.shadow; f.shadow = { x: f.x, z: f.z, face: f.face, t: Math.min(s.t, 20) }; f.x = s.x; f.z = s.z;
    emit(m, 'swap', f, 0, 40);
  }
  if (v.invuln && f.t >= v.invuln[0] && f.t <= v.invuln[1]) f.invuln = Math.max(f.invuln, 1);
  if (f.y <= 0 && !v.air) { f.vx *= 0.75; f.vz = 0; }
  for (const d of v.drive ?? []) if (f.t >= d.from && f.t <= d.to) f.vx = f.face * d.vx;
  if (v.leap && f.t === v.leap.at) { f.vy = v.leap.vy; f.vx = f.face * v.leap.vx; f.y = 0.1; }
  for (const s of v.shots ?? []) if (f.t === s.at) {
    fire(m, f, s, f, f.y);
    if (s.echo && f.shadow) fire(m, f, s, f.shadow, 0);
  }
  for (const c of v.cancel ?? [])
    if (f.t >= c.from && f.t <= c.to && special.startsWith(c.input) && startSpecial(m, f, special)) return;
  if (v.next && f.t >= v.next.from && f.buffer >= m.tick) {
    const dx = (held & Btn.right ? 1 : 0) - (held & Btn.left ? 1 : 0);
    if (dx) f.face = dx as 1 | -1;
    if (v.shots?.length && CHARACTERS[f.char].far && !f.y && foeNear(m, f)) startMove(m, f, 'slash1'); else startMove(m, f, v.next.move);
    return;
  }
  if (f.t >= v.ticks) enter(f, f.y > 0 ? 'air' : 'idle');
}

function physics(m: Match, f: Fighter) {
  if (f.freeze > 0) { f.freeze--; return; }
  if (f.state === 'held') return;
  if (f.state === 'wall') { f.y = Math.max(0.1, f.y - 1.2); return; }
  const to = f.x + f.vx;
  f.x = clamp(to, EDGE, m.width - EDGE);
  if (f.state === 'fall' && f.y > 0 && to !== f.x && Math.abs(f.vx) >= WALL.speed && f.wall < WALL.max) {
    f.face = f.vx > 0 ? -1 : 1;
    f.wall++;
    enter(f, 'wall');
    f.vx = f.vy = f.vz = 0; f.freeze = 5;
    if (f.hp > 0) { f.hp = Math.max(1, f.hp - WALL.dmg); score(m, f, WALL.dmg, 0); }
    f.redHp = Math.max(f.hp, f.redHp - 5);
    emit(m, 'wall', f, -14, 44, 2);
    return;
  }
  f.z = clamp(f.z + f.vz, 0, m.depth);
  if (f.y > 0 || f.vy > 0) {
    f.y += f.vy;
    f.vy -= GRAVITY;
    if (f.y <= 0) {
      f.y = 0;
      const speed = -f.vy;
      f.vy = 0;
      if (f.state === 'fall') {
        emit(m, 'thud', f, 0, 0, speed > 9 ? 2 : 1);
        if (speed > 11) { f.vy = 5; f.y = 0.1; f.vx *= 0.5; f.vz *= 0.5; } else enter(f, 'lie');
      } else {
        const v = moveOf(f), o = f.hold ? m.fighters.find(p => p.id === f.hold) : null;
        if (v?.slam && o) { emit(m, 'slam', f, 14, 0, 2); letGo(m, f, o, v.slam.dmg, 4, v.slam.vy); }
        emit(m, 'land', f, 0, 0);
        enter(f, 'land');
      }
    }
  }
}

function overlap(ax: number, ay: number, aface: number, a: readonly number[], bx: number, by: number, b: readonly number[]) {
  const l = aface > 0 ? ax + a[0] : ax - a[1], r = aface > 0 ? ax + a[1] : ax - a[0];
  return l < bx + b[1] && r > bx + b[0] && ay + a[2] < by + b[3] && ay + a[3] > by + b[2];
}

const canBeHit = (f: Fighter) => f.invuln <= 0 && f.state !== 'held' && f.state !== 'lie' && f.state !== 'getup' && f.state !== 'dead';

function attack(m: Match, f: Fighter) {
  const v = moveOf(f);
  if (!v || f.freeze > 0) return;
  for (let i = 0; i < v.hits.length; i++) {
    const h = v.hits[i];
    if (f.t < h.from || f.t > h.to) continue;
    for (const o of m.fighters) {
      if (o.team === f.team || !canBeHit(o)) continue;
      if (o.id === f.hold) continue;
      const key = o.id * 8 + i;
      if ((f.hits[key] ?? -1) > f.t) continue;
      if (Math.abs(o.z - f.z) > (h.z ?? 16) || !overlap(f.x, f.y, f.face, h.box, o.x, o.y, body(o))) continue;
      f.hits[key] = h.every ? f.t + h.every : 9999;
      strike(m, o, f.x, h.box[0] < -40 ? (o.x >= f.x ? 1 : -1) : f.face, h, f);
      f.freeze = h.stop ?? 3;
    }
  }
}

function shotHits(m: Match, s: Shot) {
  const k = SHOTS[s.kind];
  if (s.dead && s.kind !== 'safe') return;
  if (k.heal) {
    for (const o of m.fighters) if (o.team === s.team && o.hp > 0 && !o.summon && s.t > 14 && Math.abs(o.x - s.x) < 26 && Math.abs(o.z - s.z) < 20) {
      const full = CHARACTERS[o.char].hp; o.redHp = Math.min(full, o.redHp + k.heal); o.hp = Math.min(full, o.hp + k.heal); s.dead = true; emit(m, 'heal', o, 0, 50); return;
    }
    return;
  }
  if (k.slow) { for (const o of m.fighters) if (o.team !== s.team && Math.abs(o.z - s.z) < k.z && Math.abs(o.x - s.x) < k.box[1]) o.slow = 8; return; }
  if (s.t < (k.from ?? 0) || s.done) return;
  const reach = k.grow ? Math.min(1, s.t / k.grow) : 1, box = [s.t === 1 && k.vx >= 20 && !k.follow ? k.box[0] - k.vx - Math.max(0, s.off - 12) : k.box[0], k.box[0] + (k.box[1] - k.box[0]) * reach, k.box[2], k.box[3]];
  const closing = !!k.last && s.t >= k.last.at; // everyone inside takes the closing cut once
  if (closing) { s.done = true; s.hits = {}; }
  for (const o of m.fighters) {
    if (o.team === s.team || !canBeHit(o) || (s.hits[o.id] ?? -1) > m.tick) continue;
    if (Math.abs(o.z - s.z) > k.z || !overlap(s.x, s.y, s.face, box, o.x, o.y, body(o))) continue;
    const bullet = s.kind === 'bullet', flying = o.state === 'fall' || o.state === 'wall' || o.y > 0;
    if (bullet && flying && o.shot >= BULLETS) continue; // it flies past
    s.hits[o.id] = m.tick + k.every;
    const drops = bullet && s.by === 'shoot' && !flying && o.shot >= BULLETS - 1; // the second one in a row knocks down
    const dir = !k.vx && !k.follow && k.push > 5 ? (o.x === s.x ? s.face : o.x > s.x ? 1 : -1) : s.face, c = closing ? k.last! : k;
    strike(m, o, k.vx ? s.x - s.face * 30 : s.x, closing ? s.face : dir, { from: 0, to: 0, box: k.box, dmg: c.dmg, stagger: closing || drops ? 90 : k.stagger, push: drops ? 9 : c.push, lift: drops ? 6 : c.lift || undefined, stop: closing ? 9 : k.every < 9 ? 2 : 5 }, null);
    if (bullet && (o.state === 'hurt' || o.state === 'fall')) { o.shot++; o.shotUntil = m.tick + 45; }
    if (k.hook && o.state !== 'defend' && o.hp > 0) {
      const by = m.fighters.find(f => f.id === s.owner);
      if (by && by.state === 'move') { startMove(m, by, 'reel'); by.hold = o.id; enter(o, 'held'); o.freeze = 0; }
    }
    if (k.drops) m.shots.push({ id: m.nextId++, kind: k.drops, owner: s.owner, team: s.team, x: o.x, y: 230, z: o.z, vx: 0, vy: 0, vz: 0, off: 0, by: '', face: s.face, t: 0, hits: {}, dead: false, done: false });
    if (!k.pierce) { s.dead = true; return; }
  }
}

function clash(m: Match) {
  for (let i = 0; i < m.shots.length; i++) for (let j = i + 1; j < m.shots.length; j++) {
    const a = m.shots[i], b = m.shots[j];
    if (a.team === b.team || a.dead || b.dead || !SHOTS[a.kind].clash || !SHOTS[b.kind].clash || a.vx * b.vx >= 0) continue;
    if (Math.abs(a.x - b.x) < 34 && Math.abs(a.z - b.z) < 30) {
      a.dead = b.dead = true;
      m.events.push({ kind: 'break', x: (a.x + b.x) / 2, y: 40, z: a.z, face: 1, power: 2, who: 0 });
    }
  }
}

function strike(m: Match, o: Fighter, fromX: number, dir: number, h: Hit, by: Fighter | null) {
  const v = moveOf(o);
  if (o.hold && h.dmg > 0) o.hold = 0;
  const stop = h.stop ?? 3;
  if (v?.parry && o.t >= v.parry[0] && o.t <= v.parry[1] && !h.unblockable) {
    if (by) { o.face = by.x >= o.x ? 1 : -1; by.freeze = 8; }
    startMove(m, o, 'counter');
    o.invuln = 20;
    emit(m, 'parry', o, 20, 46, 2);
    return;
  }
  const facing = (fromX - o.x) * o.face >= 0;
  if (o.state === 'defend' && facing && !h.unblockable) {
    o.guard += h.stagger * 0.4 + 6;
    o.hp = Math.max(1, o.hp - Math.round(h.dmg * 0.1));
    o.vx = dir * h.push * 0.7;
    o.freeze = stop;
    if (o.guard > 45) { o.guard = 0; enter(o, 'hurt'); emit(m, 'break', o, 14, 46, 2); }
    else { emit(m, 'block', o, 18, 46); }
    return;
  }
  const airborne = o.state === 'fall' || o.state === 'wall';
  if (airborne) o.juggle++;
  const dmg = Math.round(h.dmg * CHARACTERS[o.char].armor * Math.max(0.4, 1 - o.juggle * 0.09));
  o.hp = Math.max(m.practice && !o.summon ? 1 : 0, o.hp - dmg); score(m, o, dmg, 1);
  o.redHp = Math.max(o.hp, o.redHp - Math.round(dmg / 3));
  o.stagger += h.stagger;
  o.freeze = stop;
  o.hurtSide = o.hurtSide ? 0 : 1;
  o.vx = dir * h.push;
  o.vz = 0;
  const down = (h.lift ?? 0) > 0 || o.stagger > 60 || o.y > 0 || o.hp <= 0;
  if (down) {
    o.face = dir > 0 ? -1 : 1;
    enter(o, 'fall');
    o.vy = ((h.lift ?? 0) > 0 ? h.lift! : 7) * Math.max(0.55, 1 - o.juggle * 0.05);
    if (o.juggle >= JUGGLE_MAX) o.invuln = 60;
    o.y = Math.max(o.y, 0.1);
  } else enter(o, 'hurt');
  m.events.push({ kind: down ? 'knock' : 'hit', x: o.x - dir * 8, y: o.y + 46, z: o.z, face: dir, power: dmg / 30, who: o.id });
  if (o.hp <= 0) emit(m, 'ko', o, 0, 40, 3);
}

// standing fighters don't stand inside each other
function separate(m: Match) {
  const solid = (f: Fighter) => f.y <= 0 && (f.state === 'idle' || f.state === 'walk' || f.state === 'defend' || f.state === 'hurt');
  for (let i = 0; i < m.fighters.length; i++) for (let j = i + 1; j < m.fighters.length; j++) {
    const a = m.fighters[i], b = m.fighters[j];
    if (!solid(a) || !solid(b) || Math.abs(a.z - b.z) > 9) continue;
    const gap = 26 - Math.abs(a.x - b.x);
    if (gap <= 0) continue;
    const s = a.x < b.x || (a.x === b.x && a.id < b.id) ? -1 : 1;
    a.x = clamp(a.x + s * Math.min(2, gap / 2), EDGE, m.width - EDGE);
    b.x = clamp(b.x - s * Math.min(2, gap / 2), EDGE, m.width - EDGE);
  }
}
