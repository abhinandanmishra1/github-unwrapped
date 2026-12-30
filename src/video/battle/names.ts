import type { UnwrappedStats } from '../../lib/stats/types';
import { fitText } from '../layout';

/** What to call somebody in a fight: their first name when it is a usable one, else their login. */
export function shortName({ name, login }: Pick<UnwrappedStats, 'name' | 'login'>, max = 14): string {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return fitText(Array.from(first).length >= 2 ? first : login, max);
}

/** Two short names that can be told apart: people who share a first name go by their logins. */
export function shortNames(a: Pick<UnwrappedStats, 'name' | 'login'>, b: Pick<UnwrappedStats, 'name' | 'login'>): { a: string; b: string } {
  const names = { a: shortName(a), b: shortName(b) };
  return names.a.toLowerCase() === names.b.toLowerCase() ? { a: fitText(a.login, 14), b: fitText(b.login, 14) } : names;
}
