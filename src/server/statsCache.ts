import { getStats } from '../lib/github/fetch';
import { sampleStats } from '../lib/sample';
import type { UnwrappedStats } from '../lib/stats/types';
import { singleton } from './singleton';

const TTL_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 1000;

type Fetcher = (login: string, year: number) => Promise<UnwrappedStats>;

/** Stats by login and year, kept for an hour. Requests in flight are shared; failures are forgotten. */
export function createStatsCache(fetcher: Fetcher, maxEntries = MAX_ENTRIES) {
  const entries = new Map<string, { expires: number; stats: Promise<UnwrappedStats> }>();

  return async function get(login: string, year: number, { sample = false }: { sample?: boolean } = {}): Promise<UnwrappedStats> {
    if (sample) return sampleStats(year, login);
    const key = `${login.toLowerCase()}:${year}`;
    const cached = entries.get(key);
    if (cached && cached.expires > Date.now()) return cached.stats;

    const entry = { expires: Date.now() + TTL_MS, stats: fetcher(login, year) };
    entries.delete(key);
    entries.set(key, entry);
    if (entries.size > maxEntries) entries.delete(entries.keys().next().value!);
    try {
      return await entry.stats;
    } catch (error) {
      if (entries.get(key) === entry) entries.delete(key);
      throw error;
    }
  };
}

export const getCachedStats = singleton('stats-cache', () => createStatsCache(getStats));
