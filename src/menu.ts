import { CHARACTERS } from './sim/moves';
import type { Entry } from './sim/sim';
import type { Practice } from './sim/types';
import { Action, ACTIONS, Input } from './view/input';
import noxFace from './assets/ui/darthnox.webp?inline';
import kriesFace from './assets/ui/kries.webp?inline';
import mathildeFace from './assets/ui/mathilde.webp?inline';
import cod1ehFace from './assets/ui/cod1eh.webp?inline';
import j4jc3Face from './assets/ui/j4jc3.webp?inline';
import godschalkFace from './assets/ui/godschalk.webp?inline';

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const ROSTER: Record<string, { face: string; line: string; moves: Record<string, string>; hint: string }> = {
  darthnox: { face: noxFace, line: 'Musketeer. Long reach, steady pressure.', hint: '', moves: { crescent: 'Crescent wave', lunge: 'Lunge', rising: 'Rising slash', cyclone: 'Cyclone', parry: 'Parry and counter' } },
  kries: { face: kriesFace, line: 'Fists, boots and a katana. Faster, and he leaves a shadow.', hint: 'Defend while running, or Shadow rush, leaves a shadow for a moment. It repeats Void surge, Severed space and the end of Phantom flurry.', moves: { drawcut: 'Draw cut', rush: 'Shadow rush', surge: 'Void surge, hold to charge', severed: 'Severed space', flurry: 'Phantom flurry', swap: 'Trade places with the shadow' } },
  mathilde: { face: mathildeFace, line: 'Jester with a staff. The fastest, but she breaks easily.', hint: 'Press jump during Long staff to vault, attack in the air to launch, then jump again to follow.', moves: { extend: 'Long staff', toss: 'Staff that seeks', whirl: 'Whirling staff', twister: 'Card twister', double: 'Double that fights along', dive: 'Dive' } },
  cod1eh: { face: cod1ehFace, line: 'Ninja. Stars from afar, a hidden blade up close.', hint: 'Attack throws a star when nobody is near. The rope leaves its victim dizzy, so follow up.', moves: { fan: 'Three kunai', vanish: 'Smoke and gone', ropethrow: 'Rope pull', behind: 'Appear behind', izuna: 'Head-first drop' } },
  j4jc3: { face: j4jc3Face, line: 'Short, round and hard to stop. Slow, but every hit hurts.', hint: 'Keep pressing attack during Hammer for up to three blows. Grabs go through a block.', moves: { headbutt: 'Headbutt', thunder: 'Lightning', grab: 'Giant swing', fire: 'Fire breath', hammer: 'Hammer', guard: 'Call the bodyguard' } },
  godschalk: { face: godschalkFace, line: 'Pistol, gold and good manners. Keeps his distance and his friends alive.', hint: 'Five shots are free, after that each costs energy. He reloads after eight seconds without attacking. The second bullet knocks down. Up close, attack uses the gun as a club.', moves: { laser: 'Golden beam', chasers: 'Two hunting skulls', milk: 'Milk, heals him', angels: 'Money angels, heal the team', coin: 'Coin that brings a safe', spin: 'Bullets all around' } },
};
const ids = Object.keys(ROSTER);
const TITLES: Record<Action, string> = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', attack: 'Attack', jump: 'Jump', defend: 'Defend' };
export type Mode = 'duel' | 'team' | 'local' | 'practice';
/** What the dummy does and whether energy runs out; kept from one practice to the next. */
export const drill: { does: Practice['does']; energy: boolean } = { does: 'stand', energy: true };

