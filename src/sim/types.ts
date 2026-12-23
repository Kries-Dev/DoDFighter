// The whole match is plain data: it can be copied, compared, sent and replayed.
// World units follow Little-Fighter scale: a fighter is ~80 tall, 30 ticks a second.
// x runs left-right, y up, z toward the camera (the depth lane).

export const TICK_RATE = 30;

export const Btn = { left: 1, right: 2, up: 4, down: 8, attack: 16, jump: 32, defend: 64 } as const;

export type FighterState =
  | 'idle' | 'walk' | 'run' | 'skid' | 'squat' | 'air' | 'dash' | 'land'
  | 'defend' | 'roll' | 'hurt' | 'fall' | 'wall' | 'held' | 'dizzy' | 'lie' | 'getup' | 'move' | 'dead';

export interface Fighter {
  id: number;
  char: string;
  team: number;
  cpu: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  face: 1 | -1;
  state: FighterState;
  t: number;              // ticks in this state
  move: string;           // move name while state is 'move'
  hits: Record<number, number>; // victim id * 8 + hit number -> move tick it may land again
  hp: number;
  redHp: number;          // how far health can recover
  mp: number;
  guard: number;          // guard damage; breaks above 45
  stagger: number;        // builds with hits; knocks down above 60
  wall: number;           // wall bounces since last standing
  juggle: number;         // hits taken in the air since last standing
  invuln: number;
  freeze: number;         // hit-stop ticks
  buttons: number;        // held last tick
  taps: number[];         // recent fresh presses: button * 1000000 + tick
  buffer: number;         // tick until which a buffered attack stays valid
  hurtSide: 0 | 1;
  charge: number;         // ticks a held special has been charged
  shadow: { x: number; z: number; face: 1 | -1; t: number } | null; // Kries leaves one behind; it copies some specials
  slow: number;           // ticks left in smoke: walks and runs at half speed
  hold: number;           // id of the fighter in this one's grip, 0 = nobody
  ammo: number; reload: number; // reload: ticks without doing anything
  shot: number; shotUntil: number; // bullets taken in this exchange, and the tick when that is forgotten
  summon: number;         // 0 = a real fighter, else ticks this helper still stays
  ai: { until: number; buttons: number };
}

export interface Shot {
  id: number;
  kind: string;
  owner: number;
  team: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  by: string;             // move that fired it
  off: number;            // distance from the owner, for shots that stay with him
  face: 1 | -1;
  t: number;
  hits: Record<number, number>;
  dead: boolean;
  done: boolean;          // the closing cut has landed
}

// Things that happened this tick, for the view and the sound. Never read by the simulation.
export interface GameEvent {
  kind: 'swing' | 'hit' | 'block' | 'break' | 'knock' | 'thud' | 'jump' | 'land' | 'cast' | 'parry' | 'ko' | 'step' | 'nomp' | 'wall' | 'draw' | 'burst' | 'click' | 'swap' | 'tear' | 'gun' | 'dry' | 'bolt' | 'fire' | 'beam' | 'slam' | 'heal' | 'throw' | 'whirl' | 'rope' | 'smoke' | 'coin' | 'whistle' | 'grab';
  x: number; y: number; z: number;
  face: number; power: number; who: number;
}

/** Practice: nobody can be beaten, and one fighter is the dummy. */
export interface Practice {
  dummy: number; does: 'stand' | 'block' | 'jump' | 'fight'; energy: boolean; // energy: never runs out
  last: number; total: number; hits: number; best: number; over: boolean;     // damage done to the dummy; over: it has recovered, the next hit starts a new count
}

export interface Match {
  practice?: Practice;
  tick: number;
  rng: number;
  nextId: number;
  width: number;
  depth: number;
  fighters: Fighter[];
  shots: Shot[];
  winner: number;         // team, -1 while fighting, -2 draw
  overAt: number;
  events: GameEvent[];
}
