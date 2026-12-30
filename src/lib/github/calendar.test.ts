import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildYearDays } from '../stats/derive';
import fixture from './__fixtures__/user.json';
import { fetchCalendar, parseCalendar } from './calendar';
import { fetchUnwrapped } from './fetch';

const newYear = new Date('2027-01-05T00:00:00Z');

/** A profile's calendar as GitHub writes it: a cell for each day, and a tooltip that names the cell. */
function page(year: number, countOn: (date: string) => number, until = `${year}-12-31`): string {
  const days = buildYearDays(year, []).filter(({ date }) => date <= until);
  const cells = days.map(({ date }, i) => `<td tabindex="0" data-ix="${Math.floor(i / 7)}" style="width: 10px" data-date="${date}" id="contribution-day-component-${i}" data-level="1" role="gridcell" class="ContributionCalendar-day"></td>`);
  const tips = days.map(({ date }, i) => {
    const count = countOn(date);
    return `<tool-tip id="tooltip-${i}" for="contribution-day-component-${i}" popover="manual" class="sr-only position-absolute">${count === 0 ? 'No' : count.toLocaleString('en-US')} contribution${count === 1 ? '' : 's'} on a day.</tool-tip>`;
  });
  return `<h2>contributions in ${year}</h2><table><td class="ContributionCalendar-label">Mon</td>${cells.join('\n')}</table>${tips.join('\n')}`;
}

afterEach(() => vi.restoreAllMocks());

describe('parseCalendar', () => {
  it('reads every day, with none, one and thousands of contributions', () => {
    const counts: Record<string, number> = { '2026-01-01': 1, '2026-06-02': 1204, '2026-12-31': 7 };
    const days = parseCalendar(page(2026, (date) => counts[date] ?? 0), 2026, newYear)!;

    expect(days).toHaveLength(365);
    expect(days.filter(({ count }) => count > 0)).toEqual([{ date: '2026-01-01', count: 1 }, { date: '2026-06-02', count: 1204 }, { date: '2026-12-31', count: 7 }]);
  });

  it('accepts a year that is still going on', () => {
    const html = page(2026, () => 2, '2026-03-10');
    expect(parseCalendar(html, 2026, new Date('2026-03-11T02:00:00Z'))).toHaveLength(69);
    expect(parseCalendar(html, 2026, new Date('2026-03-14T02:00:00Z'))).toBeNull();
  });

  it('would rather have nothing than part of a year', () => {
    const html = page(2026, () => 2);
    expect(parseCalendar(html.replace('2 contributions', 'Busy'), 2026, newYear)).toBeNull();
    expect(parseCalendar(html.replace(/<tool-tip[\s\S]*/, ''), 2026, newYear)).toBeNull();
    expect(parseCalendar(html, 2025, newYear)).toBeNull();
    expect(parseCalendar('<html>Sign in</html>', 2026, newYear)).toBeNull();
  });
});

describe('fetchCalendar', () => {
  it('asks like a visitor, without the token', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(page(2025, () => 3)));

    expect(await fetchCalendar('mona', 2025, fetchImpl)).toHaveLength(365);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://github.com/users/mona/contributions?from=2025-01-01&to=2025-12-31');
    expect(new Headers(init?.headers).has('authorization')).toBe(false);
  });

  it('gives up quietly', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await fetchCalendar('mona', 2025, async () => new Response('slow down', { status: 429 }))).toBeNull();
    expect(await fetchCalendar('mona', 2025, () => Promise.reject(new Error('offline')))).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe('fetchUnwrapped with a public calendar', () => {
  const answer = (calendar: Response) => async (url: Parameters<typeof fetch>[0]) => (String(url).startsWith('https://api.github.com') ? new Response(JSON.stringify(fixture)) : calendar);

  it("shows the profile's total, and calls what the token could not see private", async () => {
    const stats = await fetchUnwrapped('mona-dev', 2025, { token: 'x', fetchImpl: answer(new Response(page(2025, () => 2))) });
    const { contributionsCollection: api } = fixture.data.user;

    expect(stats.totals.contributions).toBe(730);
    expect(stats.derived).toMatchObject({ activeDays: 365, longestStreak: { length: 365 } });
    expect(stats.totals.privateContributions).toBe(api.restrictedContributionsCount + 730 - api.contributionCalendar.totalContributions);
  });

  it("keeps the API's numbers when the page is no use", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stats = await fetchUnwrapped('mona-dev', 2026, { token: 'x', fetchImpl: answer(new Response('', { status: 500 })) });
    const { contributionsCollection: api } = fixture.data.user;

    expect(stats.totals).toMatchObject({ contributions: api.contributionCalendar.totalContributions, privateContributions: api.restrictedContributionsCount });
  });
});
