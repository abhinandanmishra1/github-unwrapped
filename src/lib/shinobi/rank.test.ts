import { describe, expect, it } from 'vitest';
import type { UnwrappedStats } from '../stats/types';
import { missionGrade, powerScore, rankFor, RANKS } from './rank';

const repo = (nameWithOwner: string, stars: number) => ({
  nameWithOwner,
  contributions: 1,
  stars,
  language: null,
  color: null,
});

function stats(repos: UnwrappedStats['repos'] = []): UnwrappedStats {
  return {
    login: 'Ada',
    name: 'Ada',
    avatarUrl: '',
    year: 2026,
    isSample: false,
    totals: { contributions: 100, commits: 80, pullRequests: 7, issues: 2, reviews: 4, privateContributions: 7 },
    days: [],
    languages: [
      { name: 'Go', color: '#000000', share: 0.6 },
      { name: 'C', color: '#000000', share: 0.4 },
    ],
    repos,
    followers: 0,
    activeYears: [],
    derived: {
      activeDays: 30,
      longestStreak: { length: 9, start: '2026-01-01', end: '2026-01-09' },
      bestDay: null,
      bestMonth: null,
      weekday: [0, 0, 0, 0, 0, 0, 0],
      weekendShare: 0,
      monthly: new Array<number>(12).fill(0),
    },
  };
}

// 100 + 2*30 + 5*9 + 3*(7+4) + 20*2
const BASE = 278;

describe('powerScore', () => {
  it('adds up the formula', () => {
    // + 0.5*13 = 284.5, rounded
    expect(powerScore(stats([repo('Ada/tool', 13)]))).toBe(285);
  });

  it('ignores stars on repos the login does not own', () => {
    const others = [repo('big-org/framework', 90000), repo('Adamant/x', 500), repo('someone/Ada', 500)];
    expect(powerScore(stats(others))).toBe(BASE);
  });

  it('matches the owner ignoring case', () => {
    expect(powerScore(stats([repo('aDA/tool', 10)]))).toBe(BASE + 5);
  });

  it('caps the summed stars at 1000', () => {
    expect(powerScore(stats([repo('Ada/a', 700), repo('Ada/b', 900)]))).toBe(BASE + 500);
  });
});

describe('RANKS', () => {
  it('ascends through the spec thresholds', () => {
    expect(RANKS.map((r) => [r.id, r.title, r.min])).toEqual([
      ['academy', 'Academy Student', 0],
      ['genin', 'Genin', 50],
      ['chunin', 'Chunin', 400],
      ['jonin', 'Jonin', 1200],
      ['anbu', 'Anbu', 2500],
      ['kage', 'Kage', 4500],
      ['sage', 'Sage of Six Repos', 8000],
    ]);
  });
});

describe('rankFor', () => {
  it('promotes at each minimum and not one point below', () => {
    for (let i = 1; i < RANKS.length; i++) {
      expect(rankFor(RANKS[i].min, 1)).toBe(RANKS[i].id);
      expect(rankFor(RANKS[i].min - 1, 1)).toBe(RANKS[i - 1].id);
    }
    expect(rankFor(0, 1)).toBe('academy');
  });

  it('keeps a year with no contributions at academy whatever the score', () => {
    expect(rankFor(9999, 0)).toBe('academy');
  });
});

describe('missionGrade', () => {
  it('grades by contributions', () => {
    const cases = [
      [200, 'S'],
      [199, 'A'],
      [100, 'A'],
      [99, 'B'],
      [50, 'B'],
      [49, 'C'],
      [20, 'C'],
      [19, 'D'],
      [0, 'D'],
    ] as const;
    for (const [contributions, grade] of cases) expect(missionGrade(contributions)).toBe(grade);
  });
});
