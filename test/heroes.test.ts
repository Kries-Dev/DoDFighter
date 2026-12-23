import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../src/sim/moves';
import { cloneMatch, createMatch, step } from '../src/sim/sim';
import { Btn, Match } from '../src/sim/types';

const duel = (char: string, gap = 60, x = 700, foe = 'darthnox') => { const m = createMatch([{ char, team: 0, cpu: false }, { char: foe, team: 1, cpu: false }], 7); const [a, b] = m.fighters; a.x = x; b.x = x + gap; a.z = b.z = 90; a.mp = 500; return m; };
const K: Record<string, number> = { D: Btn.defend, F: Btn.right, U: Btn.up, V: Btn.down, A: Btn.attack, J: Btn.jump, '.': 0 };
/** "DFA" presses with a gap between them; after that "then" gives keys by tick. */
function play(m: Match, keys: string, ticks: number, then: Record<number, string> = {}) {
  const seen: string[] = [];
  for (let i = 0; i < keys.length * 2 + ticks; i++) {
    const t = i - keys.length * 2; step(m, { 1: t < 0 ? (i % 2 ? 0 : K[keys[i / 2]]) : then[t] ? K[then[t]] : 0 });
    for (const e of m.events) seen.push(e.kind + ':' + e.who);
  }
  return seen;
}
const lost = (m: Match) => CHARACTERS[m.fighters[1].char].hp - m.fighters[1].hp;

