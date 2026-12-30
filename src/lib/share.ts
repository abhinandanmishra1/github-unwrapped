// Words and links for posting a video.
import { duel, scoreLine, type Side } from './battle/duel';
import type { FighterId } from './battle/fighters';
import { DEFAULT_YEAR } from './params';
import { matchCharacter } from './shinobi/character';
import { shinobiProfile } from './shinobi/profile';
import { VILLAGES } from './shinobi/villages';
import type { UnwrappedStats } from './stats/types';

const CREDIT = 'Made with GitHub Unwrapped 🚀 #GitHubUnwrapped #developers';

export function buildCaption(stats: UnwrappedStats): string {
  const { year, totals, derived } = stats;
  if (stats.isSample) return `A year on GitHub as a 30-second ninja film. This one is a sample; make your own. ${CREDIT}`;
  if (totals.contributions === 0) return `A quiet ${year}, training in the hills. Next year I climb the ranks. ${CREDIT}`;

  const facts = [`${totals.contributions.toLocaleString('en-US')} ${totals.contributions === 1 ? 'contribution' : 'contributions'}`];
  if (derived.longestStreak.length > 1) facts.push(`a ${derived.longestStreak.length}-day streak`);
  const { rankTitle, home } = shinobiProfile(stats);
  return `My code earned me the rank of ${rankTitle} in the ${VILLAGES[home].name}: ${facts.join(' and ')} in ${year}. The character I code like: ${matchCharacter(stats).name}. Who are you? ${CREDIT}`;
}

const VERDICTS = { even: 'and nothing could part them', close: "by a blade's width", clear: 'and it was clear', crushing: 'and it was no contest' } as const;

export function buildBattleCaption(a: UnwrappedStats, b: UnwrappedStats): string {
  const people = { a: `@${a.login}`, b: `@${b.login}` };
  if (a.isSample || b.isSample) return `Two GitHub years, fought out by two ninjas. This one is a sample; make your own. ${CREDIT}`;
  const fight = duel(a, b);
  const { winner, margin } = fight;
  const score = scoreLine(fight);
  const result = winner ? `${people[winner]} won ${score}, ${VERDICTS[margin]}` : `it ended ${score}, ${VERDICTS.even}`;
  return `${people.a} fought ${people.b} over every commit of ${a.year}: ${result}. Who would you take on? ${CREDIT}`;
}

export function linkedInShareUrl(text: string, url: string): string {
  return `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(`${text} ${url}`)}`;
}

export function xShareUrl(text: string, url: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}

export function whatsappShareUrl(text: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
}

/** The page of one person's year; whatever is left at its default stays out of the link. */
export function profilePath(login: string, { year, sample = false }: { year: number; sample?: boolean }): string {
  const query = new URLSearchParams();
  if (year !== DEFAULT_YEAR) query.set('year', String(year));
  if (sample) query.set('sample', '1');
  return `/u/${encodeURIComponent(login)}${query.size > 0 ? `?${query}` : ''}`;
}

/** The page of a battle. Without fighters, each person gets the one that suits their code. */
export function battlePath(logins: Record<Side, string>, { year, fighters, sample = false }: { year: number; fighters?: Record<Side, FighterId>; sample?: boolean }): string {
  const query = new URLSearchParams();
  if (year !== DEFAULT_YEAR) query.set('year', String(year));
  if (fighters) {
    query.set('fa', fighters.a);
    query.set('fb', fighters.b);
  }
  if (sample) query.set('sample', '1');
  return `/vs/${encodeURIComponent(logins.a)}/${encodeURIComponent(logins.b)}${query.size > 0 ? `?${query}` : ''}`;
}
