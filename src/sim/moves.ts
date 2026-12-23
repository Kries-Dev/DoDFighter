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
  shots?: ShotSpec[];
  charge?: { at: number; levels: [number, number] }; // holding attack stops the move here; ticks for level 2 and 3
  leaves?: number;                        // tick at which a shadow stays behind
  swap?: number;                          // tick at which fighter and shadow trade places
  sounds?: [number, 'draw' | 'click'][];
  invuln?: [number, number];
  parry?: [number, number];
  next?: { move: string; from: number };  // pressing attack chains into this
  cancel?: { input: string; from: number; to: number }[];
  air?: boolean;                          // ends when it lands
  swing?: number[];                       // ticks with a swish
}

export interface ShotSpec {
  at: number; kind: string; x: number; y: number;
  echo?: boolean;                         // the shadow does it too
  seek?: number;                          // opens on the nearest foe ahead within this distance
  levels?: boolean;                       // kind + 1, 2 or 3 by charge
}

export interface ShotKind {
  vx: number; life: number; dmg: number; stagger: number; push: number; lift: number;
  box: [number, number, number, number]; z: number; pierce: boolean; every: number;
  stop?: number;                          // stands still from this tick
  from?: number;                          // harmless before this tick
  last?: { at: number; dmg: number; push: number; lift: number }; // closing cut
}

export interface Character {
  name: string;
  hp: number; mp: number;
  walk: number; walkZ: number; run: number; runZ: number;
  jumpV: number; jumpVx: number; jumpVz: number; dashV: number; dashVx: number;
  step?: number;                          // speed of the roll; his roll is a flicker that leaves a shadow
  armor: number;                          // damage taken multiplier
  moves: Record<string, Move>;
  specials: Record<string, string>;       // input -> move
}

export const SHOTS: Record<string, ShotKind> = {
  crescent: { vx: 14, life: 30, dmg: 42, stagger: 70, push: 13, lift: 7, box: [-30, 30, 0, 82], z: 20, pierce: false, every: 99 },
  // Kries
  cut: { vx: 13, life: 36, stop: 8, dmg: 9, stagger: 9, push: 1, lift: 0, box: [-34, 34, 6, 80], z: 18, pierce: true, every: 7 },
  burst1: { vx: 0, life: 20, dmg: 40, stagger: 90, push: 9, lift: 10, box: [-56, 56, 0, 90], z: 30, pierce: true, every: 99 },
  burst2: { vx: 0, life: 22, dmg: 62, stagger: 90, push: 12, lift: 11, box: [-95, 95, 0, 130], z: 44, pierce: true, every: 99 },
  burst3: { vx: 0, life: 24, dmg: 95, stagger: 90, push: 16, lift: 12, box: [-150, 150, 0, 170], z: 64, pierce: true, every: 99 },
  sphere: { vx: 0, life: 34, from: 3, dmg: 7, stagger: 5, push: 0, lift: 0, box: [-52, 52, 0, 104], z: 28, pierce: true, every: 3, last: { at: 27, dmg: 30, push: 14, lift: 9 } },
  cross: { vx: 0, life: 16, dmg: 32, stagger: 90, push: 16, lift: 8, box: [-56, 56, 0, 100], z: 22, pierce: true, every: 99 },
  rift: { vx: 0, life: 26, from: 8, dmg: 40, stagger: 90, push: 13, lift: 9, box: [-135, 135, 0, 84], z: 22, pierce: true, every: 99 },
};

