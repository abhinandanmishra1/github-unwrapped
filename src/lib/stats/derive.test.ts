import { describe, expect, it } from 'vitest';
import { buildYearDays, deriveStats } from './derive';
import type { DayCount, UnwrappedStats } from './types';

type Input = Omit<UnwrappedStats, 'derived'>;

function makeInput(
  days: DayCount[] = [],
): Input {
  const contributions = days.reduce((sum, day) => sum + day.count, 0);
  return {
    login: 'octocat',
    name: 'The Octocat',
    avatarUrl: '',
    year: 2026,
    isSample: true,
    totals: {
      contributions,
      commits: contributions,
      pullRequests: 0,
      issues: 0,
      reviews: 0,
      privateContributions: 0,
    },
    days: buildYearDays(2026, days),
    languages: [],
    repos: [],
    followers: 0,
    activeYears: [],
  };
}

const uniformYear = () => buildYearDays(2026, []).map((day) => ({ ...day, count: 1 }));

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (value === null || typeof value !== 'object') return [];
  return Object.values(value).flatMap(numbersIn);
}

describe('buildYearDays', () => {
  it('returns every date of a leap year and a common year', () => {
    expect(buildYearDays(2024, [])).toHaveLength(366);
    expect(buildYearDays(2026, [])).toHaveLength(365);
  });

  it('runs from Jan 1 to Dec 31, keeping given counts and dropping other years', () => {
    const days = buildYearDays(2026, [
      { date: '2025-12-31', count: 9 },
      { date: '2026-02-01', count: 3 },
    ]);
    expect(days[0]).toEqual({ date: '2026-01-01', count: 0 });
    expect(days[31]).toEqual({ date: '2026-02-01', count: 3 });
    expect(days.at(-1)).toEqual({ date: '2026-12-31', count: 0 });
    expect(days.reduce((sum, day) => sum + day.count, 0)).toBe(3);
  });
});

describe('deriveStats', () => {
  it('finds a streak across a month boundary', () => {
    const derived = deriveStats(
      makeInput(
        ['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02'].map((date) => ({ date, count: 1 })),
      ),
    );
    expect(derived.longestStreak).toEqual({ length: 4, start: '2026-01-30', end: '2026-02-02' });
    expect(derived.activeDays).toBe(4);
  });

  it('picks the highest day, earliest date winning a tie', () => {
    const derived = deriveStats(
      makeInput([
        { date: '2026-05-01', count: 2 },
        { date: '2026-06-10', count: 7 },
        { date: '2026-09-10', count: 7 },
      ]),
    );
    expect(derived.bestDay).toEqual({ date: '2026-06-10', count: 7 });
  });

  it('sums months and weekdays to the total', () => {
    const input = makeInput([
      { date: '2026-01-05', count: 2 },
      { date: '2026-04-06', count: 5 },
      { date: '2026-04-11', count: 4 },
    ]);
    const derived = deriveStats(input);
    expect(derived.monthly).toHaveLength(12);
    expect(derived.monthly.reduce((a, b) => a + b, 0)).toBe(input.totals.contributions);
    expect(derived.bestMonth).toEqual({ month: 3, count: 9 });
    expect(derived.weekday).toEqual([0, 7, 0, 0, 0, 0, 4]);
  });

  it('has a weekend share of about 2/7 for a uniform year', () => {
    expect(deriveStats(makeInput(uniformYear())).weekendShare).toBeCloseTo(2 / 7, 2);
  });

  it('handles a year with no contributions', () => {
    const derived = deriveStats(makeInput());
    expect(derived.bestDay).toBeNull();
    expect(derived.bestMonth).toBeNull();
    expect(derived.longestStreak).toEqual({ length: 0, start: null, end: null });
    expect(derived.weekendShare).toBe(0);
    expect(numbersIn(derived).every(Number.isFinite)).toBe(true);
  });
});
