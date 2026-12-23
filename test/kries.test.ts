import { describe, expect, it } from 'vitest';
import { createMatch, step } from '../src/sim/sim';
import { Btn, Match } from '../src/sim/types';

const duel = (gap = 60, x = 700) => { const m = createMatch([{ char: 'kries', team: 0, cpu: false }, { char: 'darthnox', team: 1, cpu: false }], 7); const [a, b] = m.fighters; a.x = x; b.x = x + gap; a.z = b.z = 90; a.mp = 500; return m; };
/** Presses a list of keys, one every other tick, then waits. hold keeps the last one down. */
function play(m: Match, keys: number[], ticks: number, hold = 0) {
  const seen: string[] = []; const last = keys[keys.length - 1];
  for (let i = 0; i < keys.length * 2 + ticks; i++) { const k = i < keys.length * 2 ? (i % 2 ? 0 : keys[i / 2]) : 0; const h = hold && i >= keys.length * 2 - 2 && i < keys.length * 2 + hold ? last : 0; step(m, { 1: k | h }); for (const e of m.events) seen.push(e.kind + ':' + e.who); }
  return seen;
}
const D = Btn.defend, A = Btn.attack, J = Btn.jump;
describe('Kries', () => {
  it('jab, cross and sword finisher chain and knock down', () => {
    const m = duel(45); const seen: string[] = []; for (let i = 0; i < 70; i++) { step(m, { 1: i % 6 === 0 && i < 30 ? A : 0 }); for (const e of m.events) seen.push(e.kind + ':' + e.who); }
    expect(seen.filter(s => s === 'hit:2').length).toBeGreaterThanOrEqual(3); expect(seen).toContain('knock:2'); expect(m.fighters[1].hp).toBeLessThan(400);
  });
  it('draw cut sends a cut that hangs and hits several times without knocking down', () => {
    const m = duel(150); const seen = play(m, [D, Btn.right, A], 60);
    expect(seen.filter(s => s === 'hit:2').length).toBeGreaterThanOrEqual(3); expect(seen).not.toContain('knock:2');
  });
  it('void surge grows while attack is held', () => {
    const dmg = [0, 20, 45].map(h => { const m = duel(40); play(m, [D, Btn.up, A], 100, h); return 500 - m.fighters[1].hp; });
    expect(dmg[0]).toBeGreaterThan(20); expect(dmg[1]).toBeGreaterThan(dmg[0]); expect(dmg[2]).toBeGreaterThan(dmg[1]);
    const far = duel(150); play(far, [D, Btn.up, A], 100, 45); expect(far.fighters[1].hp).toBeLessThan(500);
    const near = duel(150); play(near, [D, Btn.up, A], 100); expect(near.fighters[1].hp).toBe(500);
  });
  it('severed space finds a foe far away and ends with a knockdown', () => {
    const m = duel(400); const seen = play(m, [D, Btn.down, A], 90);
    expect(seen.filter(s => s === 'hit:2').length).toBeGreaterThanOrEqual(4); expect(seen.filter(s => s === 'knock:2').length).toBe(1); expect(m.shots.length).toBe(0);
  });
  it('shadow rush cuts through, leaves the shadow, and the rift catches the one left behind', () => {
    const m = duel(110); const seen: string[] = play(m, [D, Btn.right, J], 25);
    expect(m.fighters[0].x).toBeGreaterThan(m.fighters[1].x + 60); expect(m.fighters[0].shadow).not.toBeNull();
    seen.push(...play(m, [], 40)); expect(seen).toContain('hit:2'); expect(seen).toContain('knock:2');
  });
  it('swap needs a shadow, trades places, and the shadow repeats the burst', () => {
    const m = duel(500); const a = m.fighters[0]; play(m, [D, J, A], 5); expect(a.move).not.toBe('swap'); expect(a.mp).toBeGreaterThan(490);
    a.shadow = { x: 300, z: 60, face: 1, t: 0 }; play(m, [], 40); const x = a.x; a.shadow = { x: 300, z: 60, face: 1, t: 0 };
    play(m, [D, J, A], 12); expect(a.x).toBe(300); expect(a.shadow!.x).toBeCloseTo(x, 0);
    const n = duel(500); n.fighters[0].shadow = { x: 1180, z: 90, face: 1, t: 0 }; play(n, [D, Btn.up, A], 60); expect(n.fighters[1].hp).toBeLessThan(500);
  });
  it('phantom flurry lands three cuts and a cross', () => {
    const m = duel(50); const seen = play(m, [D, Btn.down, J], 70); expect(seen.filter(s => s === 'hit:2').length).toBeGreaterThanOrEqual(3); expect(seen).toContain('knock:2');
  });
  it('the computer plays both fighters to an end', () => {
    let wins = [0, 0]; const used = new Set<string>();
    for (let s = 1; s <= 16; s++) { const m = createMatch([{ char: 'kries', team: 0, cpu: true }, { char: 'darthnox', team: 1, cpu: true }], s * 91); while (m.winner === -1 && m.tick < 9000) { step(m, {}); const f = m.fighters[0]; if (f.state === 'move') used.add(f.move); } if (m.winner >= 0) wins[m.winner]++; }
    console.log('kries/nox wins', wins, [...used].join(' ')); expect(wins[0] + wins[1]).toBeGreaterThan(13); for (const k of ['drawcut', 'surge', 'severed', 'rush', 'flurry']) expect(used).toContain(k);
  });
});
