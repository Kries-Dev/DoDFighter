import { Btn, Fighter, GameEvent, Match, Shot } from './types';
import { CHARACTERS, Hit, Move, SHOTS, ShotSpec } from './moves';
import { think } from './ai';

const GRAVITY = 1.7;
const BODY: [number, number, number, number] = [-17, 17, 0, 78];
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
    const c = CHARACTERS[e.char];
    const n = counts[e.team] = (counts[e.team] ?? 0) + 1;
    const size = entries.filter(o => o.team === e.team).length;
    const side = e.team === 0 ? -1 : 1;
    m.fighters.push({ id: m.nextId++, char: e.char, team: e.team, cpu: e.cpu,
      x: m.width / 2 + side * (170 + (n % 2) * 40), y: 0, z: (m.depth * n) / (size + 1),
      vx: 0, vy: 0, vz: 0, face: side === -1 ? 1 : -1, state: 'idle', t: 0, move: '', hits: {},
      hp: c.hp, redHp: c.hp, mp: 200, guard: 0, stagger: 0, wall: 0, juggle: 0, invuln: 0, freeze: 0, buttons: 0, taps: [], buffer: 0,
      hurtSide: 0, charge: 0, shadow: null, ai: { until: 0, buttons: 0 } });
  }
  return m;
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
  for (const f of m.fighters) held[f.id] = f.cpu ? think(m, f) : (inputs[f.id] ?? 0);
  for (const f of m.fighters) control(m, f, held[f.id]);
  for (const f of m.fighters) physics(m, f);
  for (const f of m.fighters) if (f.shadow && (++f.shadow.t > SHADOW_TICKS || f.hp <= 0)) f.shadow = null;
  for (const s of m.shots) { s.t++; if (s.t === SHOTS[s.kind].stop) s.vx = 0; s.x += s.vx; if (s.t >= SHOTS[s.kind].life || s.x < -80 || s.x > m.width + 80) s.dead = true; }
  for (const f of m.fighters) attack(m, f);
  for (const s of m.shots) shotHits(m, s);
  clash(m);
  m.shots = m.shots.filter(s => !s.dead);
  separate(m);
  if (m.winner === -1) {
    const alive = [...new Set(m.fighters.filter(f => f.hp > 0).map(f => f.team))];
    if (alive.length <= 1) { m.winner = alive.length ? alive[0] : -2; m.overAt = m.tick; }
  }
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
      if (f.buffer >= m.tick) { startMove(m, f, 'slash1'); return; }
      if (pressed & Btn.defend) { enter(f, 'defend'); f.vx = f.vz = 0; return; }
      if (dx && doubleTap(m, f, dx > 0 ? Btn.right : Btn.left, pressed)) { f.face = dx as 1 | -1; enter(f, 'run'); return; }
      f.vx = dx * c.walk; f.vz = dz * c.walkZ;
      if (dx) f.face = dx as 1 | -1;
      const want = dx || dz ? 'walk' : 'idle';
      if (f.state !== want) enter(f, want);
      return;
    }
    case 'run': {
      if (startSpecial(m, f, special)) return;
      f.vx = f.face * c.run; f.vz = dz * c.runZ;
      if (f.t % 7 === 0) emit(m, 'step', f, -6, 0);
      if (pressed & Btn.jump) { f.vy = c.dashV; f.vx = f.face * c.dashVx; f.vz = dz * c.jumpVz; f.y = 0.1; enter(f, 'dash'); emit(m, 'jump', f, 0, 0); return; }
      if (f.buffer >= m.tick) { startMove(m, f, 'runSlash'); return; }
      if (pressed & Btn.defend) { enter(f, 'roll'); f.invuln = 12; if (c.step) { leaveShadow(f); emit(m, 'swap', f, 0, 40); } return; }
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
    case 'wall':          // stuck against the wall for a moment, open to a follow-up, then back into the fight
      f.vx = f.vz = 0;
      if (f.t >= WALL.ticks) { enter(f, 'fall'); f.vx = f.face * WALL.vx; f.vy = WALL.vy; }
      return;
    case 'lie':
      f.wall = f.juggle = 0;
      f.vx *= 0.7; f.vz = 0;
      if (f.t >= LYING_TICKS) { if (f.hp <= 0) enter(f, 'dead'); else { enter(f, 'getup'); f.invuln = 32; f.stagger = 0; } }
      return;
    case 'getup':
      f.vx = f.vz = 0;
      if (f.t >= 18) enter(f, 'idle');
      return;
    case 'dead': f.vx = f.vz = 0; return;
    case 'move': return runMove(m, f, held, special);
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

function startMove(m: Match, f: Fighter, name: string) {
  enter(f, 'move', name);
  f.buffer = 0; f.charge = 0;
  f.taps = [];
  if (!CHARACTERS[f.char].moves[name].air) { f.vx *= 0.3; f.vz = 0; }
}

const leaveShadow = (f: Fighter) => { f.shadow = { x: f.x, z: f.z, face: f.face, t: 0 }; };

function fire(m: Match, f: Fighter, s: ShotSpec, from: { x: number; z: number; face: 1 | -1 }, y: number) {
  const lv = CHARACTERS[f.char].moves[f.move].charge?.levels, kind = s.levels && lv ? s.kind + (f.charge >= lv[1] ? 3 : f.charge >= lv[0] ? 2 : 1) : s.kind, k = SHOTS[kind];
  let x = from.x + from.face * s.x, z = from.z, best = s.seek ?? 0;
  if (s.seek) for (const o of m.fighters) {
    const d = (o.x - from.x) * from.face;
    if (o.team !== f.team && o.hp > 0 && d > -20 && d < best && Math.abs(o.z - from.z) < 70) { best = d; x = o.x; z = o.z; }
  }
  x = clamp(x, 0, m.width);
  m.shots.push({ id: m.nextId++, kind, owner: f.id, team: f.team, x, y: y + s.y, z, vx: from.face * k.vx, face: from.face, t: 0, hits: {}, dead: false, done: false });
  if (!k.vx) m.events.push({ kind: kind.startsWith('burst') ? 'burst' : 'tear', x, y: 40, z, face: from.face, power: kind === 'burst3' ? 3 : kind === 'burst2' ? 2 : 1, who: f.id });
}

function runMove(m: Match, f: Fighter, held: number, special: string) {
  const v = moveOf(f)!;
  if (v.charge && f.t === v.charge.at + 1 && held & Btn.attack && f.charge < 60) { f.charge++; f.t--; f.vx = f.vz = 0; return; }
  if (v.swing?.includes(f.t)) emit(m, 'swing', f, 30, 44, f.move === 'slash3' || f.move === 'cyclone' ? 2 : 1);
  for (const [at, kind] of v.sounds ?? []) if (f.t === at) emit(m, kind, f, 10, 44);
  if (v.leaves === f.t) leaveShadow(f);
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
    startMove(m, f, v.next.move);
    return;
  }
  if (f.t >= v.ticks) enter(f, f.y > 0 ? 'air' : 'idle');
}

