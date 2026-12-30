// Words and numbers the scenes show, built from the stats.
import type { UnwrappedStats } from '../lib/stats/types';
import { formatCount } from './motion';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Shown in the finale when no site URL is passed in. */
export const DEFAULT_SITE_URL = 'github-unwrapped';

/** "owner/repo" becomes "repo" when the owner is the user themselves. */
export function repoLabel(nameWithOwner: string, login: string): string {
  const slash = nameWithOwner.indexOf('/');
  if (slash === -1) return nameWithOwner;
  const owner = nameWithOwner.slice(0, slash);
  return owner.toLowerCase() === login.toLowerCase() ? nameWithOwner.slice(slash + 1) : nameWithOwner;
}

/** "2026-03-16" → "Mar 16", read straight from the string so no time zone can shift it. */
export function shortDate(isoDate: string): string {
  const month = Number(isoDate.slice(5, 7)) - 1;
  const day = Number(isoDate.slice(8, 10));
  return `${MONTHS[month] ?? ''} ${day}`.trim();
}

/** "Mar 16 – Apr 18", a single date when both ends match, or "" when either is missing. */
export function dateRange(start: string | null, end: string | null): string {
  if (!start || !end) return '';
  return start === end ? shortDate(start) : `${shortDate(start)} – ${shortDate(end)}`;
}

/** "1 commit", "1,234 commits". */
export function countLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatCount(count)} ${count === 1 ? singular : plural}`;
}

/** A site URL without its scheme or trailing slash, or the project name when there is none. */
export function displayUrl(url: string | undefined): string {
  const bare = (url ?? '').trim().replace(/^[a-z]+:\/\//i, '').replace(/\/+$/, '');
  return bare || DEFAULT_SITE_URL;
}

/** The finale's stats card: private contributions only appear when there are some. */
export function finaleStats(stats: UnwrappedStats): { value: string; label: string }[] {
  const items = [
    { value: formatCount(stats.totals.contributions), label: 'contributions' },
    { value: formatCount(stats.totals.pullRequests), label: 'pull requests' },
    { value: formatCount(stats.derived.activeDays), label: 'active days' },
    { value: formatCount(stats.derived.longestStreak.length), label: 'day streak' },
  ];
  if (stats.totals.privateContributions > 0) {
    items.push({ value: formatCount(stats.totals.privateContributions), label: 'private contributions' });
  }
  return items;
}
