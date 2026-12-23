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
  crescent: { vx: 14, life: 30, dmg: 42, stagger: 70, push: 13, lift: 7, box: [-30, 30, 0, 82], z: 20, pierce: false, every: 99 },
};

const darthnox: Character = {
  name: 'DarthNox',
  hp: 500, mp: 500,
  walk: 6, walkZ: 3, run: 10.5, runZ: 1.8,
  jumpV: 16.3, jumpVx: 9, jumpVz: 3.5, dashV: 11, dashVx: 17,
  armor: 1.1,
  // Timed to the drawn clips (src/view/clips.ts). A push of 13 or more sends a victim into the wall from a good distance.
  moves: {
    slash1: { ticks: 14, swing: [3], next: { move: 'slash2', from: 6 },
      drive: [{ from: 2, to: 5, vx: 4 }],
      hits: [{ from: 4, to: 7, box: [0, 80, 4, 86], dmg: 30, stagger: 22, push: 4, stop: 4 }] },
    slash2: { ticks: 14, swing: [3], next: { move: 'slash3', from: 6 },
      drive: [{ from: 2, to: 5, vx: 4 }],
      hits: [{ from: 4, to: 7, box: [0, 80, 14, 100], dmg: 30, stagger: 16, push: 3, stop: 4 }] },
    slash3: { ticks: 24, swing: [5],
      drive: [{ from: 3, to: 7, vx: 7 }],
      hits: [{ from: 6, to: 10, box: [0, 88, 0, 100], dmg: 50, stagger: 80, push: 15, lift: 8, stop: 8 }] },
    runSlash: { ticks: 20, swing: [2], drive: [{ from: 0, to: 8, vx: 11 }],
      hits: [{ from: 3, to: 8, box: [4, 88, 0, 80], dmg: 55, stagger: 80, push: 16, lift: 8, stop: 7 }] },
    airSlash: { ticks: 18, air: true, swing: [3],
      hits: [{ from: 3, to: 9, box: [0, 78, -14, 92], dmg: 40, stagger: 40, push: 5, stop: 4 }] },
    dashSlash: { ticks: 22, air: true, swing: [3],
      hits: [{ from: 3, to: 12, box: [0, 84, -10, 92], dmg: 65, stagger: 80, push: 17, lift: 8, stop: 8 }] },
    // D > A
    crescent: { ticks: 26, mp: 60, swing: [6], shot: { at: 8, kind: 'crescent', x: 50, y: 0 },
      hits: [{ from: 7, to: 10, box: [0, 74, 10, 76], dmg: 30, stagger: 70, push: 9, lift: 7, stop: 4 }] },
    // D > J
    lunge: { ticks: 24, mp: 75, swing: [4], invuln: [4, 14], drive: [{ from: 4, to: 15, vx: 16 }],
      cancel: [{ input: 'DUA', from: 8, to: 20 }],
      hits: [{ from: 4, to: 14, box: [0, 84, 8, 78], z: 22, dmg: 14, stagger: 26, push: 9, every: 3, stop: 2 },
             { from: 15, to: 17, box: [0, 92, 8, 78], z: 22, dmg: 30, stagger: 90, push: 17, lift: 8, stop: 8 }] },
    // D ^ A
    rising: { ticks: 30, mp: 100, swing: [4], invuln: [1, 9], leap: { at: 4, vy: 15, vx: 3 }, air: true,
      hits: [{ from: 3, to: 8, box: [-10, 78, -6, 120], z: 20, dmg: 45, stagger: 90, push: 4, lift: 15, stop: 6 },
             { from: 10, to: 14, box: [-10, 78, -6, 120], z: 20, dmg: 20, stagger: 90, push: 4, lift: 9, every: 6, stop: 3 }] },
    // D v A
    cyclone: { ticks: 36, mp: 75, swing: [5, 11, 17, 22],
      hits: [{ from: 6, to: 21, box: [-76, 80, 0, 84], z: 24, dmg: 11, stagger: 12, push: 1, every: 5, stop: 2 },
             { from: 22, to: 25, box: [-76, 86, 0, 84], z: 24, dmg: 32, stagger: 90, push: 15, lift: 9, stop: 8 }] },
    // D J A
    parry: { ticks: 30, mp: 100, parry: [2, 25], hits: [] },
    counter: { ticks: 26, swing: [2], invuln: [0, 25], drive: [{ from: 1, to: 4, vx: 14 }],
      hits: [{ from: 3, to: 8, box: [0, 100, 0, 90], z: 26, dmg: 75, stagger: 90, push: 18, lift: 9, stop: 10, unblockable: true }] },
  },
  specials: { DFA: 'crescent', DFJ: 'lunge', DUA: 'rising', DDA: 'cyclone', DJA: 'parry' },
};

export const CHARACTERS: Record<string, Character> = { darthnox };
