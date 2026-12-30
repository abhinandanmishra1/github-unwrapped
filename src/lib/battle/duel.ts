// One year, two people: every day goes to whoever contributed more.
import type { UnwrappedStats } from '../stats/types';

export type Side = 'a' | 'b';
/** How far apart two totals are. */
export type Margin = 'even' | 'close' | 'clear' | 'crushing';
export type Pair = Record<Side, number>;

export type Round = {
  /** 0-11 */
  month: number;
  /** Days won in the month. */
  days: Pair;
  contributions: Pair;
  winner: Side | null;
  margin: Margin;
  /** Health left after the round, 0..1: it falls with every day lost. */
  health: Pair;
};

export type Duel = {
  /** The whole year's, which settle a year that is level on days. */
  contributions: Pair;
  rounds: Round[];
  /** Days won over the year, and days that nobody won. */
  days: Pair & { drawn: number };
  /** Null when the year cannot separate them. */
  winner: Side | null;
  margin: Margin;
};

/** Health left to whoever lost the most days, before the final blow. */
const LAST_STAND = 0.25;

function marginOf(high: number, low: number): Margin {
  if (high === low) return 'even';
  if (high >= low * 2 && high - low >= 3) return 'crushing';
  return high >= low * 1.25 ? 'clear' : 'close';
}

/** Most days won, then most contributions. */
function decide(days: Pair, contributions: Pair): { winner: Side | null; margin: Margin } {
  for (const { a, b } of [days, contributions]) {
    if (a !== b) return { winner: a > b ? 'a' : 'b', margin: marginOf(Math.max(a, b), Math.min(a, b)) };
  }
  return { winner: null, margin: 'even' };
}

export function duel(a: UnwrappedStats, b: UnwrappedStats): Duel {
  const theirs = new Map(b.days.map(({ date, count }) => [date.slice(5), count]));
  const months = Array.from({ length: 12 }, () => ({ days: { a: 0, b: 0 }, contributions: { a: 0, b: 0 } }));
  let drawn = 0;
  for (const { date, count } of a.days) {
    const other = theirs.get(date.slice(5)) ?? 0;
    const month = months[Number(date.slice(5, 7)) - 1];
    month.contributions.a += count;
    month.contributions.b += other;
    if (count > other) month.days.a++;
    else if (other > count) month.days.b++;
    else drawn++;
  }

  const days = { a: months.reduce((sum, m) => sum + m.days.a, 0), b: months.reduce((sum, m) => sum + m.days.b, 0) };
  const most = Math.max(days.a, days.b, 1);
  const lost = { a: 0, b: 0 };
  const rounds = months.map((month, index): Round => {
    lost.a += month.days.b;
    lost.b += month.days.a;
    const health = (side: Side) => 1 - (1 - LAST_STAND) * (lost[side] / most);
    return { month: index, ...month, ...decide(month.days, month.contributions), health: { a: health('a'), b: health('b') } };
  });
  const contributions = { a: a.totals.contributions, b: b.totals.contributions };
  return { rounds, contributions, days: { ...days, drawn }, ...decide(days, contributions) };
}

/** The result as a score, the winner's number first: "183 days to 129", or how a level year was settled. */
export function scoreLine({ winner, days, contributions }: Duel): string {
  const side = winner ?? 'a';
  const other = side === 'a' ? 'b' : 'a';
  const count = (value: number) => value.toLocaleString('en-US');
  if (!winner || days.a !== days.b) return `${days[side]} days to ${days[other]}`;
  return `${count(contributions[side])} contributions to ${count(contributions[other])}, level on days`;
}

/** "crushing" and the like, for one pair of numbers on the scoreboard. */
export function leader(a: number, b: number): Side | null {
  return a === b ? null : a > b ? 'a' : 'b';
}
