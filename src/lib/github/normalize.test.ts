import { describe, expect, it } from 'vitest';
import fixture from './__fixtures__/user.json';
import { normalizeGraphQL, normalizeUsername } from './normalize';

describe('normalizeUsername', () => {
  it.each([
    ['  @Octocat ', 'Octocat'],
    ['https://github.com/octocat/', 'octocat'],
    ['github.com/octocat', 'octocat'],
    ['https://www.github.com/octocat', 'octocat'],
    ['mona-dev', 'mona-dev'],
    ['https://github.com/octocat?tab=repositories', 'octocat'],
    ['github.com/octocat/?tab=stars#top', 'octocat'],
    ['https://github.com/octocat#readme', 'octocat'],
    ['github.com/@octocat', 'octocat'],
    ['a'.repeat(39), 'a'.repeat(39)],
  ])('accepts %j', (raw, expected) => {
    expect(normalizeUsername(raw)).toBe(expected);
  });

  it.each(['bad name', '', '-x', 'x-', 'a--b', 'a'.repeat(40), 'github.com/octocat/repo', 'github.com/?tab=x', 'octo?cat', '#octocat'])(
    'rejects %j',
    (raw) => {
      expect(normalizeUsername(raw)).toBeNull();
    },
  );
});

const load = () => structuredClone(fixture.data);

describe('normalizeGraphQL', () => {
  it('maps the profile, totals and a full year of days', () => {
    const stats = normalizeGraphQL(load(), 2026);

    expect(stats).toMatchObject({
      login: 'mona-dev',
      name: 'Mona Developer',
      year: 2026,
      isSample: false,
      followers: 128,
      totals: {
        contributions: 91,
        commits: 62,
        pullRequests: 11,
        issues: 4,
        reviews: 7,
        privateContributions: 7,
      },
    });
    expect(stats.avatarUrl).toContain('avatars.githubusercontent.com');
    expect(stats.days).toHaveLength(365);
    expect(stats.days.reduce((sum, day) => sum + day.count, 0)).toBe(91);
    expect(stats.derived.bestDay).toEqual({ date: '2026-03-10', count: 12 });
  });

  it('keeps the top 5 languages with shares over all languages', () => {
    const { languages } = normalizeGraphQL(load(), 2026);

    expect(languages.map((l) => l.name)).toEqual(['TypeScript', 'Go', 'Rust', 'CSS', 'JavaScript']);
    expect(languages[0].share).toBeCloseTo(500000 / 973000, 6);
    expect(languages.reduce((sum, l) => sum + l.share, 0)).toBeLessThanOrEqual(1);
  });

  it('uses a grey when a language has no colour', () => {
    const data = load();
    data.user.repositories.nodes = [
      { languages: { edges: [{ size: 10, node: { name: 'Makefile', color: null } }] } },
    ];

    expect(normalizeGraphQL(data, 2026).languages).toEqual([
      { name: 'Makefile', color: '#8b949e', share: 1 },
    ]);
  });

  it('keeps the top 5 repos sorted by contributions', () => {
    const { repos } = normalizeGraphQL(load(), 2026);

    expect(repos.map((r) => r.contributions)).toEqual([27, 16, 9, 4, 3]);
    expect(repos[0]).toEqual({
      nameWithOwner: 'mona-dev/orbit-ui',
      contributions: 27,
      stars: 341,
      language: 'TypeScript',
      color: '#3178c6',
    });
    expect(repos[4]).toMatchObject({ language: null, color: null });
  });

  it('leaves out private repositories', () => {
    const data = load();
    data.user.contributionsCollection.commitContributionsByRepository[1].repository.isPrivate = true;

    const names = normalizeGraphQL(data, 2026).repos.map((r) => r.nameWithOwner);

    expect(names).not.toContain('mona-dev/orbit-ui');
  });

  it('falls back to the login when there is no name, and copes with an empty account', () => {
    const data = load();
    Object.assign(data.user, { name: null });
    data.user.repositories.nodes = [];
    data.user.contributionsCollection.commitContributionsByRepository = [];

    const stats = normalizeGraphQL(data, 2026);

    expect(stats.name).toBe('mona-dev');
    expect(stats.languages).toEqual([]);
    expect(stats.repos).toEqual([]);
  });
});
