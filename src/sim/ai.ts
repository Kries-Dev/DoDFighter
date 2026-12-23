import { Btn, Fighter, Match } from './types';
import { CHARACTERS } from './moves';
import { random } from './sim';

// What the computer likes to do: keys, distance from and to, depth, MP it wants, chance per tick
type Habit = [input: string, near: number, far: number, depth: number, mp: number, chance: number, when?: (f: Fighter, foe: Fighter, m: Match) => boolean];
const up = (h: number) => (_: Fighter, o: Fighter) => o.y > h, low = (_: Fighter, o: Fighter) => o.y <= 30;
const hurt = (f: Fighter, _: Fighter, m: Match) => m.fighters.some(o => o.team === f.team && o.hp > 0 && !o.summon && o.hp < CHARACTERS[o.char].hp * 0.65);
const HABITS: Record<string, Habit[]> = {
  darthnox: [['DVA', 0, 75, 20, 75, 0.12, up(30)], ['DVA', 0, 75, 20, 75, 0.012, low], ['DUA', 0, 65, 16, 140, 0.02], ['DFA', 140, 400, 14, 120, 0.03], ['DFJ', 90, 200, 16, 150, 0.025]],
  kries: [['DVJ', 0, 80, 16, 110, 0.09, up(20)], ['DVJ', 0, 80, 16, 110, 0.018, low], ['DUAA', 0, 90, 28, 120, 0.012], ['DFA', 60, 170, 14, 80, 0.025], ['DFJ', 90, 280, 16, 120, 0.03], ['DVA', 130, 440, 60, 220, 0.03, (f, o) => f.face * (o.x - f.x) > 0]],
  mathilde: [['DVA', 0, 80, 16, 70, 0.1, up(20)], ['DVA', 0, 80, 16, 70, 0.02, low], ['DFA', 90, 205, 12, 80, 0.045], ['DUA', 160, 520, 70, 150, 0.03], ['DUJ', 60, 200, 22, 190, 0.03], ['DVJ', 180, 700, 190, 300, 0.02, (f, _, m) => !m.fighters.some(o => o.team === f.team && o.summon)], ['DJA', 90, 210, 16, 60, 0.02]],
  cod1eh: [['DFA', 90, 300, 30, 60, 0.03], ['DVA', 90, 215, 14, 80, 0.04], ['DVJ', 120, 480, 150, 180, 0.02], ['DUJ', 0, 90, 40, 130, 0.015], ['DJA', 0, 60, 14, 140, 0.04]],
  j4jc3: [['DUA', 0, 72, 18, 90, 0.04], ['DVJ', 30, 100, 18, 120, 0.02], ['DFA', 90, 210, 16, 70, 0.04], ['DVA', 80, 170, 34, 120, 0.03], ['DFJ', 60, 180, 20, 120, 0.025], ['DJA', 120, 600, 22, 200, 0.02]],
  godschalk: [['DFA', 130, 285, 13, 190, 0.04], ['DUA', 220, 600, 120, 220, 0.02], ['DUJ', 150, 900, 190, 260, 0.05, hurt], ['DVA', 220, 900, 190, 160, 0.02, f => f.hp < 330], ['DVJ', 100, 230, 24, 80, 0.025], ['DJA', 0, 110, 40, 170, 0.025]],
};

