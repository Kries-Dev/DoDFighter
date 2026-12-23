import { CHARACTERS } from '../sim/moves';
import type { Fighter } from '../sim/types';

// Which drawing shows when. Moves: [clip, frame, from tick].
type Key = [string, number, number];
const seq = (clip: string, ...at: [number, number][]): Key[] => at.map(([i, t]) => [clip, i, t]);
const spin = [5, 6, 8, 9, 10, 12, 13, 14, 16, 17, 18, 20, 21, 22, 24];
type Moves = Record<string, Key[]>;
const NOX: Moves = {
  slash1: seq('slash1', [0, 0], [1, 1], [2, 3], [3, 4], [4, 5], [5, 7], [6, 9]),
  slash2: seq('slash2', [0, 0], [1, 1], [2, 2], [3, 4], [4, 5], [5, 8], [6, 11]),
  slash3: seq('slash3', [0, 0], [1, 2], [2, 4], [3, 6], [4, 7], [5, 9], [6, 11], [7, 13], [8, 17], [9, 19], [10, 21]),
  runSlash: seq('quick', [2, 0], [3, 2], [4, 3], [5, 5], [6, 7], [7, 9], [8, 11], [9, 14], [10, 16], [11, 18]),
  counter: seq('quick', [2, 0], [3, 2], [4, 3], [5, 5], [6, 7], [7, 10], [8, 14], [9, 18], [10, 21], [11, 24]),
  airSlash: [...seq('air', [0, 0], [2, 1], [3, 2], [4, 3], [5, 5]), ['down', 0, 12]],
  dashSlash: [...seq('air', [0, 0], [2, 1], [3, 2], [4, 3], [5, 6]), ['down', 0, 14]],
  crescent: seq('wave', [0, 0], [1, 1], [2, 2], [3, 4], [4, 6], [5, 7], [6, 8], [7, 9], [8, 11], [9, 14], [10, 19]),
  lunge: seq('lunge', [0, 0], [1, 1], [3, 2], [4, 3], [5, 4], [6, 5], [7, 8], [8, 11], [9, 14]),
  rising: seq('rising', [0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 9], [9, 11], [10, 13], [11, 16]),
  cyclone: seq('cyclone', [0, 0], [1, 2], [2, 4], ...spin.map((t, k): [number, number] => [k + 3, t]), [18, 27], [19, 30], [20, 33]),
  parry: seq('block', [0, 0], [1, 1], [2, 2]),
};
// the blade goes back: ends on the click
const sheathe = (t: number): Key[] => seq('sheathe', [0, t], [1, t + 1], [2, t + 3], [3, t + 4], [4, t + 5], [5, t + 7], [6, t + 9]);
const KRIES: Moves = {
  slash1: seq('jab', [0, 0], [1, 2], [2, 4], [3, 7], [4, 8], [5, 9]),
  slash2: seq('cross', [0, 0], [1, 1], [2, 2], [3, 3], [4, 6], [5, 9], [6, 11]),
  slash3: [...seq('cut', [6, 0], [7, 2], [8, 4]), ...seq('finish', [1, 6], [3, 8], [4, 9], [5, 10], [6, 12], [7, 14], [8, 16], [9, 18], [10, 20]), ...sheathe(22)],
  runSlash: seq('kick', [0, 0], [1, 2], [3, 3], [4, 6], [5, 10], [6, 14], [7, 16], [8, 18], [9, 21]),
  airSlash: [...seq('round', [0, 0], [1, 1], [2, 2], [3, 3], [5, 4], [6, 7], [7, 9], [8, 11], [9, 13]), ['down', 0, 16]],
  dashSlash: [...seq('round', [0, 0], [1, 1], [2, 2], [3, 3], [5, 4], [6, 7], [7, 10], [8, 13], [9, 15]), ['down', 0, 18]],
  drawcut: [...seq('drawcut', [0, 0], [1, 3], [2, 5], [3, 6], [4, 7], [5, 9], [6, 12], [7, 15]), ...sheathe(18)],
  surge: seq('surge', [0, 0], [1, 2], [2, 4], [3, 7], [4, 9], [5, 10], [6, 11], [7, 13], [8, 15], [9, 17], [10, 20], [11, 26], [12, 29], [13, 31]),
  severed: [...seq('drawcut', [0, 0], [1, 4], [2, 5], [3, 6], [4, 7], [5, 9]), ...seq('sheathe', [0, 12], [1, 16], [2, 19], [3, 21], [4, 23], [5, 26], [6, 32])],
  rush: [...seq('rush', [0, 0], [1, 3], [2, 6], [3, 9], [4, 12], [5, 15], [6, 19]), ...sheathe(23)],
  flurry: [...seq('cut', [0, 0], [1, 2], [2, 3], [3, 5], [4, 8], [5, 10], [6, 12], [7, 13], [8, 15], [9, 17], [10, 18], [11, 19], [12, 20], [13, 21], [14, 22], [15, 24], [16, 26], [17, 27]), ...sheathe(30)],
  swap: seq('block', [1, 0], [2, 3]),
};
// n drawings spread evenly from a tick on, one every `gap` ticks
const even = (clip: string, from: number, to: number, tick: number, gap: number): Key[] => Array.from({ length: to - from + 1 }, (_, k) => [clip, from + k, Math.round(tick + k * gap)]);
const vault = seq('vault', [0, 0], [1, 1], [2, 2], [3, 3], [4, 5], [5, 7], [6, 9], [7, 11], [8, 13], [9, 15], [10, 17], [11, 19], [12, 21], [13, 23]);
const launcher: Key[] = [...seq('launch', [1, 0], [2, 1], [3, 2], [4, 3], [5, 5], [6, 7], [7, 10], [8, 14]), ['down', 0, 18]];
const MATHILDE: Moves = {
  slash1: seq('jab', [0, 0], [1, 1], [2, 3], [3, 5], [4, 7], [5, 9]),
  slash2: seq('poke', [0, 0], [1, 1], [2, 2], [3, 3], [4, 5], [5, 7], [6, 9]),
  slash3: seq('smash', [1, 0], [2, 1], [3, 2], [4, 4], [5, 5], [6, 7], [7, 13], [8, 17]),
  runSlash: seq('thrust', [2, 0], [3, 2], [4, 3], [5, 6], [6, 10], [7, 15], [8, 18], [9, 20]),
  airSlash: [...seq('air', [1, 0], [2, 1], [3, 2], [4, 3], [5, 5], [6, 9]), ['down', 0, 15]],
  dashSlash: [...seq('air', [1, 0], [2, 1], [3, 2], [4, 3], [5, 6], [6, 10]), ['down', 0, 17]],
  extend: seq('thrust', [0, 0], [1, 2], [2, 3], [3, 5], [4, 6], [5, 9], [6, 13], [7, 23], [8, 26], [9, 28]),
  vault, vault2: vault, launcher, launcher2: launcher,
  whirl: [...even('whirl', 0, 15, 0, 2.1), ...seq('launch', [2, 34], [3, 35], [4, 36], [5, 38], [6, 40], [8, 43])],
  toss: seq('toss', [0, 0], [1, 2], [2, 4], [3, 6], [4, 8], [5, 10], [6, 14], [7, 20], [8, 23]),
  twister: even('twirl', 0, 18, 0, 1.8),
  double: even('twirl', 0, 18, 0, 1.8),
  dive: seq('dive', [0, 0], [1, 2], [2, 3], [3, 5], [4, 6], [5, 7], [6, 8], [7, 10], [8, 13], [9, 20]),
};
const COD1EH: Moves = {
  slash1: seq('stab', [1, 0], [2, 1], [3, 2], [4, 3], [5, 5], [6, 8]),
  slash2: seq('lunge', [1, 0], [2, 1], [3, 2], [4, 3], [5, 5], [7, 8], [8, 10]),
  slash3: seq('up', [0, 0], [1, 3], [2, 4], [3, 6], [4, 8], [5, 12], [6, 16], [7, 19]),
  throw1: seq('throw', [1, 0], [2, 2], [3, 4], [4, 6], [5, 9], [0, 13]),
  throw2: seq('throw', [6, 0], [7, 2], [8, 3], [9, 5], [10, 8], [11, 12], [12, 14]),
  runSlash: seq('lunge', [2, 0], [3, 2], [4, 3], [5, 6], [6, 10], [7, 15], [8, 18], [9, 21]),
  airSlash: [...seq('air', [0, 0], [2, 1], [3, 2], [4, 3], [5, 4], [6, 7], [7, 10]), ['down', 0, 14]],
  dashSlash: [...seq('air', [0, 0], [2, 1], [3, 2], [4, 3], [5, 5], [6, 8], [7, 12]), ['down', 0, 16]],
  fan: seq('fan', [0, 0], [1, 2], [2, 4], [3, 6], [4, 7], [5, 8], [6, 12], [7, 18], [8, 21], [9, 24]),
  vanish: [...seq('bomb', [1, 0], [3, 1], [4, 2]), ...even('flip', 0, 9, 3, 1.7), ['down', 0, 21]],
  ropethrow: seq('rope', [0, 0], [1, 3], [2, 5], [3, 6], [4, 8], [5, 12], [6, 20], [7, 26], [8, 29]),
  reel: Array.from({ length: 12 }, (_, k): Key => ['rope', [5, 7, 6][k % 3], k * 3]),
  behind: [...seq('seal', [0, 0], [1, 2], [2, 4], [3, 7]), ...seq('lunge', [1, 13], [2, 15], [3, 16], [4, 17], [5, 20], [6, 24], [7, 29], [8, 32], [9, 34])],
  izuna: [...seq('izuna', [0, 0], [1, 3], [2, 5]), ...seq('land', [1, 15])],
  izunadrop: seq('drop2', [0, 0], [1, 2], [2, 4], [3, 7], [4, 10], [5, 11], [6, 13], [7, 14], [8, 15], [9, 17]),
};
const hammer = seq('hammer', [0, 0], [1, 3], [2, 6], [3, 8], [4, 12], [5, 13], [6, 16], [7, 19], [8, 22], [9, 25], [10, 30], [11, 33], [12, 36]);
// arms out in front at the start of every turn, in step with the one he swings (sim: 0.62 radians a tick)
const turns = Array.from({ length: 23 }, (_, k): Key => ['swing', 3 + (k % 6), Math.round((k * 2 * Math.PI) / 6 / 0.62)]).filter(k => k[2] < 38);
const J4JC3: Moves = {
  slash1: seq('jab', [0, 0], [1, 2], [2, 4], [3, 6], [4, 9], [5, 12]),
  slash2: seq('hook', [0, 0], [1, 4], [2, 5], [3, 7], [4, 10], [5, 12], [6, 14]),
  slash3: seq('upper', [0, 0], [1, 3], [2, 5], [3, 6], [4, 7], [5, 10], [6, 16], [7, 20], [8, 24]),
  runSlash: seq('hop', [0, 0], [1, 1], [2, 2], [3, 3], [4, 6], [5, 10], [6, 15], [7, 19], [8, 23]),
  airSlash: [...seq('air', [1, 0], [2, 2], [3, 3], [4, 6], [5, 10], [6, 14]), ['down', 0, 18]],
  dashSlash: [...seq('air', [1, 0], [2, 2], [3, 3], [4, 7], [5, 12], [6, 17]), ['down', 0, 21]],
  headbutt: seq('ram', [0, 0], [1, 2], [2, 3], [3, 4], [4, 7], [5, 11], [6, 17], [7, 21], [8, 26]),
  thunder: seq('call', [0, 0], [1, 2], [2, 3], [3, 4], [4, 6], [5, 9], [6, 10], [7, 11], [8, 12], [9, 15], [10, 24], [11, 28], [12, 31]),
  grab: seq('swing', [0, 0], [1, 2], [2, 4], [3, 5], [2, 18], [0, 23]),
  giantswing: [...turns, ...seq('swing', [9, 38], [10, 40], [11, 43], [12, 47])],
  fire: seq('blow', [0, 0], [1, 1], [2, 3], [3, 6], [4, 9], [6, 11], [7, 13], [8, 17], [9, 23], [8, 29], [9, 34], [10, 38], [11, 42], [12, 46]),
  hammer, hammer2: hammer, hammer3: hammer,
  guard: seq('whistle', [0, 0], [1, 2], [2, 3], [3, 4], [4, 7], [5, 10], [6, 12], [7, 14], [8, 15], [9, 18], [10, 26], [11, 30]),
};
const GODSCHALK: Moves = {
  shoot: seq('shoot', [1, 0], [2, 2], [3, 4], [4, 6], [5, 9], [6, 12]),
  slash1: seq('whip', [0, 0], [1, 1], [2, 2], [3, 3], [4, 6], [5, 8]),
  slash2: seq('over', [0, 0], [1, 1], [2, 2], [3, 3], [4, 5], [5, 7], [6, 9], [7, 11]),
  slash3: seq('hop', [0, 0], [1, 2], [2, 3], [3, 5], [4, 6], [5, 8], [6, 11], [7, 13], [8, 15], [9, 18]),
  runSlash: seq('hop', [1, 0], [2, 2], [3, 4], [4, 5], [5, 7], [6, 11], [7, 14], [8, 16], [9, 19]),
  airSlash: [...seq('air', [1, 0], [2, 2], [3, 3], [4, 5], [5, 8], [6, 12], [7, 15]), ['down', 0, 18]],
  dashSlash: [...seq('air', [1, 0], [2, 2], [3, 3], [4, 6], [5, 10], [6, 14], [7, 17]), ['down', 0, 19]],
  laser: seq('aim', [0, 0], [1, 4], [2, 14], [3, 24], [2, 26], [3, 29], [2, 32], [3, 35], [2, 38], [3, 41], [2, 44], [3, 47], [4, 51], [6, 54], [7, 57]),
  chasers: seq('aim', [0, 0], [1, 6], [2, 16], [4, 25], [3, 30], [4, 34], [5, 38], [6, 43], [7, 47]),
  milk: even('drink', 0, 12, 0, 3.6),
  angels: seq('arms', [0, 0], [1, 2], [2, 3], [3, 5], [4, 7], [5, 8], [6, 9], [7, 12], [8, 16], [9, 20], [10, 25], [11, 30], [12, 33], [13, 35]),
  coin: seq('coin', [0, 0], [1, 2], [2, 4], [3, 6], [4, 7], [5, 9], [6, 12], [7, 16], [8, 20], [9, 23]),
  spin: seq('spin', [0, 0], [1, 2], [2, 4], [3, 5], [4, 7], [5, 9], [6, 11], [7, 13], [8, 16], [9, 20], [10, 23], [11, 24], [12, 26], [13, 28], [14, 29], [15, 30], [16, 32], [17, 34], [18, 35]),
};
const DRAWN: Record<string, { moves: Moves; run: number }> = { darthnox: { moves: NOX, run: 12 }, kries: { moves: KRIES, run: 14 }, mathilde: { moves: MATHILDE, run: 12 }, cod1eh: { moves: COD1EH, run: 12 }, j4jc3: { moves: J4JC3, run: 12 }, godschalk: { moves: GODSCHALK, run: 12 } };
const pick = (keys: Key[], t: number): [string, number] => { let k = keys[0]; for (const q of keys) if (q[2] <= t) k = q; return [k[0], k[1]]; };

