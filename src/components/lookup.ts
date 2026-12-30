'use client';

// Looks people up, often ahead of time, and keeps what it finds for as long as the page is open.
import { useEffect, useState } from 'react';
import type { UnwrappedStats } from '../lib/stats/types';

/** A lookup that failed, in words for people. */
export class LookupError extends Error {
  /** Set for battles, which look up two people. */
  login?: string;
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

const asked = new Map<string, Promise<UnwrappedStats>>();

async function ask(login: string, year: number): Promise<UnwrappedStats> {
  // Written as the Worker's preload link is, so that the browser uses that one.
  const response = await fetch(`/api/stats/${encodeURIComponent(login)}?year=${year}`).catch(() => null);
  if (!response) throw new LookupError('GitHub could not be asked. Check your connection and try again.', 'offline');
  const answer = await response.json().catch(() => null);
  if (response.ok && answer) return answer as UnwrappedStats;
  throw new LookupError(answer?.error ?? 'The lookup did not answer properly. Try again in a moment.', answer?.code ?? 'github_error');
}

/** Somebody's year on GitHub. Asked for once, however many parts of the page need it. */
export function findYear(login: string, year: number): Promise<UnwrappedStats> {
  const key = `${login.toLowerCase()}:${year}`;
  let answer = asked.get(key);
  if (!answer) {
    answer = ask(login, year);
    asked.set(key, answer);
    // A failure may be over by the next time.
    answer.catch(() => asked.delete(key));
  }
  return answer;
}

/** Has somebody's year ready before it is asked for. Resolves to the years they were active in, null when unknown. */
export const warmYear = (login: string, year: number): Promise<number[] | null> => findYear(login, year).then(({ activeYears }) => activeYears, () => null);

export type Found<T> = { state: 'looking' } | { state: 'found'; value: T } | { state: 'failed'; error: LookupError };

/** What `find` comes back with, sought again when `key` changes. The last answer stays until the next is there. */
export function useFound<T>(key: string | null, find: () => Promise<T>): Found<T> {
  const [found, setFound] = useState<Found<T>>({ state: 'looking' });
  useEffect(() => {
    if (key === null) return;
    let stale = false;
    find().then(
      (value) => !stale && setFound({ state: 'found', value }),
      (error: unknown) => !stale && setFound({ state: 'failed', error: error instanceof LookupError ? error : new LookupError('Something broke while reading the year. Try again.', 'github_error') }),
    );
    return () => {
      stale = true;
    };
    // `find` is made anew on every render; the key says what it looks for.
  }, [key]);
  return found;
}
