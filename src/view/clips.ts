import { CHARACTERS } from '../sim/moves';
import type { Fighter } from '../sim/types';

// Which drawing shows when. Moves: [clip, frame, from tick].
type Key = [string, number, number];
const seq = (clip: string, ...at: [number, number][]): Key[] => at.map(([i, t]) => [clip, i, t]);
const spin = [5, 6, 8, 9, 10, 12, 13, 14, 16, 17, 18, 20, 21, 22, 24];
const MOVES: Record<string, Key[]> = {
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
const pick = (keys: Key[], t: number): [string, number] => { let k = keys[0]; for (const q of keys) if (q[2] <= t) k = q; return [k[0], k[1]]; };

/** t is the tick in the state including the part of the running tick. */
export function drawing(f: Fighter, t: number, time: number): [string, number] {
  switch (f.state) {
    case 'idle': return ['idle', (time * 8 + f.id * 5) % 12];
    case 'walk': { const back = f.vx * f.face < 0, i = (t * 0.62) % 14; return ['walk', back ? 13.99 - i : i]; }
    case 'run': return ['run', (t * 0.8) % 12];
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
    case 'move': return pick(MOVES[f.move] ?? MOVES.slash1, t);
  }
  return ['idle', 0];
}
for (const c of Object.values(CHARACTERS)) for (const m of Object.keys(c.moves)) if (!MOVES[m]) throw new Error('no drawings for ' + m);
