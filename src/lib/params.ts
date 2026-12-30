// Checks what arrives in links. Pure, so the pages, the Worker and the command line agree.

export const DEFAULT_YEAR = 2026;
/** GitHub opened in 2008. */
export const FIRST_YEAR = 2008;

/** The years that can be picked, newest first. */
export function years(now = new Date()): number[] {
  const last = now.getUTCFullYear();
  return Array.from({ length: last - FIRST_YEAR + 1 }, (_, i) => last - i);
}

/**
 * The years worth offering for these people: the ones all of them were active in, or any of them when
 * they never overlapped. The year on show is always among them.
 */
export function yearsFor(people: { activeYears: number[] }[], shown: number, now = new Date()): number[] {
  const all = years(now);
  const known = people.filter(({ activeYears }) => activeYears.length > 0);
  if (known.length === 0) return all;
  const shared = all.filter((year) => known.every(({ activeYears }) => activeYears.includes(year)));
  const offered = shared.length > 0 ? shared : all.filter((year) => known.some(({ activeYears }) => activeYears.includes(year)));
  return all.filter((year) => year === shown || offered.includes(year));
}

export function parseYear(raw: string | null | undefined, now = new Date()): number | { error: string } {
  const last = now.getUTCFullYear();
  if (raw === null || raw === undefined || raw === '') return Math.min(DEFAULT_YEAR, last);
  const year = /^\d{4}$/.test(raw) ? Number(raw) : NaN;
  if (year >= FIRST_YEAR && year <= last) return year;
  return { error: `Pick a year from ${FIRST_YEAR} to ${last}` };
}

export const sameLogin = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
