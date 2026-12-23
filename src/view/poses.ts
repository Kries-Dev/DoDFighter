// Which animation shows each state and move. The match decides the timing; keys map its ticks
// to a fraction of the clip, so the blade passes exactly while the hit is active.
export interface Pose {
  clip: string;
  loop?: number;                 // plays on its own at this speed
  perUnit?: number;              // cycles per world unit travelled (feet don't slide)
  keys?: [number, number][];     // [[tick, fraction of the clip], ...]
  blend?: number;                // seconds to fade in
  lean?: number;
}

export const STATE_POSES: Record<string, Pose> = {
  idle: { clip: 'sword_idle', loop: 1, blend: 0.12 },
  walk: { clip: 'walk_loop', perUnit: 1 / 115, blend: 0.1 },
  run: { clip: 'sprint_loop', perUnit: 1 / 195, blend: 0.08, lean: 0.06 },
  skid: { clip: 'jump_land', keys: [[0, 0.2], [8, 0.45]], blend: 0.06, lean: -0.16 },
  squat: { clip: 'jump_start', keys: [[0, 0], [3, 0.04]], blend: 0.05 },
  air: { clip: 'jump_start', keys: [[0, 0.07], [7, 0.36], [20, 0.95]], blend: 0.05 },
  dash: { clip: 'jump_start', keys: [[0, 0.1], [5, 0.36], [20, 0.7]], blend: 0.05, lean: 0.3 },
  land: { clip: 'jump_land', keys: [[0, 0.08], [5, 0.3]], blend: 0.05 },
  defend: { clip: 'sword_block', keys: [[0, 0.1], [3, 0.3], [40, 0.5]], blend: 0.05 },
  roll: { clip: 'roll', keys: [[0, 0.03], [12, 0.58], [16, 0.78]], blend: 0.05 },
  hurt: { clip: 'hit_chest', keys: [[0, 0], [5, 0.3], [12, 1]], blend: 0.03, lean: -0.12 },
  hurt2: { clip: 'hit_head', keys: [[0, 0], [5, 0.3], [12, 1]], blend: 0.03, lean: -0.18 },
  fall: { clip: 'hit_knockback', keys: [[0, 0.08], [7, 0.33], [18, 0.6]], blend: 0.05 },
  lie: { clip: 'hit_knockback', keys: [[0, 0.7], [7, 1]], blend: 0.06 },
  dead: { clip: 'hit_knockback', keys: [[0, 1]], blend: 0.1 },
  getup: { clip: 'kip_up', keys: [[0, 0.02], [10, 0.5], [18, 0.85]], blend: 0.06 },
};

export const CLIPS: Record<string, Pose> = {
  slash1: { clip: 'sword_regular_a', keys: [[0, 0.2], [3, 0.42], [6, 0.66], [14, 1]], blend: 0.04 },
  slash2: { clip: 'sword_regular_b', keys: [[0, 0.3], [3, 0.42], [6, 0.64], [14, 1]], blend: 0.04 },
  slash3: { clip: 'sword_regular_c', keys: [[0, 0.09], [4, 0.27], [7, 0.4], [14, 0.55], [22, 0.76]], blend: 0.04 },
  runSlash: { clip: 'sword_regular_b', keys: [[0, 0.32], [3, 0.44], [7, 0.64], [20, 1]], blend: 0.05 },
  airSlash: { clip: 'sword_attack', keys: [[0, 0.12], [3, 0.22], [6, 0.36], [18, 0.5]], blend: 0.04 },
  dashSlash: { clip: 'sword_attack', keys: [[0, 0.12], [3, 0.22], [6, 0.36], [22, 0.5]], blend: 0.04, lean: 0.2 },
  crescent: { clip: 'sword_attack', keys: [[0, 0.04], [5, 0.19], [9, 0.36], [16, 0.52], [24, 0.85]], blend: 0.05 },
  lunge: { clip: 'sword_regular_c', keys: [[0, 0.2], [4, 0.38], [16, 0.55], [24, 0.76]], blend: 0.04, lean: 0.08 },
  rising: { clip: 'sword_attack', keys: [[0, 0.5], [3, 0.42], [7, 0.19], [30, 0.13]], blend: 0.05 },
  moon: { clip: 'sword_regular_c', keys: [[0, 0.02], [6, 0.2], [11, 0.38], [18, 0.55], [26, 0.78]], blend: 0.05 },
  parry: { clip: 'sword_block', keys: [[0, 0.1], [3, 0.3], [25, 0.5], [30, 0.62]], blend: 0.04 },
  counter: { clip: 'sword_regular_c', keys: [[0, 0.27], [3, 0.4], [14, 0.55], [26, 0.78]], blend: 0.03, lean: 0.08 },
};
