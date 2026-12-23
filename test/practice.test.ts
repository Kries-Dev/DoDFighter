import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../src/sim/moves';
import { cloneMatch, createMatch, practice, step, toMiddle } from '../src/sim/sim';
import { Btn, Match, Practice } from '../src/sim/types';

const gym = (char: string, does: Practice['does'] = 'stand', foe = 'kries', energy = true) => { const m = createMatch([{ char, team: 0, cpu: false }, { char: foe, team: 1, cpu: true }], 9); practice(m, does, energy); return m; };
const mash = (m: Match, ticks: number) => { for (let i = 0; i < ticks; i++) step(m, { 1: i % 4 === 0 ? Btn.attack : 0 }); };

describe('practice', () => {
  it('no fighter can beat the dummy, and it gets its health back', () => {
    for (const char of Object.keys(CHARACTERS)) {
      const m = gym(char), d = m.fighters[1]; let hit = 0;
      for (let i = 0; i < 3000; i++) { const a = m.fighters[0]; if (i % 60 === 0) { d.x = 800; a.x = 750; a.face = 1; } step(m, { 1: i % 4 === 0 ? Btn.attack : 0 }); hit += m.events.filter(e => e.who === d.id && (e.kind === 'hit' || e.kind === 'knock')).length; expect(d.hp).toBeGreaterThan(0); }
      expect(hit, char).toBeGreaterThan(20); expect(m.winner).toBe(-1); expect(m.practice!.best).toBeGreaterThan(40);
      for (let i = 0; i < 150; i++) step(m, {}); expect(d.hp).toBe(CHARACTERS.kries.hp);
    }
  });
  it('survives a hit that would normally finish it', () => { const m = gym('j4jc3'), d = m.fighters[1]; d.hp = d.redHp = 1; d.state = 'dizzy'; mash(m, 12); expect(d.hp).toBeGreaterThan(0); expect(m.fighters.length).toBe(2); });
  it('stands still, blocks or jumps as told', () => {
    const s = gym('kries'), x = s.fighters[1].x; for (let i = 0; i < 200; i++) step(s, {}); expect(s.fighters[1].x).toBe(x); expect(s.fighters[1].state).toBe('idle');
    const b = gym('kries', 'block'); for (let i = 0; i < 20; i++) step(b, {}); const kinds: string[] = []; for (let i = 0; i < 10; i++) { step(b, { 1: i ? 0 : Btn.attack }); kinds.push(...b.events.map(e => e.kind)); } expect(kinds).toContain('block'); expect(b.practice!.hits).toBe(0);
    const j = gym('kries', 'jump'); let top = 0; for (let i = 0; i < 90; i++) { step(j, {}); top = Math.max(top, j.fighters[1].y); } expect(top).toBeGreaterThan(30);
    const f = gym('kries', 'fight'); let hurt = 0; for (let i = 0; i < 1500; i++) { step(f, {}); hurt += f.events.filter(e => e.who === 1 && e.kind === 'hit').length; } expect(hurt).toBeGreaterThan(0); expect(f.winner).toBe(-1);
  });
  it('energy never runs out unless asked, and a combo is counted until the dummy recovers', () => {
    const m = gym('kries'); mash(m, 3); expect(m.fighters[0].mp).toBe(CHARACTERS.kries.mp);
    const n = gym('kries', 'stand', 'kries', false); expect(n.fighters[0].mp).toBeLessThan(CHARACTERS.kries.mp);
    mash(m, 40); const first = m.practice!; expect(first.hits).toBeGreaterThan(1); expect(first.total).toBeGreaterThan(first.last);
    for (let i = 0; i < 150; i++) step(m, {}); const total = m.practice!.total; expect(total).toBeGreaterThan(0); toMiddle(m); for (let i = 0; i < 12; i++) step(m, { 1: i ? 0 : Btn.attack }); expect(m.practice!.hits).toBe(1);
  });
  it('can be copied and replayed like any match', () => { const m = gym('mathilde', 'fight'); mash(m, 100); const c = cloneMatch(m); mash(m, 200); mash(c, 200); expect(c).toEqual(m); });
});
