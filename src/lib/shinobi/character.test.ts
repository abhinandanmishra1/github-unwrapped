import { describe, expect, it } from 'vitest';
import { sampleStats } from '../sample';
import type { UnwrappedStats } from '../stats/types';
import { CHARACTERS, matchCharacter } from './character';

const base = sampleStats(2026);
const plain: UnwrappedStats = {
  ...base,
  totals: { contributions: 100, commits: 90, pullRequests: 5, issues: 3, reviews: 2, privateContributions: 0 },
  languages: [{ name: 'Go', color: '#000', share: 0.6 }, { name: 'C', color: '#000', share: 0.4 }],
  derived: { ...base.derived, activeDays: 60, weekendShare: 0.1, bestDay: { date: '2026-02-01', count: 5 }, longestStreak: { length: 4, start: null, end: null } },
};
const name = (totals: Partial<UnwrappedStats['totals']>, derived: Partial<UnwrappedStats['derived']> = {}, languages = plain.languages) =>
  matchCharacter({ ...plain, totals: { ...plain.totals, ...totals }, derived: { ...plain.derived, ...derived }, languages }).name;

describe('matchCharacter', () => {
  it('finds the habit that stands out', () => {
    expect(name({ contributions: 0 })).toBe('Shikamaru Nara');
    expect(name({ privateContributions: 60 })).toBe('Itachi Uchiha');
    expect(name({}, { longestStreak: { length: 34, start: null, end: null } })).toBe('Rock Lee');
    expect(name({}, { bestDay: { date: '2026-02-01', count: 40 } })).toBe('Might Guy');
    expect(name({ reviews: 30 })).toBe('Iruka Umino');
    expect(name({ pullRequests: 30 })).toBe('Naruto Uzumaki');
    expect(name({ issues: 25 })).toBe('Sakura Haruno');
    expect(name({}, { weekendShare: 0.5 })).toBe('Jiraiya');
    expect(name({}, {}, [{ name: 'Rust', color: '#000', share: 0.95 }])).toBe('Sasuke Uchiha');
    expect(name({}, { activeDays: 250 })).toBe('Hinata Hyuga');
    expect(name({ contributions: 500 })).toBe('Neji Hyuga');
    expect(name({})).toBe('Konohamaru Sarutobi');
    expect(name({}, {}, ['A', 'B', 'C', 'D', 'E'].map((language) => ({ name: language, color: '#000', share: 0.2 })))).toBe('Kakashi Hatake');
  });

  it('gives the real number as the reason, and a runner-up when there is one', () => {
    expect(matchCharacter(base)).toMatchObject({ name: 'Rock Lee', reason: expect.stringContaining('34 days') });
    expect(matchCharacter(base).also).not.toBeNull();
    expect(matchCharacter(plain).also).toBeNull();
  });

  it('has a habit listed for everybody it can name', () => {
    const everyone = [name({ privateContributions: 60 }), name({}, { longestStreak: { length: 34, start: null, end: null } }), name({ reviews: 30 }), name({ issues: 25 }), name({}, { weekendShare: 0.5 }), name({ contributions: 500 }), name({})];
    expect(CHARACTERS.map((character) => character.name)).toEqual(expect.arrayContaining(everyone));
    expect(new Set(CHARACTERS.map((character) => character.name)).size).toBe(12);
  });
});