const darthnox: Character = {
  name: 'DarthNox',
  hp: 500, mp: 500,
  walk: 6, walkZ: 3, run: 10.5, runZ: 1.8,
  jumpV: 16.3, jumpVx: 9, jumpVz: 3.5, dashV: 11, dashVx: 17,
  armor: 1,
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
    crescent: { ticks: 26, mp: 60, swing: [6], shots: [{ at: 8, kind: 'crescent', x: 50, y: 0 }],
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

// Fists and boots; the katana only leaves its scabbard for sword moves. His shadow repeats the big ones.
const kries: Character = {
  name: 'Kries',
  hp: 500, mp: 500,
  walk: 6.4, walkZ: 3.1, run: 12, runZ: 2, step: 15,
  jumpV: 16.3, jumpVx: 9.5, jumpVz: 3.5, dashV: 11, dashVx: 18,
  armor: 1.1,
  moves: {
    slash1: { ticks: 11, swing: [2], next: { move: 'slash2', from: 5 }, drive: [{ from: 1, to: 3, vx: 4 }],
      hits: [{ from: 3, to: 5, box: [0, 64, 34, 78], dmg: 20, stagger: 20, push: 3, stop: 3 }] },
    slash2: { ticks: 14, swing: [2], next: { move: 'slash3', from: 6 }, drive: [{ from: 1, to: 4, vx: 5 }],
      hits: [{ from: 3, to: 6, box: [0, 68, 34, 78], dmg: 28, stagger: 16, push: 3, stop: 4 }] },
    slash3: { ticks: 32, swing: [3, 9], sounds: [[1, 'draw'], [28, 'click']], drive: [{ from: 2, to: 5, vx: 5 }, { from: 8, to: 11, vx: 5 }],
      hits: [{ from: 3, to: 6, box: [0, 84, 0, 104], dmg: 22, stagger: 6, push: 2, stop: 4 },
             { from: 10, to: 14, box: [0, 92, 0, 104], dmg: 45, stagger: 90, push: 15, lift: 8, stop: 8 }] },
    runSlash: { ticks: 24, swing: [3], drive: [{ from: 0, to: 10, vx: 12 }],
      hits: [{ from: 4, to: 11, box: [0, 72, 24, 82], dmg: 52, stagger: 90, push: 18, lift: 7, stop: 8 }] },
    airSlash: { ticks: 20, air: true, swing: [3],
      hits: [{ from: 4, to: 10, box: [-10, 70, 6, 84], dmg: 42, stagger: 62, push: 11, lift: 7, stop: 5 }] },
    dashSlash: { ticks: 22, air: true, swing: [3],
      hits: [{ from: 4, to: 12, box: [-10, 72, 0, 84], dmg: 60, stagger: 90, push: 17, lift: 8, stop: 8 }] },
    // D > A: Draw Cut
    drawcut: { ticks: 30, mp: 50, swing: [6], sounds: [[4, 'draw'], [27, 'click']], shots: [{ at: 7, kind: 'cut', x: 44, y: 0 }],
      hits: [{ from: 6, to: 8, box: [0, 86, 10, 80], dmg: 26, stagger: 14, push: 2, stop: 4 }] },
    // D ^ A: Void Surge, hold attack to charge
    surge: { ticks: 34, mp: 75, sounds: [[2, 'draw'], [31, 'click']], charge: { at: 9, levels: [14, 32] },
      shots: [{ at: 11, kind: 'burst', x: 26, y: 0, levels: true, echo: true }], hits: [] },
    // D v A: Severed Space
    severed: { ticks: 40, mp: 150, swing: [6], sounds: [[5, 'draw'], [26, 'click']],
      shots: [{ at: 27, kind: 'sphere', x: 150, y: 0, seek: 450, echo: true }],
      hits: [{ from: 6, to: 8, box: [0, 84, 10, 84], dmg: 18, stagger: 25, push: 4, stop: 4 }] },
    // D > J: Shadow Rush
    rush: { ticks: 34, mp: 75, leaves: 3, swing: [5, 10], sounds: [[4, 'draw'], [31, 'click']], invuln: [4, 15], drive: [{ from: 4, to: 14, vx: 24 }, { from: 15, to: 20, vx: 0 }],
      shots: [{ at: 18, kind: 'rift', x: -125, y: 0 }],
      hits: [{ from: 4, to: 15, box: [-20, 84, 0, 80], z: 24, dmg: 24, stagger: 26, push: 1, stop: 1 }] },
    // D v J: Phantom Flurry
    flurry: { ticks: 40, mp: 100, swing: [4, 9, 14, 20], sounds: [[2, 'draw'], [37, 'click']], drive: [{ from: 3, to: 21, vx: 4.5 }],
      shots: [{ at: 21, kind: 'cross', x: 58, y: 0, echo: true }],
      hits: [{ from: 4, to: 6, box: [0, 86, 0, 92], dmg: 15, stagger: 12, push: 4, stop: 3 },
             { from: 9, to: 11, box: [0, 86, 0, 92], dmg: 15, stagger: 12, push: 4, stop: 3 },
             { from: 14, to: 16, box: [0, 86, 0, 92], dmg: 15, stagger: 12, push: 4, stop: 3 }] },
    // D J A: Swap with the shadow
    swap: { ticks: 14, mp: 25, swap: 5, invuln: [0, 12], hits: [] },
  },
  specials: { DFA: 'drawcut', DUA: 'surge', DDA: 'severed', DFJ: 'rush', DDJ: 'flurry', DJA: 'swap' },
};

export const CHARACTERS: Record<string, Character> = { darthnox, kries };