describe('Mathilde', () => {
  it('extend reaches far, and jump turns it into a vault with a launcher', () => {
    const m = duel('mathilde', 170); const n = m;
    const seen = play(n, 'DFA', 60); expect(seen).toContain('hit:2'); expect(lost(n)).toBeGreaterThan(20);
    const v = duel('mathilde', 170); const s = play(v, 'DFA', 60, { 11: 'J', 19: 'A' }); expect(s).toContain('knock:2'); expect(lost(v)).toBeGreaterThan(lost(n));
  });
  it('whirl hits many times and launches', () => { const m = duel('mathilde', 60); const s = play(m, 'DVA', 60); expect(s.filter(e => e === 'hit:2').length).toBeGreaterThanOrEqual(4); expect(s).toContain('knock:2'); });
  it('the thrown staff finds a foe in another lane', () => { const m = duel('mathilde', 300); m.fighters[1].z = 40; expect(play(m, 'DUA', 80)).toContain('knock:2'); });
  it('twister throws up high', () => { const m = duel('mathilde', 130); let top = 0; play(m, 'DUJ', 16); for (let i = 0; i < 50; i++) { step(m, {}); top = Math.max(top, m.fighters[1].y); } expect(top).toBeGreaterThan(80); });
  it('the double fights along, is not needed to win, and leaves', () => {
    const m = duel('mathilde', 300); play(m, 'DVJ', 40); expect(m.fighters.length).toBe(3); expect(m.fighters[2].team).toBe(0);
    play(m, '', 460); expect(m.fighters.length).toBe(2); expect(lost(m)).toBeGreaterThan(0);
    const n = duel('mathilde', 300); play(n, 'DVJ', 40); n.fighters[0].hp = 0; n.fighters[0].state = 'dead'; play(n, '', 5); expect(n.winner).toBe(1);
  });
  it('dive comes down on a foe', () => { const m = duel('mathilde', 150); expect(play(m, 'DJA', 50)).toContain('knock:2'); expect(m.fighters[0].state).toBe('idle'); });
});
describe('Cod1eh', () => {
  it('throws stars from afar and cuts up close', () => {
    const far = duel('cod1eh', 200); play(far, 'A', 25); expect(lost(far)).toBeGreaterThan(0);
    const near = duel('cod1eh', 50); play(near, 'A', 1); expect(near.fighters[0].move).toBe('slash1');
  });
  it('fan throws three kunai, one per lane', () => { const m = duel('cod1eh', 150); play(m, 'DFA', 9); expect(m.shots.filter(s => s.kind === 'kunai').length).toBe(3); });
  it('smoke slows and he is gone', () => { const m = duel('cod1eh', 50); const x = m.fighters[0].x; play(m, 'DUJ', 12); expect(m.fighters[1].slow).toBeGreaterThan(0); expect(m.fighters[0].x).toBeLessThan(x - 30); });
  it('rope pulls the foe close and leaves him dizzy', () => { const m = duel('cod1eh', 190); play(m, 'DVA', 40); expect(m.fighters[1].x - m.fighters[0].x).toBeLessThan(60); expect(['dizzy', 'idle']).toContain(m.fighters[1].state); expect(lost(m)).toBeGreaterThan(10); });
  it('behind appears at the back', () => { const m = duel('cod1eh', 300); m.fighters[1].face = -1; play(m, 'DVJ', 14); expect(m.fighters[0].x).toBeGreaterThan(m.fighters[1].x); expect(play(m, '', 20)).toContain('knock:2'); });
  it('izuna carries up and drives into the ground', () => { const m = duel('cod1eh', 45); let top = 0; play(m, 'DJA', 6); for (let i = 0; i < 90; i++) { step(m, {}); top = Math.max(top, m.fighters[1].y); } expect(top).toBeGreaterThan(90); expect(lost(m)).toBeGreaterThan(50); expect(m.fighters[0].hold).toBe(0); expect(m.fighters.some(f => f.state === 'held')).toBe(false); });
});
describe('J4Jc3', () => {
  it('headbutt, thunder and fire connect', () => {
    for (const [k, gap] of [['DFA', 130], ['DVA', 120], ['DFJ', 100]] as [string, number][]) { const m = duel('j4jc3', gap); expect(play(m, k, 60), k).toContain('knock:2'); expect(lost(m), k).toBeGreaterThan(45); }
  });
  it('swings a foe around and throws him away', () => { const m = duel('j4jc3', 50, 500); play(m, 'DUA', 8); expect(m.fighters[1].state).toBe('held'); play(m, '', 60); expect(m.fighters[1].x).toBeGreaterThan(700); expect(lost(m)).toBeGreaterThan(40); });
  it('swings the hammer up to three times', () => { const m = duel('j4jc3', 90); play(m, 'DVJ', 50, { 25: 'A' }); expect(m.fighters[0].move).toBe('hammer2'); expect(lost(m)).toBeGreaterThan(50); });
  it('the shock of the hammer stays close', () => { const m = duel('j4jc3', 175); play(m, 'DVJ', 45); expect(lost(m)).toBe(0); const n = duel('j4jc3', 90); play(n, 'DVJ', 45); expect(lost(n)).toBeGreaterThan(50); });
  it('the guard runs through from outside', () => { const m = duel('j4jc3', 200); expect(play(m, 'DJA', 95)).toContain('knock:2'); expect(m.shots.length).toBe(0); });
  it('is a small target: a high star flies over nobody, a low hit still lands', () => { const m = duel('kries', 45, 700, 'j4jc3'); expect(play(m, 'A', 10)).toContain('hit:2'); });
});
describe('Godschalk', () => {
  it('does not shoot past somebody right in front of him, and clubs him instead of going on shooting', () => {
    for (const gap of [35, 50, 80, 120, 300]) { const m = duel('godschalk', gap); m.fighters[0].move = 'shoot'; m.fighters[0].state = 'move'; m.fighters[0].t = 0; play(m, '', 14); expect(lost(m), String(gap)).toBeGreaterThan(8); }
    const m = duel('godschalk', 300); play(m, 'A', 3); m.fighters[1].x = m.fighters[0].x + 45; let clubbed = false; for (let i = 0; i < 20; i++) { step(m, { 1: i % 4 === 0 ? Btn.attack : 0 }); clubbed ||= m.fighters[0].move === 'slash1'; } expect(clubbed).toBe(true);
  });
  it('the second bullet knocks down, and no more than two land before the victim is up', () => {
    for (const gap of [90, 200, 330]) {
      const m = duel('godschalk', gap); const foe = m.fighters[1]; let hits = 0, down = 0;
      for (let i = 0; i < 60; i++) { step(m, { 1: i % 3 === 0 ? Btn.attack : 0 }); for (const e of m.events) if (e.who === foe.id && (e.kind === 'hit' || e.kind === 'knock')) { hits++; if (e.kind === 'knock' && !down) down = hits; } if (foe.state === 'lie') break; }
      expect(down, String(gap)).toBe(2); expect(hits, String(gap)).toBe(2);
    }
  });
  it('only two bullets can hit somebody who is already in the air', () => {
    const m = duel('godschalk', 150); const foe = m.fighters[1]; foe.state = 'fall'; foe.y = 30; foe.vy = 16; m.fighters[0].ammo = 5; let hits = 0;
    for (let i = 0; i < 80 && (foe.state as string) !== 'lie'; i++) { foe.y = Math.max(foe.y, 12); if (i > 60) foe.y = 0.1; if (m.tick % 7 === 0) { m.fighters[0].ammo = 5; } step(m, { 1: i % 3 === 0 ? Btn.attack : 0 }); hits += m.events.filter(e => e.who === foe.id && e.kind === 'knock').length; }
    expect(hits).toBeLessThanOrEqual(2); expect(hits).toBeGreaterThan(0);
  });
  it('the beam takes its time and ends at medium range', () => {
    const near = duel('godschalk', 250); play(near, 'DFA', 20); expect(lost(near)).toBe(0); play(near, '', 40); expect(lost(near)).toBeGreaterThan(25);
    const far = duel('godschalk', 340); play(far, 'DFA', 80); expect(lost(far)).toBe(0);
  });
  it('skulls leave late', () => { const m = duel('godschalk', 400); play(m, 'DUA', 22); expect(m.shots.length).toBe(0); play(m, '', 14); expect(m.shots.filter(s => s.kind === 'skull').length).toBe(2); });
  it('has five free shots, then pays, and reloads', () => {
    const m = duel('godschalk', 500); const g = m.fighters[0]; for (let i = 0; i < 45; i++) step(m, { 1: i % 4 === 0 ? Btn.attack : 0 }); expect(g.ammo).toBeLessThan(2);
    for (let i = 0; i < 225; i++) step(m, {}); expect(g.ammo).toBeLessThan(5); step(m, { 1: Btn.jump }); for (let i = 0; i < 230; i++) step(m, {}); expect(g.ammo).toBeLessThan(5); for (let i = 0; i < 60; i++) step(m, {}); expect(g.ammo).toBe(5);
  });
  it('laser, chasers, spin and coin all hurt', () => {
    for (const [k, gap] of [['DFA', 250], ['DUA', 300], ['DJA', 90], ['DVJ', 150]] as [string, number][]) { const m = duel('godschalk', gap); play(m, k, 100); expect(lost(m), k).toBeGreaterThan(25); }
  });
  it('milk heals, angels heal the ally who needs it most', () => {
    const m = duel('godschalk', 500); m.fighters[0].hp = m.fighters[0].redHp = 200; play(m, 'DVA', 40); expect(m.fighters[0].hp).toBeGreaterThanOrEqual(290);
    const t = createMatch([{ char: 'godschalk', team: 0, cpu: false }, { char: 'kries', team: 0, cpu: false }, { char: 'darthnox', team: 1, cpu: false }], 3); t.fighters[0].mp = 500; t.fighters[1].hp = t.fighters[1].redHp = 100; play(t, 'DUJ', 130); expect(t.fighters[1].hp).toBeGreaterThan(180);
  });
});
it('all six, computer against computer: always finishes, never drifts, copies stay equal', () => {
  const ids = Object.keys(CHARACTERS);
  for (let s = 0; s < 6; s++) {
    const m = createMatch(ids.map((char, i) => ({ char, team: (i + s) % 2, cpu: true })), 100 + s); let copy: Match | null = null;
    for (let i = 0; i < 9000 && m.winner === -1; i++) { step(m, {}); if (i === 300) copy = cloneMatch(m); else if (copy && i < 700) step(copy, {}); if (i === 699 && copy) expect(JSON.stringify(copy)).toBe(JSON.stringify(m)); for (const f of m.fighters) if (!Number.isFinite(f.x + f.y + f.z)) throw new Error(f.char + f.move); }
    expect(m.winner).not.toBe(-1);
  }
}, 60000);
