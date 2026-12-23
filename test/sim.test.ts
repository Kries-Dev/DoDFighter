import { describe, expect, it } from 'vitest';
import { cloneMatch, createMatch, step } from '../src/sim/sim';
import { Btn, Match } from '../src/sim/types';

const duel = (cpu = false) => createMatch([{ char: 'darthnox', team: 0, cpu }, { char: 'darthnox', team: 1, cpu }], 7);
const six = (seed: number) => createMatch(Array.from({ length: 6 }, (_, i) => ({ char: 'darthnox', team: i % 2, cpu: true })), seed);
const close = (m: Match, gap = 50) => { const [a, b] = m.fighters; b.x = a.x + gap; b.z = a.z; b.face = -1; return [a, b]; };
/** plays a script like "D . R . A" for fighter 1 */
function play(m: Match, script: string, other = 0) {
  const keys: Record<string, number> = { D: Btn.defend, R: Btn.right, L: Btn.left, U: Btn.up, V: Btn.down, A: Btn.attack, J: Btn.jump, '.': 0 };
  for (const k of script.split(' ')) step(m, { 1: keys[k], 2: other });
}
const wait = (m: Match, n: number, a = 0, b = 0) => { for (let i = 0; i < n; i++) step(m, { 1: a, 2: b }); };

describe('fighting', () => {
  it('three slashes combo and the last one knocks down', () => {
    const m = duel(); const [, b] = close(m); const seen: string[] = [];
    for (let i = 0; i < 70; i++) { step(m, { 1: i % 5 === 0 && i < 40 ? Btn.attack : 0 }); seen.push(...m.events.filter(e => e.who === 2).map(e => e.kind)); }
    expect(seen.filter(k => k === 'hit' || k === 'knock')).toEqual(['hit', 'hit', 'knock']);
    expect(b.hp).toBeLessThan(400);
  });
  it('no hit in another depth lane', () => {
    const m = duel(); const [a, b] = close(m); b.z = a.z + 30; play(m, 'A . . . . . . . . . . . . .'); expect(b.hp).toBe(500);
  });
  it('every special starts, costs MP and does its job', () => {
    for (const [script, name] of [['D . R . A', 'crescent'], ['D . R . J', 'lunge'], ['D . U . A', 'rising'], ['D . V . A', 'cyclone'], ['D . J . A', 'parry']] as const) {
      const m = duel(); const [a, b] = close(m, name === 'crescent' ? 250 : 60);
      play(m, script); expect(a.move, name).toBe(name); expect(a.mp).toBeLessThan(200);
      wait(m, 40); if (name !== 'parry') expect(b.hp, name).toBeLessThan(500);
    }
  });
  it('parry turns an attack into a counter', () => {
    const m = duel(); const [a, b] = close(m); play(m, 'D . J . A'); wait(m, 1, 0, Btn.attack); wait(m, 30);
    expect(a.hp).toBe(500); expect(b.hp).toBeLessThan(430);
  });
  it('defending from the front blocks, from behind does not', () => {
    let m = duel(); let [, b] = close(m); wait(m, 3, 0, Btn.defend); wait(m, 1, Btn.attack, Btn.defend); wait(m, 12, 0, Btn.defend); expect(b.hp).toBeGreaterThan(490);
    m = duel(); [, b] = close(m); b.face = 1; wait(m, 3, 0, Btn.defend); wait(m, 1, Btn.attack, Btn.defend); wait(m, 12, 0, Btn.defend); expect(b.hp).toBeLessThan(480);
  });
  it('a finisher near the edge bounces off the wall and can be followed up', () => {
    const m = duel(); const [a, b] = close(m); a.x = 1400; b.x = 1450; const seen: string[] = []; let atWall = 0, after = 0;
    for (let i = 0; i < 90; i++) {
      step(m, { 1: (i % 5 === 0 && i < 40) || i % 9 === 0 ? Btn.attack : 0 }); for (const e of m.events) if (e.who === 2) { seen.push(e.kind); if (atWall && (e.kind === 'hit' || e.kind === 'knock')) after++; }
      if (b.state === 'wall') { atWall++; expect(b.face).toBe(-1); expect(b.x).toBe(1558); }
    }
    expect(seen).toContain('wall'); expect(atWall).toBeGreaterThan(5); expect(after).toBeGreaterThan(0);
  });
  it('no endless juggle: at most two wall bounces, and the victim always lands', () => {
    const m = duel(); const [a, b] = close(m); let walls = 0, landed = false;
    for (let i = 0; i < 900 && !landed; i++) {
      a.x = Math.min(1540, Math.max(60, b.x - 40 * a.face)); a.z = b.z; a.mp = 500; if (a.state === 'idle') a.face = b.x > a.x ? 1 : -1;
      b.hp = 500; step(m, { 1: i % 3 === 0 ? Btn.attack : 0 }); walls += m.events.filter(e => e.kind === 'wall').length; landed = b.state === 'lie';
    }
    expect(landed).toBe(true); expect(walls).toBeLessThanOrEqual(2);
  });
  it('double tap runs, run + jump dashes', () => {
    const m = duel(); const [a] = m.fighters; play(m, 'R . R R R'); expect(a.state).toBe('run'); wait(m, 1, Btn.right | Btn.jump); expect(a.state).toBe('dash');
  });
});

describe('ready for online play', () => {
  it('six CPUs finish a match, always inside the stage', () => {
    let done = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const m = six(seed);
      for (let i = 0; i < 30 * 240 && m.winner === -1; i++) {
        step(m, {});
        for (const f of m.fighters) { expect(Number.isFinite(f.x + f.y + f.z)).toBe(true); expect(f.x).toBeGreaterThanOrEqual(20); expect(f.y).toBeGreaterThanOrEqual(0); }
      }
      if (m.winner !== -1) done++;
    }
    expect(done).toBe(12);
  });
  it('rolling back and replaying gives exactly the same match', () => {
    const live = six(3), input = (t: number) => ({ 1: (t * 2654435761) >>> 25 }); live.fighters[0].cpu = false;
    let saved = cloneMatch(live);
    for (let t = 0; t < 1500; t++) {
      if (t % 8 === 0) saved = cloneMatch(live);
      step(live, input(t));
      if (t % 8 === 7) { const again = cloneMatch(saved); for (let k = t - 7; k <= t; k++) step(again, input(k)); expect(again).toEqual(live); }
    }
  });
  it('a rollback of 8 ticks fits easily in a frame', () => {
    const m = six(5); for (let i = 0; i < 300; i++) step(m, {});
    const t0 = performance.now(); for (let k = 0; k < 200; k++) { const c = cloneMatch(m); for (let i = 0; i < 8; i++) step(c, {}); }
    const ms = (performance.now() - t0) / 200; console.log('rollback ms', ms.toFixed(2)); expect(ms).toBeLessThan(8);
  });
});
