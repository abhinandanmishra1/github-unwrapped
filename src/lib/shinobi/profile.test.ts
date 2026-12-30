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
  };
  return { ...input, derived: deriveStats(input) };
}

describe('shinobiProfile villages', () => {
  it('always lists all five with summed shares and their languages', () => {
    const profile = shinobiProfile(
      stats({ languages: [['TypeScript', 0.4], ['Python', 0.2], ['JavaScript', 0.1]] }),
    );
    expect(profile.villages.map((v) => v.id)).toEqual(['leaf', 'sand', 'mist', 'cloud', 'stone']);
    expect(profile.villages[0].share).toBeCloseTo(0.5);
    expect(profile.villages[0].languages).toEqual(['TypeScript', 'JavaScript']);
    expect(profile.villages[1]).toEqual({ id: 'sand', share: 0.2, languages: ['Python'] });
    expect(profile.villages[2]).toEqual({ id: 'mist', share: 0, languages: [] });
  });

  it('makes home the largest summed share, not the village of the top language', () => {
    const profile = shinobiProfile(stats({ languages: [['Python', 0.4], ['Rust', 0.25], ['C', 0.25]] }));
    expect(profile.home).toBe('stone');
  });

  it('breaks a tie by the language listed first', () => {
    // 0.1 + 0.2 is not exactly 0.3 in floating point; it still counts as a tie.
    expect(shinobiProfile(stats({ languages: [['Go', 0.3], ['Ruby', 0.2], ['PHP', 0.1]] })).home).toBe('mist');
    expect(shinobiProfile(stats({ languages: [['Ruby', 0.2], ['Go', 0.3], ['PHP', 0.1]] })).home).toBe('leaf');
  });

  it('picks a home village from the login when there are no languages', () => {
    const profile = shinobiProfile(stats({ login: 'Ada' }));
    expect(profile.home).toBe(villageByHash('ada'));
    expect(shinobiProfile(stats({ login: 'ada' })).home).toBe(profile.home);
    expect(profile.villages).toHaveLength(5);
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

  it('names the kage after the home village, as current and next title', () => {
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
    for (const village of profile.villages) expect(village.share).toBe(0);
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
