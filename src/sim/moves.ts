// Every attack is data. Times are ticks (30 a second), distances world units, forward is +x.

export interface Hit {
  from: number; to: number;
  box: [number, number, number, number]; // x from, x to, y from, y to (relative to the feet, facing right)
  z?: number;                            // depth reach, default 16
  dmg: number;
  stagger: number;
  push: number;
  lift?: number;                         // > 0 knocks the victim into the air
  every?: number;                        // may hit the same victim again after this many ticks
  stop?: number;                         // hit-stop ticks
  unblockable?: boolean;
}

export interface Move {
  ticks: number;
  mp?: number;
  hits: Hit[];
  drive?: { from: number; to: number; vx: number }[];
  leap?: { at: number; vy: number; vx: number };
  shot?: { at: number; kind: string; x: number; y: number };
  invuln?: [number, number];
  parry?: [number, number];
  next?: { move: string; from: number };  // pressing attack chains into this
  cancel?: { input: string; from: number; to: number }[];
  air?: boolean;                          // ends when it lands
  swing?: number[];                       // ticks with a swish
}

export interface ShotKind {
  vx: number; life: number; dmg: number; stagger: number; push: number; lift: number;
  box: [number, number, number, number]; z: number; pierce: boolean; every: number;
}

export interface Character {
  name: string;
  hp: number; mp: number;
  walk: number; walkZ: number; run: number; runZ: number;
  jumpV: number; jumpVx: number; jumpVz: number; dashV: number; dashVx: number;
  armor: number;                          // damage taken multiplier
  moves: Record<string, Move>;
  specials: Record<string, string>;       // input -> move
}

export const SHOTS: Record<string, ShotKind> = {
  crescent: { vx: 14, life: 30, dmg: 42, stagger: 70, push: 8, lift: 7, box: [-22, 26, 4, 78], z: 20, pierce: false, every: 99 },
  roof: { vx: 0, life: 45, dmg: 15, stagger: 70, push: 3, lift: 11, box: [-70, 80, 70, 150], z: 24, pierce: true, every: 30 },
};

const darthnox: Character = {
  name: 'DarthNox',
  hp: 500, mp: 500,
  walk: 6, walkZ: 3, run: 10.5, runZ: 1.8,
  jumpV: 16.3, jumpVx: 9, jumpVz: 3.5, dashV: 11, dashVx: 17,
  armor: 1.1,
  moves: {
    slash1: { ticks: 14, swing: [3], next: { move: 'slash2', from: 6 },
      drive: [{ from: 2, to: 5, vx: 3 }],
      hits: [{ from: 4, to: 7, box: [6, 74, 16, 72], dmg: 30, stagger: 22, push: 3, stop: 3 }] },
    slash2: { ticks: 14, swing: [3], next: { move: 'slash3', from: 6 },
      drive: [{ from: 2, to: 5, vx: 4 }],
      hits: [{ from: 4, to: 7, box: [6, 76, 16, 72], dmg: 30, stagger: 16, push: 3, stop: 3 }] },
    slash3: { ticks: 22, swing: [5],
      drive: [{ from: 3, to: 8, vx: 7 }],
      hits: [{ from: 6, to: 10, box: [4, 86, 6, 86], dmg: 50, stagger: 80, push: 9, lift: 8, stop: 6 }] },
    runSlash: { ticks: 20, swing: [3], drive: [{ from: 0, to: 9, vx: 11 }],
      hits: [{ from: 3, to: 9, box: [4, 82, 14, 66], dmg: 55, stagger: 80, push: 10, lift: 7, stop: 5 }] },
    airSlash: { ticks: 18, air: true, swing: [3],
      hits: [{ from: 3, to: 9, box: [0, 70, -14, 62], dmg: 40, stagger: 40, push: 5, stop: 4 }] },
    dashSlash: { ticks: 22, air: true, swing: [3],
      hits: [{ from: 3, to: 13, box: [0, 80, -8, 62], dmg: 65, stagger: 80, push: 11, lift: 8, stop: 6 }] },
    // D > A
    crescent: { ticks: 24, mp: 60, swing: [7], shot: { at: 8, kind: 'crescent', x: 46, y: 0 },
      hits: [{ from: 7, to: 10, box: [4, 70, 10, 76], dmg: 30, stagger: 70, push: 7, lift: 6, stop: 4 }] },
    // D > J
    lunge: { ticks: 24, mp: 75, swing: [4], invuln: [4, 14], drive: [{ from: 4, to: 15, vx: 16 }],
      cancel: [{ input: 'DUA', from: 8, to: 20 }],
      hits: [{ from: 4, to: 14, box: [0, 84, 8, 78], z: 22, dmg: 14, stagger: 26, push: 9, every: 3, stop: 2 },
             { from: 15, to: 17, box: [0, 92, 8, 78], z: 22, dmg: 30, stagger: 90, push: 11, lift: 8, stop: 6 }] },
    // D ^ A
    rising: { ticks: 30, mp: 100, swing: [4], invuln: [1, 9], leap: { at: 4, vy: 15, vx: 3 }, air: true,
      hits: [{ from: 3, to: 8, box: [-10, 72, 0, 110], z: 20, dmg: 45, stagger: 90, push: 4, lift: 15, stop: 5 },
             { from: 10, to: 14, box: [-10, 72, 0, 110], z: 20, dmg: 20, stagger: 90, push: 4, lift: 9, every: 6, stop: 3 }] },
    // D v A
    moon: { ticks: 26, mp: 75, swing: [6], shot: { at: 8, kind: 'roof', x: 0, y: 0 },
      hits: [{ from: 7, to: 11, box: [-50, 78, 20, 140], z: 22, dmg: 25, stagger: 90, push: 4, lift: 13, stop: 5 }] },
    // D J A
    parry: { ticks: 30, mp: 100, parry: [2, 25], hits: [] },
    counter: { ticks: 26, swing: [3], invuln: [0, 25], drive: [{ from: 2, to: 5, vx: 14 }],
      hits: [{ from: 3, to: 8, box: [0, 100, 0, 90], z: 26, dmg: 75, stagger: 90, push: 12, lift: 9, stop: 9, unblockable: true }] },
  },
  specials: { DFA: 'crescent', DFJ: 'lunge', DUA: 'rising', DDA: 'moon', DJA: 'parry' },
};

export const CHARACTERS: Record<string, Character> = { darthnox };