/** t is the tick in the state including the part of the running tick. */
export function drawing(f: Fighter, t: number, time: number): [string, number] {
  switch (f.state) {
    case 'idle': return ['idle', (time * 8 + f.id * 5) % 12];
    case 'walk': { const back = f.vx * f.face < 0, i = (t * 0.62) % 14; return ['walk', back ? 13.99 - i : i]; }
    case 'run': return ['run', (t * 0.8) % DRAWN[f.char].run];
    case 'skid': return ['land', 0];
    case 'squat': return ['squat', t / 1.6];
    case 'air': case 'dash': return f.vy > 7 ? ['rise', f.vy > 12 ? 0 : 1] : f.vy > -6 ? ['apex', (7 - f.vy) / 4.4] : ['down', 0];
    case 'land': return ['land', t / 2.5];
    case 'defend': return ['block', t / 1.5];
    case 'roll': return ['roll', t * 0.75];
    case 'hurt': return ['hurt', t < 3 ? 1 : t / 2.6];
    case 'fall': return f.vy > 0 ? ['fly', 3 - Math.min(3, f.vy / 3)] : ['drop', -f.vy / 4];
    case 'held': return ['fly', 2 + Math.sin(time * 9) * 0.9];
    case 'dizzy': return ['hurt', 2.5 + 1.4 * Math.sin(t * 0.35)];
    case 'wall': return ['wall', t < 3 ? 0 : (t - 1) / 1.6];
    case 'lie': case 'dead': return f.state === 'lie' && t < 9 ? ['thud', t / 2.2] : ['lie', 0];
    case 'getup': return ['getup', t * 0.62];
    case 'move': return pick(DRAWN[f.char].moves[f.move], t);
  }
  return ['idle', 0];
}
for (const [id, c] of Object.entries(CHARACTERS)) for (const m of Object.keys(c.moves)) if (!DRAWN[id].moves[m]) throw new Error(`no drawings for ${id} ${m}`);
