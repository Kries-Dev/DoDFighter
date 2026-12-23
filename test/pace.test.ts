import { it, expect } from 'vitest'; import { createMatch, step } from '../src/sim/sim';
it('a CPU duel lasts a sensible time', () => {
  const secs: number[] = [];
  for (let s = 1; s <= 15; s++) { const m = createMatch([0, 1].map(team => ({ char: 'darthnox', team, cpu: true })), s); while (m.winner === -1 && m.tick < 9000) step(m, {}); secs.push(Math.round(m.tick / 30)); }
  secs.sort((a, b) => a - b); console.info('duel seconds', secs.join(' ')); expect(secs[7]).toBeGreaterThan(12); expect(secs[7]).toBeLessThan(120);
});
