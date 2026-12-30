// The contribution calendar that anybody can see on a GitHub profile.
//
// The API counts only the private contributions its token can read, so it can fall far short of the
// number on the profile. The profile's own calendar has them all, for people who chose to show them,
// and never says what they were. It is a page and not an API, so everything here gives up quietly:
// the caller still has the API's numbers.
import type { DayCount } from '../stats/types';

const TIMEOUT_MS = 6000;
const DAY_MS = 86_400_000;

const attribute = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/** "No contributions on March 1st." is 0, "1,204 contributions on ..." is 1204, anything else null. */
function countIn(text: string): number | null {
  const match = /\b(No|\d[\d,]*) contributions?\b/i.exec(text);
  if (!match) return null;
  return /^no$/i.test(match[1]) ? 0 : Number(match[1].replaceAll(',', ''));
}

/** The year's days in the calendar's HTML, or null when it is not all there. */
export function parseCalendar(html: string, year: number, now = new Date()): DayCount[] | null {
  // The count is in a tooltip that names its day's cell.
  const tips = new Map<string, number | null>();
  for (const [, tag, text] of html.matchAll(/<tool-tip(\s[^>]*)>([\s\S]*?)<\/tool-tip>/g)) {
    const cell = attribute(tag, 'for');
    if (cell) tips.set(cell, countIn(text));
  }

  const days = new Map<string, number>();
  for (const [, tag] of html.matchAll(/<(?:td|rect)(\s[^>]*)>/g)) {
    const date = attribute(tag, 'data-date');
    if (!date?.startsWith(`${year}-`)) continue;
    const count = tips.get(attribute(tag, 'id') ?? '');
    // One unreadable day means that the page has changed: better none of it than some of it.
    if (count === undefined || count === null) return null;
    days.set(date, count);
  }

  // Every day up to yesterday, as GitHub's today may not have begun or may be over already.
  const last = Math.min(Date.UTC(year, 11, 31), now.getTime() - DAY_MS);
  for (let day = Date.UTC(year, 0, 1); day <= last; day += DAY_MS) {
    if (!days.has(new Date(day).toISOString().slice(0, 10))) return null;
  }
  return days.size > 0 ? [...days].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date)) : null;
}

/** Null when the page cannot be had or read. Asked for as a visitor would: the token stays out of it. */
export async function fetchCalendar(login: string, year: number, fetchImpl: typeof fetch = fetch): Promise<DayCount[] | null> {
  try {
    const response = await fetchImpl(`https://github.com/users/${encodeURIComponent(login)}/contributions?from=${year}-01-01&to=${year}-12-31`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: 'text/html', 'Accept-Language': 'en', 'User-Agent': 'github-unwrapped' },
    });
    const days = response.ok ? parseCalendar(await response.text(), year) : null;
    if (!days) console.warn(`The public calendar of ${login} could not be read (${response.status}); private contributions may be missing`);
    return days;
  } catch (error) {
    console.warn(`The public calendar of ${login} could not be fetched; private contributions may be missing`, error);
    return null;
  }
}