// The computer plays by pressing buttons, like a person. It uses the match's own random
// numbers, so a replay or a rolled-back match makes it decide the same things again.
export function think(m: Match, f: Fighter): number {
  if (f.hp <= 0) return 0;
  if (m.tick < 40 || m.winner !== -1) return 0;
  // finish a queued special: each step held one tick, one tick apart
  const queue = f.ai.buttons;
  if (queue) {
    if (m.tick % 2) return 0;
    f.ai.buttons = Math.floor(queue / 128);
    return queue % 128;
  }
  let foe: Fighter | null = null, best = 1e9;
  for (const o of m.fighters) {
    if (o.team === f.team || o.hp <= 0) continue;
    const d = Math.abs(o.x - f.x) + Math.abs(o.z - f.z) * 2;
    if (d < best) { best = d; foe = o; }
  }
  if (!foe) return 0;
  const dx = foe.x - f.x, dz = foe.z - f.z;
  const ax = Math.abs(dx), az = Math.abs(dz);
  const toward = dx > 0 ? Btn.right : Btn.left, away = dx > 0 ? Btn.left : Btn.right;
  const seq = (...b: number[]) => { let q = 0; for (let i = b.length - 1; i >= 0; i--) q = q * 128 + b[i]; f.ai.buttons = q; return 0; };
  const chance = (p: number) => random(m) < p;
  const ready = f.state === 'idle' || f.state === 'walk' || f.state === 'run';
  const threat = foe.state === 'move' && ax < 120 && az < 24 && foe.t < 6;
  const incoming = m.shots.some(s => s.team !== f.team && s.vx * (f.x - s.x) > 0 && Math.abs(s.x - f.x) < 150 && Math.abs(s.z - f.z) < 24);

  if (f.state === 'defend') return threat || incoming || f.t < 10 ? Btn.defend : 0;
  if (ready && (threat || incoming)) {
    if (f.mp >= 100 && (f.char === 'darthnox' || f.shadow) && chance(0.05)) return seq(Btn.defend, Btn.jump, Btn.attack);
    if (chance(0.16)) return Btn.defend | (f.face * dx < 0 ? toward : 0);
  }
  if (f.state === 'move' && f.move === 'surge') return f.charge < 40 && ax > 40 && chance(0.93) ? Btn.attack : 0;
  if (f.state === 'move' && f.char === 'mathilde' && f.t > 9 && foe.y > 0 && ax < 170) {
    if (['extend', 'whirl', 'launcher'].includes(f.move) && chance(0.3)) return Btn.jump;
    if (f.move.startsWith('vault') && ax < 85 && chance(0.4)) return Btn.attack;
  }
  if (f.state === 'move' && f.move.startsWith('hammer')) return f.t > 18 && ax < 120 && az < 22 && foe.state !== 'lie' && foe.state !== 'getup' && m.tick % 3 === 0 && chance(0.5) ? Btn.attack : 0;
  if (f.state === 'move' && (f.move === 'shoot' || f.move.startsWith('throw'))) return ax < 300 && az < 14 && m.tick % 4 === 0 && chance(f.ammo > 0 || f.char === 'cod1eh' ? 0.35 : 0.08) ? Btn.attack : 0;
  if (f.state === 'move') return (f.move === 'slash1' || f.move === 'slash2') && ax < 90 && az < 18 && m.tick % 4 === 0 && chance(0.7) ? Btn.attack : 0;
  if (f.state === 'air' || f.state === 'dash') return ax < 85 && az < 18 && chance(0.4) ? Btn.attack : 0;

  const down = foe.state === 'lie' || foe.state === 'getup' || foe.invuln > 0;
  if (ready && !down && !f.summon) for (const [input, lo, hi, reach, mp, p, when] of HABITS[f.char]) {
    if (ax < lo || ax > hi || az > reach || f.mp < mp || (when && !when(f, foe, m)) || !chance(p)) continue;
    const k = { D: Btn.defend, F: toward, U: Btn.up, V: Btn.down, A: Btn.attack, J: Btn.jump } as Record<string, number>;
    return seq(...[...input].map(c => k[c]));
  }
  // a new intention now and then: press in, circle, or give ground
  if (m.tick >= f.ai.until) { f.ai.until = m.tick + 15 + Math.floor(random(m) * 30); }
  const keep = f.char === 'godschalk' && !f.ammo ? undefined : CHARACTERS[f.char].range; // out of bullets: go in
  let b = 0;
  if (down) { if (ax < 110) b |= away; }
  else if (f.state === 'run') { if (ax < 95 && az < 18 && chance(0.4)) b |= Btn.attack; else if (ax < 60) b |= away; }
  else if (keep && ax < keep[0] && foe.state !== 'dizzy' && foe.state !== 'wall' && f.x > 90 && f.x < m.width - 90 && ax > 40) b |= away;
  else if (keep && ax < keep[1] + 60 && ax > keep[0]) { if (f.face * dx < 0) b |= toward; else if (az < 12 && chance(f.ammo > 0 || f.char === 'cod1eh' ? 0.1 : 0.02)) b |= Btn.attack; if (ax > keep[1]) b |= toward; }
  else if (ax > 260 && az < 60 && chance(0.05)) return seq(toward, toward);
  else if (ax > 52) b |= toward;
  if (az > 7 && f.state !== 'run') b |= dz > 0 ? Btn.down : Btn.up;
  if (ready && !down && ax < 78 && az < 15 && f.state !== 'run') {
    if (f.face * dx < 0) b |= toward;
    else if (chance(0.22)) b |= Btn.attack;
  }
  return b;
}
