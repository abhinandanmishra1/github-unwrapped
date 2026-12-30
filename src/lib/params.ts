// Checks what arrives in URLs and request bodies. Pure, so pages, routes and the CLI agree.
import { isFighterId, type FighterId } from './battle/fighters';
import { isFormatId, type FormatId } from './formats';
import { normalizeUsername } from './github/normalize';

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

export type RenderRequest = {
  login: string;
  year: number;
  format: FormatId;
  muted: boolean;
  sample: boolean;
};

/** Two people's years, fought out. */
export type BattleRequest = {
  logins: { a: string; b: string };
  /** Who was picked; whoever is missing is chosen to suit the person. */
  fighters: { a?: FighterId; b?: FighterId };
  year: number;
  format: FormatId;
  muted: boolean;
  sample: boolean;
};

export const sameLogin = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

export type RequestErrorCode = 'invalid_request' | 'invalid_username' | 'invalid_fighter' | 'same_person' | 'invalid_year' | 'invalid_format';

/** The body of POST /api/render: one person's year, or a battle when there is an `opponent`. */
export function parseRenderRequest(body: unknown, now = new Date()): RenderRequest | BattleRequest | { error: string; code: RequestErrorCode } {
  if (typeof body !== 'object' || body === null) return { error: 'Send a JSON object', code: 'invalid_request' };
  const { username, year: rawYear, format, muted = false, sample = false, opponent, fighters = {} } = body as Record<string, unknown>;

  const login = typeof username === 'string' ? normalizeUsername(username) : null;
  if (!login) return { error: 'That is not a GitHub username', code: 'invalid_username' };
  const year = parseYear(rawYear === undefined || rawYear === null ? null : String(rawYear), now);
  if (typeof year !== 'number') return { ...year, code: 'invalid_year' };
  if (typeof format !== 'string' || !isFormatId(format)) return { error: 'Unknown video format', code: 'invalid_format' };
  if (typeof muted !== 'boolean' || typeof sample !== 'boolean') return { error: '"muted" and "sample" are true or false', code: 'invalid_request' };

  if (opponent !== undefined && opponent !== null) {
    const rival = typeof opponent === 'string' ? normalizeUsername(opponent) : null;
    if (!rival) return { error: 'The opponent is not a GitHub username', code: 'invalid_username' };
    if (sameLogin(login, rival)) return { error: 'A battle needs two different people', code: 'same_person' };
    const { a, b } = (typeof fighters === 'object' && fighters !== null ? fighters : {}) as Record<string, unknown>;
    if ((a !== undefined && !isFighterId(a)) || (b !== undefined && !isFighterId(b))) return { error: 'Unknown fighter', code: 'invalid_fighter' };
    if (a !== undefined && a === b) return { error: 'Two people never fight as the same ninja', code: 'invalid_fighter' };
    return { logins: { a: login, b: rival }, fighters: { ...(isFighterId(a) && { a }), ...(isFighterId(b) && { b }) }, year, format, muted, sample };
  }

  return { login, year, format, muted, sample };
}
