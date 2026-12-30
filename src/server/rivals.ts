import type { Side } from '../lib/battle/duel';
import { pairFighters, type FighterId } from '../lib/battle/fighters';
import { sampleRival } from '../lib/sample';
import { shinobiProfile } from '../lib/shinobi/profile';
import type { UnwrappedStats } from '../lib/stats/types';
import { getCachedStats } from './statsCache';

export type Rivals = { a: UnwrappedStats; b: UnwrappedStats; fighters: Record<Side, FighterId> };

/** Both people's years, and a ninja each. A failed lookup's error carries the `login` it was for. */
export async function getRivals(logins: Record<Side, string>, { year, sample = false, fighters = {} }: { year: number; sample?: boolean; fighters?: { a?: unknown; b?: unknown } }): Promise<Rivals> {
  const find = (login: string) =>
    getCachedStats(login, year, { sample }).catch((error: unknown) => {
      throw error instanceof Error ? Object.assign(error, { login }) : error;
    });
  const [a, b] = await Promise.all([find(logins.a), sample ? sampleRival(year, logins.b) : find(logins.b)]);
  return { a, b, fighters: pairFighters(fighters, { a: shinobiProfile(a).home, b: shinobiProfile(b).home }) };
}
