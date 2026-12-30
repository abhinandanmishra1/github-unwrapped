import { describe, expect, it } from 'vitest';
import { sampleRival, sampleStats } from './sample';

describe('sampleStats', () => {
  it('is deterministic and labelled as sample data', () => {
    const stats = sampleStats(2026);

    expect(sampleStats(2026)).toEqual(stats);
    expect(stats).toMatchObject({
      login: 'octo-sample',
      name: 'Octo Sample',
      year: 2026,
      isSample: true,
      avatarUrl: '',
    });
    expect(stats.totals.contributions).toBeGreaterThan(0);
  });

  it('has totals that add up', () => {
    const { totals, days } = sampleStats(2026);
    const { contributions, ...parts } = totals;

    expect(days.reduce((sum, day) => sum + day.count, 0)).toBe(contributions);
    expect(Object.values(parts).reduce((a, b) => a + b, 0)).toBe(contributions);
  });

  it('has a 34-day spring streak, busier weekdays, languages and repos', () => {
    const { derived, languages, repos, days } = sampleStats(2026);

    expect(days).toHaveLength(365);
    expect(derived.longestStreak).toEqual({ length: 34, start: '2026-03-16', end: '2026-04-18' });
    expect(derived.weekendShare).toBeLessThan(2 / 7);
    expect(languages.length).toBeGreaterThanOrEqual(3);
    expect(languages.reduce((sum, l) => sum + l.share, 0)).toBeLessThanOrEqual(1);
    expect(repos.length).toBeGreaterThanOrEqual(3);
    expect(repos).toEqual([...repos].sort((a, b) => b.contributions - a.contributions));
  });

  it('gives a rival other habits, for a battle worth watching', () => {
    const rival = sampleRival(2026, 'ada');

    expect(rival).toMatchObject({ login: 'ada', isSample: true });
    expect(rival.derived.longestStreak.length).toBe(26);
    expect(rival.languages[0].name).not.toBe(sampleStats(2026).languages[0].name);
  });

  it('uses the given login and covers a leap year', () => {
    const stats = sampleStats(2024, 'someone');

    expect(stats).toMatchObject({ login: 'someone', name: 'someone', isSample: true });
    expect(stats.days).toHaveLength(366);
  });
});