/** Main menu, fighter choice and controls. */
export class Menu {
  private page = 'main'; private mode: Mode = 'duel'; private picks: string[] = []; private shown = ids[0]; paused = false;
  constructor(private input: Input, private hooks: { fight(entries: Entry[], practice: boolean): void; practising(): boolean; drill(): void; middle(): void; resume(): void; quit(): void; sound: { muted: boolean; music: boolean }; pads(): void }) {
    input.onLabels = () => this.draw();
    $('#menu').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]'); if (b) this.act(b.dataset.do!, b.dataset.v ?? ''); };
    const look = (e: Event) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do=pick]'); if (b && b.dataset.v !== this.shown) { this.shown = b.dataset.v!; this.info(); } };
    $('#menu').onpointerover = look; $('#menu').addEventListener('focusin', look);
    this.draw();
  }
  get open() { return !$('#menu').hidden; }
  show(paused: boolean) { this.paused = paused; this.go('main'); $('#menu').hidden = false; }
  hide() { this.input.cancel(); $('#menu').hidden = true; }
  back() { if (this.page === 'main') { if (this.paused) this.hooks.resume(); } else if (this.page === 'pick' && this.picks.length) { this.picks.pop(); this.draw(); } else this.go('main'); }
  private go(p: string) { this.input.cancel(); this.page = p; this.draw(); $('#menu').scrollTop = 0; }
  private act(what: string, v: string) {
    if (what === 'mode') { this.mode = v as Mode; this.picks = []; this.go('pick'); }
    if (what === 'page') this.go(v);
    if (what === 'back') this.back();
    if (what === 'resume') this.hooks.resume();
    if (what === 'does') { drill.does = v as Practice['does']; this.hooks.drill(); this.draw(v); }
    if (what === 'energy') { drill.energy = v === 'endless'; this.hooks.drill(); this.draw(v); }
    if (what === 'middle') this.hooks.middle();
    if (what === 'quit') this.hooks.quit();
    if (what === 'pick') { this.picks.push(v === 'random' ? ids[Math.floor(Math.random() * ids.length)] : v); if (this.picks.length === (this.mode === 'team' ? 1 : 2)) this.fight(); else this.draw(); }
    if (what === 'key') { const [p, a] = v.split('.'), el = $(`[data-v="${v}"]`); document.querySelectorAll('.wait').forEach(o => o.classList.remove('wait')); this.input.rebind(+p, a as Action).then(() => { if (this.page === 'keys') this.draw(v); }); el.classList.add('wait'); el.textContent = 'Press a key'; }
    if (what === 'reset') { this.input.reset(); this.draw(); }
    if (what === 'sound') { this.hooks.sound.muted = !this.hooks.sound.muted; this.draw('sound'); }
    if (what === 'music') { this.hooks.sound.music = !this.hooks.sound.music; this.draw('music'); }
    if (what === 'pads') { pads.set(v); this.hooks.pads(); this.draw(v); }
  }
  private fight() {
    const [me, foe] = this.picks;
    this.hooks.fight(this.mode === 'team' ? Array.from({ length: 6 }, (_, i) => ({ char: i === 0 ? me : ids[(ids.indexOf(me) + [0, 2, 4, 1, 3, 5][i]) % ids.length], team: i < 3 ? 0 : 1, cpu: i !== 0 }))
      : [{ char: me, team: 0, cpu: false }, { char: foe, team: 1, cpu: this.mode !== 'local' }], this.mode === 'practice');
  }
  private combo(p: number, code: string, face = 'right') {
    const a: Record<string, Action> = { D: 'defend', F: face as Action, U: 'up', A: 'attack', J: 'jump' };
    return [...code].map((c, i) => `<b>${this.input.label(p, i === 1 && c === 'D' ? 'down' : a[c])}</b>`).join('');
  }
  private moves(id: string, p: number) { const c = CHARACTERS[id]; return '<ul class="moves">' + Object.entries(c.specials).map(([k, m]) => `<li><span>${this.combo(p, k)}</span>${ROSTER[id].moves[m]}</li>`).join('') + '</ul>'; }
  private info() { const el = document.querySelector('#info'); if (!el) return; const id = ROSTER[this.shown] ? this.shown : ids[0], p = this.mode === 'local' ? this.picks.length : 0; el.innerHTML = this.shown === 'random' ? '<h3>Random</h3><p>Let fate decide.</p>' : `<h3>${CHARACTERS[id].name}</h3><p>${ROSTER[id].line}</p>${this.moves(id, p)}${ROSTER[id].hint ? `<p class="hint">${ROSTER[id].hint}</p>` : ''}`; }
  /** The move list that stays on screen in practice. */
  sheet(id: string) { return this.moves(id, 0) + (ROSTER[id].hint ? `<p>${ROSTER[id].hint}</p>` : ''); }
  private drillRows() {
    const row = (title: string, what: string, now: string, all: [string, string][]) => `<div class="row"><p>${title}</p>${all.map(([v, t]) => `<button data-do="${what}" data-v="${v}" aria-pressed="${v === now}">${t}</button>`).join('')}</div>`;
    return `<div class="drill">${row('Dummy', 'does', drill.does, [['stand', 'Stands still'], ['block', 'Blocks'], ['jump', 'Jumps'], ['fight', 'Fights back']])}${row('Energy', 'energy', drill.energy ? 'endless' : 'normal', [['endless', 'Never runs out'], ['normal', 'As in a fight']])}</div>`;
  }
  draw(focus = '') {
    const m = $('#menu'); m.className = 'on-' + this.page; const L = (a: Action) => `<b>${this.input.label(0, a)}</b>`, back = '<button class="back" data-do="back">Back</button>';
    if (this.page === 'main') m.innerHTML = `<h1>DoD <span>FIGHTER</span></h1><nav>${this.paused ? '<button data-do="resume">Continue</button>' + (this.hooks.practising() ? '<button data-do="middle">Back to the middle</button><button data-do="mode" data-v="practice">Other fighters</button>' : '') + `<button data-do="page" data-v="keys">Controls</button><button data-do="quit">${this.hooks.practising() ? 'Stop practice' : 'Stop this fight'}</button>`
      : '<button data-do="mode" data-v="duel">1 vs 1 <small>against the computer</small></button><button data-do="mode" data-v="team">3 vs 3 <small>two computer allies</small></button><button class="nokeys" data-do="mode" data-v="local">2 players <small>one keyboard or gamepads</small></button><button data-do="mode" data-v="practice">Practice <small>a dummy that never goes down</small></button><button data-do="page" data-v="keys">Controls</button>'}</nav>${this.paused && this.hooks.practising() ? this.drillRows() : ''}
      <p class="hint keys">${L('left')}${L('right')}${L('up')}${L('down')} move, tap a side twice to run. ${L('attack')} attack ${L('jump')} jump ${L('defend')} defend. Esc pauses.</p>`;
    if (this.page === 'pick') {
      const n = this.picks.length, title = this.mode === 'local' ? `Player ${n + 1}, choose your fighter` : n ? (this.mode === 'practice' ? 'Choose the dummy' : 'Choose your opponent') : 'Choose your fighter';
      m.innerHTML = `${back}<h2>${title}</h2><div class="cards">${ids.map(id => `<button data-do="pick" data-v="${id}"><img src="${ROSTER[id].face}" alt=""><span>${CHARACTERS[id].name}</span></button>`).join('')}<button data-do="pick" data-v="random"><i>?</i><span>Random</span></button></div><div id="info"></div>`; this.info();
    }
    if (this.page === 'keys') m.innerHTML = `${back}<h2>Controls</h2><div class="keys"><p>Click a key, then press the one you want. A key that is already taken trades places.</p>
      <table><thead><tr><th></th><th>Player 1</th><th>Player 2</th></tr></thead><tbody>${ACTIONS.map(a => `<tr><th>${TITLES[a]}</th>${[0, 1].map(p => `<td><button data-do="key" data-v="${p}.${a}" aria-label="${TITLES[a]}, player ${p + 1}">${this.input.label(p, a)}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="touchonly"><p>Buttons on the screen</p><div class="row">${[['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']].map(([v, t]) => `<button data-do="pads" data-v="${v}" aria-pressed="${pads.size === v}">${t}</button>`).join('')}<button data-do="pads" data-v="swap" aria-pressed="${pads.swap}">Stick on the right</button></div></div>
      <div class="row"><button class="keys" data-do="reset">Standard keys</button><button data-do="sound" data-v="sound" aria-pressed="${!this.hooks.sound.muted}">Sound ${this.hooks.sound.muted ? 'off' : 'on'}</button><button data-do="music" data-v="music" aria-pressed="${this.hooks.sound.music}">Music ${this.hooks.sound.music ? 'on' : 'off'}</button></div>
      <p class="hint">Gamepad: stick or cross to move, X or square attacks, A or cross jumps, B or circle defends. The first pad is player 1.</p>`;
    if (this.open) (focus ? m.querySelector<HTMLElement>(`[data-v="${focus}"]`) : m.querySelector<HTMLElement>('nav button, .cards button, td button, .touchonly button'))?.focus({ preventScroll: true });
  }
  /** Arrow keys walk through the buttons by position. */
  key(e: KeyboardEvent) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (!d) return;
    e.preventDefault(); const at = document.activeElement?.getBoundingClientRect(), all = [...$('#menu').querySelectorAll<HTMLElement>('button')].filter(b => b.offsetParent); if (!at) return;
    let best: HTMLElement | null = null, score = 1e9; const cx = at.left + at.width / 2, cy = at.top + at.height / 2;
    for (const b of all) { if (b === document.activeElement) continue; const r = b.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy, along = x * d[0] + y * d[1], off = Math.abs(x * d[1]) + Math.abs(y * d[0]); if (along > 4 && along + off * 2.5 < score) { score = along + off * 2.5; best = b; } }
    best?.focus();
  }
}

/** Size and side of the touch buttons, remembered on this device. */
export const pads = {
  size: 'normal', swap: false,
  load() { try { const s = JSON.parse(localStorage.getItem('dod-pads-1') ?? '{}'); if (['small', 'normal', 'large'].includes(s.size)) this.size = s.size; this.swap = !!s.swap; } catch { /* defaults */ } this.apply(); },
  set(v: string) { if (v === 'swap') this.swap = !this.swap; else this.size = v; this.apply(); try { localStorage.setItem('dod-pads-1', JSON.stringify({ size: this.size, swap: this.swap })); } catch { /* not remembered */ } },
  apply() { const t = document.querySelector<HTMLElement>('#touch'); if (t) { t.style.setProperty('--s', { small: '.82', normal: '1', large: '1.24' }[this.size]!); t.classList.toggle('swap', this.swap); } },
};
