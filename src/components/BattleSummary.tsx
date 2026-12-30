import { duel, scoreLine, type Side } from '../lib/battle/duel';
import { FIGHTERS, type FighterId } from '../lib/battle/fighters';
import type { UnwrappedStats } from '../lib/stats/types';
import { shortNames } from '../video/battle/names';
import { MONTHS } from '../video/text';

/** The fight in numbers: how many days each side won, month by month. */
export function BattleSummary({ a, b, fighters }: { a: UnwrappedStats; b: UnwrappedStats; fighters: Record<Side, FighterId> }) {
  const fight = duel(a, b);
  const { rounds, days, winner } = fight;
  const names = shortNames(a, b);
  const most = Math.max(1, ...rounds.map(({ days: { a, b } }) => Math.max(a, b)));
  const cell = (side: Side, count: number) => (
    <td data-side={side}>
      <span className="tally" style={{ ['--share' as string]: count / most, ['--cloth' as string]: FIGHTERS[fighters[side]].colors.cloth }}>
        {count}
      </span>
    </td>
  );
  return (
    <section className="summary" aria-label="The fight, month by month">
      <h2>{winner ? `${names[winner]} won ${scoreLine(fight)}` : `A draw, ${days.a} days each`}</h2>
      <table className="rounds">
        <thead>
          <tr>
            <th scope="col">{names.a}</th>
            <th scope="col">Days won</th>
            <th scope="col">{names.b}</th>
          </tr>
        </thead>
        <tbody>
          {rounds.map((round) => (
            <tr key={round.month}>
              {cell('a', round.days.a)}
              <th scope="row">{MONTHS[round.month]}</th>
              {cell('b', round.days.b)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">A day goes to whoever made more contributions. Days with the same number go to nobody, and level months go to the larger total.</p>
    </section>
  );
}
