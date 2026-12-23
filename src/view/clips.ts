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
const DRAWN: Record<string, { moves: Moves; run: number }> = { darthnox: { moves: NOX, run: 12 }, kries: { moves: KRIES, run: 14 } };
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
    case 'wall': return ['wall', t < 3 ? 0 : (t - 1) / 1.6];
    case 'lie': case 'dead': return f.state === 'lie' && t < 9 ? ['thud', t / 2.2] : ['lie', 0];
    case 'getup': return ['getup', t * 0.62];
    case 'move': return pick(DRAWN[f.char].moves[f.move], t);
  }
  return ['idle', 0];
}
for (const [id, c] of Object.entries(CHARACTERS)) for (const m of Object.keys(c.moves)) if (!DRAWN[id].moves[m]) throw new Error(`no drawings for ${id} ${m}`);
