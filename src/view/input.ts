import { Btn } from '../sim/types';

export type Action = keyof typeof Btn;
export const ACTIONS: Action[] = ['up', 'down', 'left', 'right', 'attack', 'jump', 'defend'];
export type Keys = Record<Action, string>;
const DEFAULTS: Keys[] = [
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', attack: 'KeyA', jump: 'KeyS', defend: 'KeyD' },
  { left: 'Numpad4', right: 'Numpad6', up: 'Numpad8', down: 'Numpad5', attack: 'KeyJ', jump: 'KeyK', defend: 'KeyL' },
];
const STORE = 'dod-controls-1';
const NAMES: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: 'Space', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', AltRight: 'AltGr', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', CapsLock: 'Caps',
  Comma: ',', Period: '.', Semicolon: ';', Quote: "'", Slash: '/', Backslash: '\\', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backquote: '`', IntlBackslash: '<' };

/** Keyboard, gamepad and touch as button bits. A tap shorter than one tick is never lost. */
export class Input {
  private held = [0, 0];
  private fresh = [0, 0];
  private layout: Map<string, string> | null = null;
  private waiting: ((code: string | null) => void) | null = null;
  touch = 0;
  active = () => true;            // while false, keys belong to the menus
  onLabels = () => {};
  keys: Keys[] = structuredClone(DEFAULTS);

  constructor(onKey: (e: KeyboardEvent) => void) {
    try { const s = JSON.parse(localStorage.getItem(STORE) ?? 'null'); if (Array.isArray(s)) s.slice(0, 2).forEach((k, p) => ACTIONS.forEach(a => { if (typeof k?.[a] === 'string') this.keys[p][a] = k[a]; })); } catch { /* first visit or no storage */ }
    // letters as they are printed on this keyboard (AZERTY, QWERTY, ...)
    (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().then(m => { this.layout = m; this.onLabels(); }).catch(() => {});
    addEventListener('keydown', e => {
      if (this.waiting) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { const w = this.waiting; this.waiting = null; if (!this.layout && e.key.length === 1) this.seen.set(e.code, e.key); w(e.code === 'Escape' ? null : e.code); } return; }
      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !this.layout && this.seen.get(e.code) !== e.key.toLowerCase()) { this.seen.set(e.code, e.key.toLowerCase()); this.onLabels(); }
      if (this.active()) this.keys.forEach((map, p) => { const b = this.bit(map, e.code); if (b) { if (!e.repeat) this.fresh[p] |= b; this.held[p] |= b; e.preventDefault(); } });
      onKey(e);
    });
    addEventListener('keyup', e => this.keys.forEach((map, p) => { const b = this.bit(map, e.code); if (b) this.held[p] &= ~b; }));
    addEventListener('blur', () => this.clear());
  }
  private seen = new Map<string, string>();
  private bit(map: Keys, code: string) { let b = 0; for (const a of ACTIONS) if (map[a] === code) b |= Btn[a]; return b; }
  clear() { this.held = [0, 0]; this.fresh = [0, 0]; this.touch = 0; }

  /** The name of a key as printed on this keyboard. */
  name(code: string): string {
    if (NAMES[code] && !this.layout?.get(code)) return NAMES[code];
    const l = this.layout?.get(code) ?? this.seen.get(code); if (l) return l.toUpperCase();
    if (code.startsWith('Numpad')) { const r = code.slice(6); return 'Num ' + ({ Add: '+', Subtract: '-', Multiply: '*', Divide: '/', Decimal: '.', Enter: 'Enter' }[r] ?? r); }
    return code.replace(/^Key|^Digit/, '');
  }
  label(p: number, a: Action) { return this.name(this.keys[p][a]); }
  /** Waits for the next key. Resolves to false when cancelled with Esc or by another request. A key in use trades places. */
  rebind(p: number, a: Action): Promise<boolean> {
    this.waiting?.(null);
    return new Promise(done => { this.waiting = code => {
      if (code) { const old = this.keys[p][a]; for (const k of this.keys) for (const o of ACTIONS) if (k[o] === code) k[o] = old; this.keys[p][a] = code; this.save(); }
      done(!!code);
    }; });
  }
  cancel() { this.waiting?.(null); this.waiting = null; }
  uses(code: string) { return this.keys.some(k => ACTIONS.some(a => k[a] === code)); }
  reset() { this.cancel(); this.keys = structuredClone(DEFAULTS); this.save(); }
  private save() { try { localStorage.setItem(STORE, JSON.stringify(this.keys)); } catch { /* not remembered then */ } }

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
