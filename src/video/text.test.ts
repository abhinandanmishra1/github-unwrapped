import { describe, expect, it } from 'vitest';
import { sampleStats } from '../lib/sample';
import { buildYearDays, deriveStats } from '../lib/stats/derive';
import type { UnwrappedStats } from '../lib/stats/types';
import { countLabel, dateRange, displayUrl, finaleStats, repoLabel, shortDate } from './text';

function quietStats(): UnwrappedStats {
  const base = sampleStats(2026);
  const stats = {
    ...base,
    isSample: false,
    totals: { contributions: 0, commits: 0, pullRequests: 0, issues: 0, reviews: 0, privateContributions: 0 },
    days: buildYearDays(2026, []),
    languages: [],
    repos: [],
    followers: 0,
  };
  return { ...stats, derived: deriveStats(stats) };
}

describe('repoLabel', () => {
  it("drops the owner when it is the user's own repo, ignoring case", () => {
    expect(repoLabel('Octo-Sample/orbit-cli', 'octo-sample')).toBe('orbit-cli');
  });

  it("keeps the owner of someone else's repo", () => {
    expect(repoLabel('vercel/next.js', 'octo-sample')).toBe('vercel/next.js');
  });

  it('copes with a name that has no owner', () => {
    expect(repoLabel('lonely', 'octo-sample')).toBe('lonely');
  });
});

describe('shortDate', () => {
  it('formats an ISO date as a short month and day, without time-zone drift', () => {
    expect(shortDate('2026-03-16')).toBe('Mar 16');
    expect(shortDate('2026-01-01')).toBe('Jan 1');
    expect(shortDate('2026-12-31')).toBe('Dec 31');
  });
});

describe('dateRange', () => {
  it('joins two dates with an en dash', () => {
    expect(dateRange('2026-03-16', '2026-04-18')).toBe('Mar 16 – Apr 18');
  });

  it('shows a single date for a one-day range and nothing when a date is missing', () => {
    expect(dateRange('2026-04-03', '2026-04-03')).toBe('Apr 3');
    expect(dateRange(null, null)).toBe('');
  });
});

describe('countLabel', () => {
  it('uses the singular for exactly one and thousands separators otherwise', () => {
    expect(countLabel(1, 'commit')).toBe('1 commit');
    expect(countLabel(1234, 'commit')).toBe('1,234 commits');
    expect(countLabel(0, 'follower')).toBe('0 followers');
    expect(countLabel(2, 'day', 'days')).toBe('2 days');
  });
});

describe('displayUrl', () => {
  it('drops the scheme and a trailing slash', () => {
    expect(displayUrl('https://unwrapped.example.com/')).toBe('unwrapped.example.com');
    expect(displayUrl('http://localhost:3000')).toBe('localhost:3000');
  });

  it('falls back to the project name when no URL is given', () => {
    expect(displayUrl(undefined)).toBe('github-unwrapped');
    expect(displayUrl('   ')).toBe('github-unwrapped');
  });
});

describe('finaleStats', () => {
  it('shows contributions, PRs, active days and the longest streak, plus private contributions when there are any', () => {
    const stats = sampleStats(2026);
    const items = finaleStats(stats);
    expect(items.map((item) => item.label)).toEqual([
      'contributions',
      'pull requests',
      'active days',
      'day streak',
      'private contributions',
    ]);
    expect(items[0].value).toBe(stats.totals.contributions.toLocaleString('en-US'));
  });

  it('leaves private contributions out when there are none, and stays finite in a quiet year', () => {
    const items = finaleStats(quietStats());
    expect(items.map((item) => item.label)).not.toContain('private contributions');
    expect(items.map((item) => item.value)).toEqual(['0', '0', '0', '0']);
  });
});
