import { sampleRival, sampleStats } from '../sample';
import { shinobiProfile } from '../shinobi/profile';
import type { UnwrappedStats } from '../stats/types';
import type { Side } from './duel';
import { pairFighters, type FighterId } from './fighters';

export type Rivals = { a: UnwrappedStats; b: UnwrappedStats; fighters: Record<Side, FighterId> };
export type Find = (login: string, year: number) => Promise<UnwrappedStats>;

/** Both people's years, and a ninja each. A failed lookup's error carries the `login` it was for. */
export async function getRivals(find: Find, logins: Record<Side, string>, { year, sample = false, fighters = {} }: { year: number; sample?: boolean; fighters?: { a?: unknown; b?: unknown } }): Promise<Rivals> {
  const named = (login: string) =>
    find(login, year).catch((error: unknown) => {
      throw error instanceof Error ? Object.assign(error, { login }) : error;
    });
  const [a, b] = await Promise.all(sample ? [sampleStats(year, logins.a), sampleRival(year, logins.b)] : [named(logins.a), named(logins.b)]);
  return { a, b, fighters: pairFighters(fighters, { a: shinobiProfile(a).home, b: shinobiProfile(b).home }) };
}
