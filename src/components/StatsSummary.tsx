import { shinobiProfile } from '../lib/shinobi/profile';
import { VILLAGES } from '../lib/shinobi/villages';
import type { UnwrappedStats } from '../lib/stats/types';
import { formatCount } from '../video/motion';
import { countLabel, dateRange, repoLabel, shortDate } from '../video/text';

type Fact = { label: string; value: string; more?: string };

function facts(stats: UnwrappedStats): Fact[] {
  const { totals, derived, languages, repos, login } = stats;
  const list: Fact[] = [];
  const { rankTitle, home, score, next } = shinobiProfile(stats);
  list.push({ label: 'Rank', value: rankTitle, more: next ? `${formatCount(next.remaining)} more power to ${next.title}` : 'The highest there is' });
  list.push({ label: 'Home', value: VILLAGES[home].name, more: `Power score ${formatCount(score)}` });
  list.push({
    label: 'Contributions',
    value: formatCount(totals.contributions),
    more: totals.privateContributions > 0 ? `${formatCount(totals.privateContributions)} of them private` : undefined,
  });
  if (derived.activeDays > 0) list.push({ label: 'Active', value: countLabel(derived.activeDays, 'day') });
  const { length, start, end } = derived.longestStreak;
  if (length > 0) list.push({ label: 'Longest streak', value: countLabel(length, 'day'), more: dateRange(start, end) });
  if (derived.bestDay) list.push({ label: 'Best day', value: shortDate(derived.bestDay.date), more: countLabel(derived.bestDay.count, 'contribution') });
  if (languages[0]) list.push({ label: 'Top language', value: languages[0].name, more: `${Math.round(languages[0].share * 100)}% of your public code` });
  if (repos[0]) list.push({ label: 'Top repo', value: repoLabel(repos[0].nameWithOwner, login), more: countLabel(repos[0].contributions, 'commit') });
  return list;
}

export function StatsSummary({ stats }: { stats: UnwrappedStats }) {
  return (
    <section className="summary" aria-label="The year in numbers">
      <h2>The year in numbers</h2>
      <dl>
        {facts(stats).map(({ label, value, more }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <strong>{value}</strong>
              {more && <span>{more}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
