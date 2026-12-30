// What is to be filmed, and how a finished video is recognised later on.
import type { Side } from './battle/duel';
import type { FighterId } from './battle/fighters';
import type { UnwrappedStats } from './stats/types';

/** One person's year, or two people's as a fight. */
export type Subject = { stats: UnwrappedStats } | { a: UnwrappedStats; b: UnwrappedStats; fighters: Record<Side, FighterId> };

/** One video, in any of the four sizes. */
export type Order = {
  /** Names the video: whose, which year and which look. Also the start of its file name. */
  slug: string;
  /** Changes with the numbers, so that a kept video is known to be out of date. */
  signature: string;
  title: string;
  /** The page it was made on. */
  path: string;
  subject: Subject;
  muted: boolean;
};

/** cyrb53: a short, quick hash. Not for secrets. */
export function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const slug = (...parts: (string | number | false)[]) => parts.filter((part) => part !== false).join('-').toLowerCase();

export function soloOrder(stats: UnwrappedStats, { muted, path = '' }: { muted: boolean; path?: string }): Order {
  const { login, name, year, isSample } = stats;
  return {
    slug: slug(login, year, muted && 'muted', isSample && 'sample'),
    signature: hash(JSON.stringify(stats)),
    title: `${name}’s ${year} in code`,
    path,
    subject: { stats },
    muted,
  };
}

export function battleOrder(a: UnwrappedStats, b: UnwrappedStats, { fighters, muted, path = '' }: { fighters: Record<Side, FighterId>; muted: boolean; path?: string }): Order {
  const sample = a.isSample || b.isSample;
  return {
    slug: slug(a.login, 'vs', b.login, a.year, 'battle', fighters.a, fighters.b, muted && 'muted', sample && 'sample'),
    signature: hash(JSON.stringify([a, b])),
    title: `${a.name} vs ${b.name}, ${a.year}`,
    path,
    subject: { a, b, fighters },
    muted,
  };
}
