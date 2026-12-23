import { Btn } from '../sim/types';

const PLAYERS: Record<string, number>[] = [
  { ArrowLeft: Btn.left, ArrowRight: Btn.right, ArrowUp: Btn.up, ArrowDown: Btn.down, KeyA: Btn.attack, KeyS: Btn.jump, KeyD: Btn.defend },
  { Numpad4: Btn.left, Numpad6: Btn.right, Numpad8: Btn.up, Numpad5: Btn.down, KeyJ: Btn.attack, KeyK: Btn.jump, KeyL: Btn.defend },
];

/** Keyboard, gamepad and touch as button bits. A tap shorter than one tick is never lost. */
export class Input {
  private held = [0, 0];
  private fresh = [0, 0];
  touch = 0;

  constructor(onKey: (e: KeyboardEvent) => void) {
    addEventListener('keydown', e => {
      PLAYERS.forEach((map, p) => { const b = map[e.code]; if (b) { if (!e.repeat) this.fresh[p] |= b; this.held[p] |= b; e.preventDefault(); } });
      onKey(e);
    });
    addEventListener('keyup', e => PLAYERS.forEach((map, p) => { const b = map[e.code]; if (b) this.held[p] &= ~b; }));
    addEventListener('blur', () => { this.held = [0, 0]; this.fresh = [0, 0]; this.touch = 0; });
  }

  press(b: number) { this.touch |= b; this.fresh[0] |= b; }
  release(b: number) { this.touch &= ~b; }

  /** Buttons for one simulation tick. */
  read(player: number): number {
    let b = this.held[player] | this.fresh[player];
    this.fresh[player] = 0;
    if (player === 0) b |= this.touch;
    const pad = navigator.getGamepads?.()[player];
    if (pad) {
      const [x = 0, y = 0] = pad.axes, on = (i: number) => pad.buttons[i]?.pressed;
      if (x < -0.4 || on(14)) b |= Btn.left; if (x > 0.4 || on(15)) b |= Btn.right;
      if (y < -0.4 || on(12)) b |= Btn.up; if (y > 0.4 || on(13)) b |= Btn.down;
      if (on(2)) b |= Btn.attack; if (on(0)) b |= Btn.jump; if (on(1) || on(5)) b |= Btn.defend;
    }
    return b;
  }
}
