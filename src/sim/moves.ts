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
  sounds?: [number, 'draw' | 'click' | 'whistle' | 'fire' | 'throw'][];
  jump?: { move: string; from: number };  // pressing jump goes on into this
  grab?: { from: number; to: number; box: [number, number, number, number]; z?: number; then: string }; // catches through a block
  carry?: 'swing' | 'drop';               // what happens to the one in his grip
  release?: { at: number; dmg: number; vx: number; vy: number };
  slam?: { dmg: number; vy: number };     // landing drives the one in his grip into the ground
  reel?: number;                          // pulls the one on the rope in, units a tick
  plunge?: { at: number; vy: number; vx: number };
  teleport?: number;                      // tick at which he appears behind the nearest foe
  heal?: { at: number; hp: number };
  summon?: { at: number; hp: number; ticks: number };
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
  vz?: number; back?: boolean;
}

export interface ShotKind {
  vx: number; life: number; dmg: number; stagger: number; push: number; lift: number;
  box: [number, number, number, number]; z: number; pierce: boolean; every: number;
  stop?: number;                          // stands still from this tick
  from?: number;                          // harmless before this tick
  last?: { at: number; dmg: number; push: number; lift: number }; // closing cut
  vy?: number; g?: number;                // flies in an arc and is gone when it lands
  homing?: number;                        // steers toward the nearest foe (or, when it heals, the ally who needs it most)
  heal?: number; slow?: boolean;
  follow?: boolean;                       // stays with its owner and ends with his move
  grow?: number;                          // reaches full length after this many ticks
  hook?: boolean;                         // catches: the owner reels the victim in
  drops?: string;                         // on a hit this falls on the victim
  clash?: boolean;                        // two of these break each other
}

export interface Character {
  name: string;
  hp: number; mp: number;
  walk: number; walkZ: number; run: number; runZ: number;
  jumpV: number; jumpVx: number; jumpVz: number; dashV: number; dashVx: number;
  far?: { move: string; gap: number };    // attack with nobody closer than this
  magazine?: number;                      // free shots before each one costs MP
  range?: [number, number];               // the distance the computer likes to keep
  tall?: number;                          // height of the body that can be hit, default 78
  step?: number;                          // speed of the roll; his roll is a flicker that leaves a shadow
  armor: number;                          // damage taken multiplier
  moves: Record<string, Move>;
  specials: Record<string, string>;       // input -> move
}