function physics(m: Match, f: Fighter) {
  if (f.freeze > 0) { f.freeze--; return; }
  if (f.state === 'wall') { f.y = Math.max(0.1, f.y - 1.2); return; }
  const to = f.x + f.vx;
  f.x = clamp(to, EDGE, m.width - EDGE);
  if (f.state === 'fall' && f.y > 0 && to !== f.x && Math.abs(f.vx) >= WALL.speed && f.wall < WALL.max) {
    f.face = f.vx > 0 ? -1 : 1;
    f.wall++;
    enter(f, 'wall');
    f.vx = f.vy = f.vz = 0; f.freeze = 5;
    if (f.hp > 0) f.hp = Math.max(1, f.hp - WALL.dmg);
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

const canBeHit = (f: Fighter) => f.invuln <= 0 && f.state !== 'lie' && f.state !== 'getup' && f.state !== 'dead';

function attack(m: Match, f: Fighter) {
  const v = moveOf(f);
  if (!v || f.freeze > 0) return;
  for (let i = 0; i < v.hits.length; i++) {
    const h = v.hits[i];
    if (f.t < h.from || f.t > h.to) continue;
    for (const o of m.fighters) {
      if (o.team === f.team || !canBeHit(o)) continue;
      const key = o.id * 8 + i;
      if ((f.hits[key] ?? -1) > f.t) continue;
      if (Math.abs(o.z - f.z) > (h.z ?? 16) || !overlap(f.x, f.y, f.face, h.box, o.x, o.y, BODY)) continue;
      f.hits[key] = h.every ? f.t + h.every : 9999;
      strike(m, o, f.x, h.box[0] < -40 ? (o.x >= f.x ? 1 : -1) : f.face, h, f);
      f.freeze = h.stop ?? 3;
    }
  }
}

function shotHits(m: Match, s: Shot) {
  if (s.dead) return;
  const k = SHOTS[s.kind];
  if (s.t < (k.from ?? 0) || s.done) return;
  const closing = !!k.last && s.t >= k.last.at; // everyone inside takes the closing cut once
  if (closing) { s.done = true; s.hits = {}; }
  for (const o of m.fighters) {
    if (o.team === s.team || !canBeHit(o) || (s.hits[o.id] ?? -1) > m.tick) continue;
    if (Math.abs(o.z - s.z) > k.z || !overlap(s.x, s.y, s.face, k.box, o.x, o.y, BODY)) continue;
    s.hits[o.id] = m.tick + k.every;
    const dir = !k.vx && k.push > 5 ? (o.x === s.x ? s.face : o.x > s.x ? 1 : -1) : s.face, c = closing ? k.last! : k;
    strike(m, o, k.vx ? s.x - s.face * 30 : s.x, closing ? s.face : dir, { from: 0, to: 0, box: k.box, dmg: c.dmg, stagger: closing ? 90 : k.stagger, push: c.push, lift: c.lift || undefined, stop: closing ? 9 : k.every < 9 ? 2 : 5 }, null);
    if (!k.pierce) { s.dead = true; return; }
  }
}

function clash(m: Match) {
  for (let i = 0; i < m.shots.length; i++) for (let j = i + 1; j < m.shots.length; j++) {
    const a = m.shots[i], b = m.shots[j];
    if (a.team === b.team || a.dead || b.dead || !SHOTS[a.kind].vx || !SHOTS[b.kind].vx || a.vx * b.vx >= 0) continue;
    if (Math.abs(a.x - b.x) < 34 && Math.abs(a.z - b.z) < 30) {
      a.dead = b.dead = true;
      m.events.push({ kind: 'break', x: (a.x + b.x) / 2, y: 40, z: a.z, face: 1, power: 2, who: 0 });
    }
  }
}

function strike(m: Match, o: Fighter, fromX: number, dir: number, h: Hit, by: Fighter | null) {
  const v = moveOf(o);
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
  o.hp = Math.max(0, o.hp - dmg);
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
