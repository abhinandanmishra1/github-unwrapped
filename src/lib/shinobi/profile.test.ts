import { describe, expect, it } from 'vitest';
import { sampleStats } from '../sample';
import { deriveStats } from '../stats/derive';
import type { UnwrappedStats } from '../stats/types';
import { shinobiProfile } from './profile';
import { villageByHash } from './villages';

type Options = {
  login?: string;
  contributions?: number;
  languages?: [string, number][];
  repos?: UnwrappedStats['repos'];
};

/** `contributions` sets the total only, so the score is contributions + 20 per language + stars. */
function stats({ login = 'ada', contributions = 0, languages = [], repos = [] }: Options = {}): UnwrappedStats {
  const input = {
    login,
    name: login,
    avatarUrl: '',
    year: 2026,
    isSample: false,
    totals: { contributions, commits: contributions, pullRequests: 0, issues: 0, reviews: 0, privateContributions: 0 },
    days: [],
    languages: languages.map(([name, share]) => ({ name, share, color: '#000000' })),
    repos,
    followers: 0,
    activeYears: [],
  };
  return { ...input, derived: deriveStats(input) };
}

describe('shinobiProfile languages', () => {
  const lands = (languages: [string, number][]) => shinobiProfile(stats({ languages })).lands.map(({ language }) => language);

  it('gives every language a land of its own, in its own village where that is free', () => {
    expect(lands([['TypeScript', 0.7], ['Python', 0.12], ['JavaScript', 0.05], ['CSS', 0.04], ['HTML', 0.03]])).toEqual(['TypeScript', 'Python', 'JavaScript', 'CSS', 'HTML']);
    expect(lands([['Rust', 1]])).toEqual([null, null, null, null, 'Rust']);
    expect(shinobiProfile(stats({ languages: [['Go', 0.6], ['Dart', 0.4]] })).lands).toEqual([
      { id: 'leaf', language: 'Dart', share: 0.4 },
      { id: 'sand', language: null, share: 0 },
      { id: 'mist', language: 'Go', share: 0.6 },
      { id: 'cloud', language: null, share: 0 },
      { id: 'stone', language: null, share: 0 },
    ]);
  });

  it('is at home where the main language is, whatever the others add up to', () => {
    const profile = shinobiProfile(stats({ languages: [['Rust', 0.25], ['Python', 0.4], ['C', 0.25]] }));
    expect(profile).toMatchObject({ home: 'sand', mainLanguage: 'Python' });
  });

  it('picks a home from the login when there are no languages', () => {
    const profile = shinobiProfile(stats({ login: 'Ada' }));
    expect(profile).toMatchObject({ home: villageByHash('ada'), mainLanguage: null });
    expect(profile.lands.every(({ language }) => language === null)).toBe(true);
  });
});

describe('shinobiProfile rank', () => {
  it('reports progress towards the next rank', () => {
    const profile = shinobiProfile(stats({ contributions: 800 }));
    expect(profile.score).toBe(800);
    expect(profile.rank).toBe('chunin');
    expect(profile.rankTitle).toBe('Chunin');
    expect(profile.next).toEqual({ title: 'Jonin', remaining: 400, progress: 0.5 });
  });

  it('names the kage after the main language, as current and next title', () => {
    const kage = shinobiProfile(stats({ contributions: 5000, languages: [['Python', 1]] }));
    expect(kage.rank).toBe('kage');
    expect(kage.rankTitle).toBe('Kazekage');
    const anbu = shinobiProfile(stats({ contributions: 3000, languages: [['TypeScript', 1]] }));
    expect(anbu.next?.title).toBe('Hokage');
  });

  it('has nothing after sage', () => {
    const profile = shinobiProfile(stats({ contributions: 8000 }));
    expect(profile.rank).toBe('sage');
    expect(profile.rankTitle).toBe('Sage of Six Repos');
    expect(profile.next).toBeNull();
  });

  it('is finite for a quiet year', () => {
    const profile = shinobiProfile(stats());
    expect(profile.score).toBe(0);
    expect(profile.rank).toBe('academy');
    expect(profile.rankTitle).toBe('Academy Student');
    expect(profile.next).toEqual({ title: 'Genin', remaining: 50, progress: 0 });
    for (const land of profile.lands) expect(land.share).toBe(0);
  });

  it('never shows a full bar to a quiet year whose stars outscore genin', () => {
    const repo = { nameWithOwner: 'ada/old', contributions: 0, stars: 900, language: null, color: null };
    const profile = shinobiProfile(stats({ repos: [repo] }));
    expect(profile.score).toBe(450);
    expect(profile.rank).toBe('academy');
    expect(profile.next?.remaining).toBe(1);
    expect(profile.next?.progress).toBeCloseTo(0.98);
  });

  it('works on the sample data', () => {
    const profile = shinobiProfile(sampleStats(2026));
    expect(profile.home).toBe('leaf');
    expect(Number.isFinite(profile.score)).toBe(true);
    expect(profile.next?.progress).toBeGreaterThanOrEqual(0);
    expect(profile.next?.progress).toBeLessThanOrEqual(1);
  });
});
