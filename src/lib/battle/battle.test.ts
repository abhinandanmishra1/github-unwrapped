import { describe, expect, it } from 'vitest';
import { sampleStats } from '../sample';
import { buildYearDays, deriveStats } from '../stats/derive';
import type { UnwrappedStats } from '../stats/types';
import { duel, scoreLine } from './duel';
import { FIGHTER_IDS, FIGHTERS, pairFighters } from './fighters';

/** Stats with these counts on these days and nothing else. */
function year(counts: Record<string, number>, base = sampleStats(2026)): UnwrappedStats {
  const days = buildYearDays(2026, Object.entries(counts).map(([date, count]) => ({ date: `2026-${date}`, count })));
  const contributions = days.reduce((sum, day) => sum + day.count, 0);
  const { derived: _, ...rest } = { ...base, days, totals: { ...base.totals, contributions } };
  return { ...rest, derived: deriveStats(rest) };
}

describe('duel', () => {
  it('gives each day to whoever did more', () => {
    const result = duel(year({ '01-01': 5, '01-02': 1, '02-01': 2 }), year({ '01-01': 1, '01-02': 3, '01-03': 1 }));
    expect(result.rounds[0]).toMatchObject({ days: { a: 1, b: 2 }, contributions: { a: 6, b: 5 }, winner: 'b' });
    expect(result.rounds[1]).toMatchObject({ days: { a: 1, b: 0 }, winner: 'a' });
    expect(result.rounds[2]).toMatchObject({ winner: null, margin: 'even' });
    expect(result.days).toEqual({ a: 2, b: 2, drawn: 361 });
  });

  it('settles equal days by contributions, and calls a true tie a tie', () => {
    expect(duel(year({ '03-01': 9 }), year({ '03-02': 2 }))).toMatchObject({ days: { a: 1, b: 1 }, winner: 'a' });
    expect(duel(year({ '03-01': 2 }), year({ '03-02': 2 }))).toMatchObject({ winner: null, margin: 'even' });
    expect(duel(year({}), year({}))).toMatchObject({ winner: null, days: { a: 0, b: 0, drawn: 365 } });
  });

  it('puts the result into words, whoever won and however', () => {
    expect(scoreLine(duel(year({ '03-01': 1 }), year({ '03-02': 2, '03-03': 2 })))).toBe('2 days to 1');
    expect(scoreLine(duel(year({ '03-01': 2 }), year({ '03-02': 9 })))).toBe('9 contributions to 2, level on days');
    expect(scoreLine(duel(year({}), year({})))).toBe('0 days to 0');
  });

  it('tells a narrow win from a crushing one', () => {
    const streak = (days: number, count = 1) => Object.fromEntries(Array.from({ length: days }, (_, i) => [`05-${String(i + 1).padStart(2, '0')}`, count]));
    const after = (days: number) => Object.fromEntries(Array.from({ length: days }, (_, i) => [`06-${String(i + 1).padStart(2, '0')}`, 1]));
    expect(duel(year(streak(10)), year(after(9))).margin).toBe('close');
    expect(duel(year(streak(10)), year(after(7))).margin).toBe('clear');
    expect(duel(year(streak(10)), year(after(5))).margin).toBe('crushing');
  });

  it('takes health for every day lost, so the winner always has more left', () => {
    for (const other of ['ada', 'linus', 'grace', 'octo']) {
      const { rounds, winner } = duel(sampleStats(2026, 'mona'), sampleStats(2026, other));
      const last = rounds[11].health;
      expect(last[winner!]).toBeGreaterThanOrEqual(last[winner === 'a' ? 'b' : 'a']);
      expect(Math.min(last.a, last.b)).toBeCloseTo(0.25);
      rounds.slice(1).forEach(({ health }, i) => {
        expect(health.a).toBeLessThanOrEqual(rounds[i].health.a);
        expect(health.b).toBeLessThanOrEqual(rounds[i].health.b);
      });
    }
  });

  it('compares leap years with ordinary ones day by day', () => {
    const { rounds } = duel(sampleStats(2024, 'mona'), sampleStats(2024, 'ada'));
    expect(rounds).toHaveLength(12);
  });
});

describe('pairFighters', () => {
  it('honours both choices when they differ', () => {
    expect(pairFighters({ a: 'volt', b: 'slate' }, { a: 'leaf', b: 'leaf' })).toEqual({ a: 'volt', b: 'slate' });
  });

  it('never gives both sides the same ninja', () => {
    const villages = ['leaf', 'sand', 'mist', 'cloud', 'stone'] as const;
    for (const a of [undefined, 'nobody', ...FIGHTER_IDS]) {
      for (const b of [undefined, 'nobody', ...FIGHTER_IDS]) {
        for (const va of villages) {
          for (const vb of villages) {
            const pair = pairFighters({ a, b }, { a: va, b: vb });
            expect(pair.a).not.toBe(pair.b);
          }
        }
      }
    }
    expect(pairFighters({ a: 'volt', b: 'volt' }, { a: 'leaf', b: 'leaf' })).toEqual({ a: 'volt', b: 'ember' });
  });

  it('starts from each home village', () => {
    const { a, b } = pairFighters({}, { a: 'mist', b: 'mist' });
    expect([FIGHTERS[a].village, FIGHTERS[b].village]).toEqual(['mist', 'mist']);
  });
});