export const SHOTS: Record<string, ShotKind> = {
  crescent: { vx: 14, life: 30, dmg: 42, stagger: 70, push: 13, lift: 7, box: [-30, 30, 0, 82], z: 20, pierce: false, every: 99, clash: true },
  // Kries
  cut: { vx: 13, life: 36, stop: 8, dmg: 9, stagger: 9, push: 1, lift: 0, box: [-34, 34, 6, 80], z: 18, pierce: true, every: 7 },
  burst1: { vx: 0, life: 20, dmg: 40, stagger: 90, push: 9, lift: 10, box: [-56, 56, 0, 90], z: 30, pierce: true, every: 99 },
  burst2: { vx: 0, life: 22, dmg: 62, stagger: 90, push: 12, lift: 11, box: [-95, 95, 0, 130], z: 44, pierce: true, every: 99 },
  burst3: { vx: 0, life: 24, dmg: 95, stagger: 90, push: 16, lift: 12, box: [-150, 150, 0, 170], z: 64, pierce: true, every: 99 },
  sphere: { vx: 0, life: 34, from: 3, dmg: 7, stagger: 5, push: 0, lift: 0, box: [-52, 52, 0, 104], z: 28, pierce: true, every: 3, last: { at: 27, dmg: 30, push: 14, lift: 9 } },
  cross: { vx: 0, life: 16, dmg: 32, stagger: 90, push: 16, lift: 8, box: [-56, 56, 0, 100], z: 22, pierce: true, every: 99 },
  rift: { vx: 0, life: 26, from: 8, dmg: 40, stagger: 90, push: 13, lift: 9, box: [-135, 135, 0, 84], z: 22, pierce: true, every: 99 },
  // Mathilde
  pole: { vx: 0, life: 17, follow: true, grow: 6, dmg: 36, stagger: 30, push: 5, lift: 0, box: [30, 210, 32, 74], z: 14, pierce: true, every: 99 },
  staff: { vx: 10, life: 85, homing: 2.4, dmg: 46, stagger: 90, push: 11, lift: 8, box: [-30, 30, 14, 74], z: 18, pierce: false, every: 99, clash: true },
  tornado: { vx: 4.5, life: 50, dmg: 44, stagger: 90, push: 1.5, lift: 19, box: [-42, 42, 0, 125], z: 26, pierce: true, every: 99 },
  // Cod1eh
  star: { vx: 21, life: 22, dmg: 8, stagger: 12, push: 2, lift: 0, box: [-14, 14, 42, 64], z: 14, pierce: false, every: 99 },
  kunai: { vx: 15, vy: 4, g: 0.55, life: 60, dmg: 17, stagger: 22, push: 3, lift: 0, box: [-20, 20, 0, 24], z: 14, pierce: false, every: 99 },
  smoke: { vx: 0, life: 100, slow: true, dmg: 0, stagger: 0, push: 0, lift: 0, box: [-78, 78, 0, 90], z: 44, pierce: true, every: 99 },
  rope: { vx: 0, life: 13, follow: true, grow: 8, hook: true, dmg: 18, stagger: 10, push: 0, lift: 0, box: [16, 220, 36, 62], z: 16, pierce: false, every: 99 },
  // J4Jc3
  bolt: { vx: 0, life: 24, from: 5, dmg: 58, stagger: 90, push: 5, lift: 15, box: [-72, 72, 0, 220], z: 42, pierce: true, every: 99 },
  flame: { vx: 0, life: 27, follow: true, grow: 5, dmg: 10, stagger: 12, push: 4, lift: 0, box: [20, 190, 4, 84], z: 24, pierce: true, every: 5, last: { at: 23, dmg: 20, push: 14, lift: 8 } },
  quake: { vx: 0, life: 12, dmg: 22, stagger: 90, push: 8, lift: 9, box: [-110, 110, 0, 14], z: 50, pierce: true, every: 99 },
  guard: { vx: 15, life: 70, dmg: 60, stagger: 90, push: 17, lift: 8, box: [-30, 40, 0, 90], z: 24, pierce: true, every: 99 },
  // Godschalk
  bullet: { vx: 42, life: 8, dmg: 14, stagger: 10, push: 2, lift: 0, box: [-24, 24, 46, 68], z: 13, pierce: false, every: 99 },
  beam: { vx: 0, life: 27, follow: true, grow: 3, dmg: 9, stagger: 9, push: 4, lift: 0, box: [44, 640, 40, 74], z: 17, pierce: true, every: 4, last: { at: 23, dmg: 26, push: 17, lift: 8 } },
  skull: { vx: 9, life: 95, homing: 2.6, dmg: 32, stagger: 90, push: 10, lift: 8, box: [-26, 26, 20, 74], z: 18, pierce: false, every: 99, clash: true },
  angel: { vx: 7, life: 130, homing: 3, heal: 45, dmg: 0, stagger: 0, push: 0, lift: 0, box: [-24, 24, 0, 90], z: 20, pierce: false, every: 99 },
  coin: { vx: 11, vy: 6, g: 1, life: 70, dmg: 8, stagger: 20, push: 1, lift: 0, box: [-14, 14, -4, 24], z: 18, pierce: false, every: 99, drops: 'safe' },
  safe: { vx: 0, vy: 0, g: 1.9, life: 60, dmg: 55, stagger: 90, push: 6, lift: 9, box: [-38, 38, 0, 76], z: 26, pierce: true, every: 99 },
};

const darthnox: Character = {
  name: 'DarthNox',
  hp: 500, mp: 500,
  walk: 6, walkZ: 3, run: 10.5, runZ: 1.8,
  jumpV: 16.3, jumpVx: 9, jumpVz: 3.5, dashV: 11, dashVx: 17,
  armor: 0.95,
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

// Jester with a bo staff: the fastest, fragile, lives in the air.
const vault: Move = { ticks: 60, mp: 20, air: true, swing: [1], leap: { at: 1, vy: 14, vx: 9 }, next: { move: 'launcher', from: 4 }, cancel: [{ input: 'DDA', from: 3, to: 40 }, { input: 'DJA', from: 3, to: 40 }], hits: [] };
const launcher: Move = { ticks: 20, air: true, swing: [2], leap: { at: 1, vy: 5, vx: 4 }, jump: { move: 'vault2', from: 8 },
  hits: [{ from: 3, to: 9, box: [-14, 88, -40, 100], z: 20, dmg: 26, stagger: 90, push: 4, lift: 13, stop: 5 }] };
const mathilde: Character = {
  name: 'Mathilde',
  hp: 500, mp: 500,
  walk: 7, walkZ: 3.4, run: 13.5, runZ: 2.3, step: 13,
  jumpV: 17, jumpVx: 10, jumpVz: 3.8, dashV: 11, dashVx: 21,
  armor: 0.97,
  moves: {
    slash1: { ticks: 11, swing: [2], next: { move: 'slash2', from: 5 }, drive: [{ from: 1, to: 3, vx: 4 }],
      hits: [{ from: 3, to: 5, box: [0, 90, 14, 88], dmg: 28, stagger: 20, push: 3, stop: 3 }] },
    slash2: { ticks: 11, swing: [2], next: { move: 'slash3', from: 5 }, drive: [{ from: 1, to: 3, vx: 4 }],
      hits: [{ from: 3, to: 5, box: [0, 100, 28, 70], dmg: 28, stagger: 16, push: 3, stop: 3 }] },
    slash3: { ticks: 20, swing: [4], drive: [{ from: 2, to: 6, vx: 5 }],
      hits: [{ from: 5, to: 9, box: [0, 88, 0, 104], dmg: 50, stagger: 90, push: 15, lift: 8, stop: 7 }] },
    runSlash: { ticks: 22, swing: [2], drive: [{ from: 0, to: 9, vx: 13 }],
      hits: [{ from: 3, to: 10, box: [0, 104, 20, 74], dmg: 54, stagger: 90, push: 17, lift: 7, stop: 7 }] },
    airSlash: { ticks: 18, air: true, swing: [3], hits: [{ from: 3, to: 10, box: [-16, 84, -14, 96], dmg: 40, stagger: 44, push: 5, stop: 4 }] },
    dashSlash: { ticks: 20, air: true, swing: [3], hits: [{ from: 3, to: 12, box: [-10, 88, -10, 96], dmg: 52, stagger: 90, push: 17, lift: 8, stop: 7 }] },
    // D > A, then jump, then attack, then jump ...
    extend: { ticks: 30, mp: 50, swing: [5], shots: [{ at: 6, kind: 'pole', x: 0, y: 0 }], jump: { move: 'vault', from: 9 }, hits: [] },
    vault, launcher, vault2: { ...vault, next: { move: 'launcher2', from: 4 } }, launcher2: { ...launcher, jump: undefined },
    // D v A
    whirl: { ticks: 46, mp: 60, swing: [4, 10, 16, 22, 28, 34], drive: [{ from: 3, to: 34, vx: 3.2 }], jump: { move: 'vault', from: 37 },
      hits: [{ from: 4, to: 33, box: [-20, 88, 0, 94], z: 20, dmg: 11, stagger: 7, push: 2, every: 4, stop: 1 },
             { from: 35, to: 39, box: [-10, 92, 0, 110], z: 22, dmg: 34, stagger: 90, push: 5, lift: 14, stop: 7 }] },
    toss: { ticks: 26, mp: 120, swing: [7], shots: [{ at: 9, kind: 'staff', x: 40, y: 0 }], hits: [] },
    twister: { ticks: 34, mp: 160, swing: [4, 10, 16], shots: [{ at: 14, kind: 'tornado', x: 52, y: 0 }], hits: [] },
    double: { ticks: 34, mp: 250, swing: [4, 12], summon: { at: 20, hp: 50, ticks: 420 }, hits: [] },
    // D J A
    dive: { ticks: 60, mp: 40, air: true, swing: [8], leap: { at: 2, vy: 15, vx: 6 }, plunge: { at: 9, vy: -13, vx: 14 },
      hits: [{ from: 9, to: 60, box: [0, 74, -34, 56], z: 18, dmg: 50, stagger: 90, push: 13, lift: 8, stop: 6 }] },
  },
  specials: { DFA: 'extend', DUA: 'toss', DDA: 'whirl', DUJ: 'twister', DDJ: 'double', DJA: 'dive' },
};

// Ninja: stars from afar, the hidden blade up close, and ways to get behind you.
const cod1eh: Character = {
  name: 'Cod1eh',
  hp: 500, mp: 500,
  walk: 6.2, walkZ: 3.2, run: 12.5, runZ: 2.1, step: 12,
  jumpV: 17, jumpVx: 10, jumpVz: 3.6, dashV: 11, dashVx: 20,
  armor: 1.12, far: { move: 'throw1', gap: 92 }, range: [70, 210],
  moves: {
    slash1: { ticks: 11, swing: [2], next: { move: 'slash2', from: 5 }, drive: [{ from: 1, to: 3, vx: 5 }],
      hits: [{ from: 3, to: 5, box: [0, 74, 28, 74], dmg: 20, stagger: 20, push: 3, stop: 3 }] },
    slash2: { ticks: 11, swing: [2], next: { move: 'slash3', from: 5 }, drive: [{ from: 1, to: 3, vx: 5 }],
      hits: [{ from: 3, to: 5, box: [0, 76, 28, 74], dmg: 22, stagger: 14, push: 3, stop: 3 }] },
    slash3: { ticks: 22, swing: [3], drive: [{ from: 2, to: 5, vx: 5 }],
      hits: [{ from: 4, to: 8, box: [0, 82, 0, 112], dmg: 46, stagger: 90, push: 10, lift: 12, stop: 7 }] },
    throw1: { ticks: 15, sounds: [[3, 'throw']], next: { move: 'throw2', from: 7 }, shots: [{ at: 4, kind: 'star', x: 34, y: 0 }], hits: [] },
    throw2: { ticks: 16, sounds: [[3, 'throw']], next: { move: 'throw1', from: 9 }, shots: [{ at: 4, kind: 'star', x: 34, y: 4 }], hits: [] },
    runSlash: { ticks: 24, swing: [2], drive: [{ from: 0, to: 9, vx: 15 }],
      hits: [{ from: 3, to: 11, box: [0, 92, 14, 66], dmg: 50, stagger: 90, push: 17, lift: 7, stop: 7 }] },
    airSlash: { ticks: 18, air: true, swing: [3], hits: [{ from: 3, to: 9, box: [-6, 80, -14, 92], dmg: 36, stagger: 40, push: 5, stop: 4 }] },
    dashSlash: { ticks: 20, air: true, swing: [3], hits: [{ from: 3, to: 12, box: [-6, 84, -10, 92], dmg: 56, stagger: 90, push: 17, lift: 8, stop: 7 }] },
    fan: { ticks: 26, mp: 45, sounds: [[7, 'throw']], shots: [-2.6, 0, 2.6].map(vz => ({ at: 8, kind: 'kunai', x: 36, y: 46, vz })), hits: [] },
    vanish: { ticks: 60, mp: 100, air: true, invuln: [1, 12], leap: { at: 3, vy: 13, vx: -9 }, shots: [{ at: 2, kind: 'smoke', x: 0, y: 0 }], hits: [] },
    ropethrow: { ticks: 32, mp: 60, sounds: [[5, 'throw']], shots: [{ at: 6, kind: 'rope', x: 0, y: 0 }], hits: [] },
    reel: { ticks: 60, reel: 9, hits: [] },
    behind: { ticks: 36, mp: 150, invuln: [6, 17], teleport: 13, swing: [17],
      hits: [{ from: 18, to: 22, box: [0, 84, 14, 74], z: 22, dmg: 42, stagger: 90, push: 15, lift: 8, stop: 8 }] },
    izuna: { ticks: 24, mp: 130, swing: [3], drive: [{ from: 2, to: 7, vx: 6 }], grab: { from: 4, to: 9, box: [0, 58, 0, 90], z: 16, then: 'izunadrop' }, hits: [] },
    izunadrop: { ticks: 90, air: true, carry: 'drop', leap: { at: 2, vy: 21, vx: 3 }, invuln: [0, 60], slam: { dmg: 66, vy: 10 }, hits: [] },
  },
  specials: { DFA: 'fan', DUJ: 'vanish', DDA: 'ropethrow', DDJ: 'behind', DJA: 'izuna' },
};

// Slow, heavy, takes a beating and gives a worse one.
const hammer: Move = { ticks: 40, swing: [12], next: { move: 'hammer2', from: 22 }, drive: [{ from: 8, to: 14, vx: 4 }],
  shots: [{ at: 15, kind: 'quake', x: 70, y: 0 }], hits: [{ from: 13, to: 17, box: [0, 104, 0, 120], z: 20, dmg: 64, stagger: 90, push: 15, lift: 9, stop: 10 }] };
const j4jc3: Character = {
  name: 'J4Jc3',
  hp: 560, mp: 500,
  walk: 4.4, walkZ: 2.4, run: 8.6, runZ: 1.5, step: 8,
  jumpV: 15, jumpVx: 7, jumpVz: 2.8, dashV: 10, dashVx: 14,
  armor: 0.88, tall: 58,
  moves: {
    slash1: { ticks: 15, swing: [3], next: { move: 'slash2', from: 7 }, drive: [{ from: 2, to: 5, vx: 4 }],
      hits: [{ from: 4, to: 7, box: [0, 62, 16, 66], dmg: 26, stagger: 22, push: 4, stop: 4 }] },
    slash2: { ticks: 17, swing: [3], next: { move: 'slash3', from: 8 }, drive: [{ from: 2, to: 6, vx: 4 }],
      hits: [{ from: 5, to: 8, box: [0, 64, 16, 68], dmg: 34, stagger: 16, push: 4, stop: 5 }] },
    slash3: { ticks: 28, swing: [6], drive: [{ from: 4, to: 8, vx: 5 }],
      hits: [{ from: 7, to: 12, box: [0, 66, 0, 104], dmg: 58, stagger: 90, push: 10, lift: 14, stop: 10 }] },
    runSlash: { ticks: 26, swing: [2], drive: [{ from: 0, to: 10, vx: 11 }],
      hits: [{ from: 3, to: 12, box: [0, 66, 8, 66], dmg: 58, stagger: 90, push: 18, lift: 8, stop: 9 }] },
    airSlash: { ticks: 20, air: true, swing: [3], hits: [{ from: 3, to: 11, box: [0, 68, 0, 60], dmg: 48, stagger: 90, push: 12, lift: 10, stop: 6 }] },
    dashSlash: { ticks: 24, air: true, swing: [3], hits: [{ from: 3, to: 14, box: [0, 70, 0, 62], dmg: 66, stagger: 90, push: 19, lift: 9, stop: 9 }] },
    headbutt: { ticks: 32, mp: 60, swing: [4], invuln: [3, 8], drive: [{ from: 4, to: 14, vx: 15 }],
      hits: [{ from: 4, to: 15, box: [0, 66, 8, 66], z: 20, dmg: 64, stagger: 90, push: 18, lift: 9, stop: 9 }] },
    thunder: { ticks: 34, mp: 100, shots: [{ at: 13, kind: 'bolt', x: 120, y: 0 }], hits: [] },
    grab: { ticks: 28, mp: 75, swing: [3], drive: [{ from: 2, to: 8, vx: 6 }], grab: { from: 4, to: 10, box: [0, 72, 0, 150], z: 20, then: 'giantswing' }, hits: [] },
    giantswing: { ticks: 52, carry: 'swing', swing: [6, 14, 21, 28, 34], invuln: [0, 40], release: { at: 38, dmg: 58, vx: 23, vy: 9 },
      hits: [{ from: 6, to: 38, box: [-80, 80, 0, 90], z: 26, dmg: 26, stagger: 90, push: 12, lift: 8, stop: 2 }] },
    fire: { ticks: 50, mp: 100, sounds: [[12, 'fire']], shots: [{ at: 13, kind: 'flame', x: 0, y: 0 }], hits: [] },
    hammer: { ...hammer, mp: 100 }, hammer2: { ...hammer, next: { move: 'hammer3', from: 22 } }, hammer3: { ...hammer, next: undefined },
    guard: { ticks: 34, mp: 150, sounds: [[6, 'whistle']], shots: [{ at: 14, kind: 'guard', x: -330, y: 0 }], hits: [] },
  },
  specials: { DFA: 'headbutt', DDA: 'thunder', DUA: 'grab', DFJ: 'fire', DDJ: 'hammer', DJA: 'guard' },
};

// Tuxedo, gold chains and a pistol: keeps his distance and keeps his friends alive.
const godschalk: Character = {
  name: 'Godschalk',
  hp: 500, mp: 500,
  walk: 5.6, walkZ: 3, run: 10.5, runZ: 1.8, step: 10,
  jumpV: 16.3, jumpVx: 9, jumpVz: 3.4, dashV: 11, dashVx: 17,
  armor: 1, far: { move: 'shoot', gap: 78 }, magazine: 5, range: [120, 270],
  moves: {
    shoot: { ticks: 14, next: { move: 'shoot', from: 7 }, shots: [{ at: 2, kind: 'bullet', x: 62, y: 0 }], hits: [] },
    slash1: { ticks: 11, swing: [2], next: { move: 'slash2', from: 5 }, drive: [{ from: 1, to: 3, vx: 4 }],
      hits: [{ from: 3, to: 5, box: [0, 58, 28, 78], dmg: 20, stagger: 20, push: 3, stop: 3 }] },
    slash2: { ticks: 12, swing: [2], next: { move: 'slash3', from: 6 }, drive: [{ from: 1, to: 4, vx: 4 }],
      hits: [{ from: 3, to: 6, box: [0, 70, 30, 78], dmg: 24, stagger: 14, push: 3, stop: 4 }] },
    slash3: { ticks: 22, swing: [5], drive: [{ from: 3, to: 7, vx: 5 }],
      hits: [{ from: 6, to: 10, box: [0, 74, 0, 104], dmg: 44, stagger: 90, push: 15, lift: 8, stop: 7 }] },
    runSlash: { ticks: 22, swing: [4], drive: [{ from: 0, to: 8, vx: 10 }],
      hits: [{ from: 5, to: 10, box: [0, 76, 0, 100], dmg: 48, stagger: 90, push: 17, lift: 8, stop: 7 }] },
    airSlash: { ticks: 20, air: true, swing: [3], hits: [{ from: 3, to: 11, box: [0, 78, 0, 74], dmg: 38, stagger: 62, push: 11, lift: 7, stop: 5 }] },
    dashSlash: { ticks: 22, air: true, swing: [3], hits: [{ from: 3, to: 13, box: [0, 80, 0, 76], dmg: 54, stagger: 90, push: 17, lift: 8, stop: 7 }] },
    laser: { ticks: 46, mp: 170, shots: [{ at: 11, kind: 'beam', x: 0, y: 0 }], hits: [] },
    chasers: { ticks: 34, mp: 200, shots: [{ at: 11, kind: 'skull', x: 30, y: 26, vz: -3 }, { at: 16, kind: 'skull', x: 30, y: 26, vz: 3 }], hits: [] },
    milk: { ticks: 46, mp: 150, heal: { at: 28, hp: 90 }, hits: [] },
    angels: { ticks: 38, mp: 240, shots: [10, 15, 20].map((at, i) => ({ at, kind: 'angel', x: [-20, 20, 0][i], y: 40, vz: [-3, 3, 0][i] })), hits: [] },
    coin: { ticks: 26, mp: 60, shots: [{ at: 7, kind: 'coin', x: 30, y: 52 }], hits: [] },
    spin: { ticks: 36, mp: 150, swing: [6, 14, 22], shots: [7, 14, 21].flatMap(at => [false, true].flatMap(back => [-4, 0, 4].map(vz => ({ at, kind: 'bullet', x: 44, y: 0, vz, back })))), hits: [] },
  },
  specials: { DFA: 'laser', DUA: 'chasers', DDA: 'milk', DUJ: 'angels', DDJ: 'coin', DJA: 'spin' },
};

export const CHARACTERS: Record<string, Character> = { darthnox, kries, mathilde, cod1eh, j4jc3, godschalk };
