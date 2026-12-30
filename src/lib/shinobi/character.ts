// "Which Naruto character are you like?": a name in words, with the number that earned it.
import type { UnwrappedStats } from '../stats/types';

export type CharacterMatch = {
  name: string;
  /** Why, from their own stats. */
  reason: string;
  /** The next character that fits too. */
  also: string | null;
};

/** The habits looked for, rarest first; the first that fits decides. */
export const CHARACTERS: { name: string; habit: string }[] = [
  { name: 'Itachi Uchiha', habit: 'most of the work done in secret' },
  { name: 'Rock Lee', habit: 'thirty days in a row, or more' },
  { name: 'Might Guy', habit: 'one enormous day' },
  { name: 'Iruka Umino', habit: 'a quarter of the year spent reviewing' },
  { name: 'Naruto Uzumaki', habit: 'pull requests everywhere at once' },
  { name: 'Sakura Haruno', habit: 'issues found and healed' },
  { name: 'Kakashi Hatake', habit: 'five languages, all in use' },
  { name: 'Jiraiya', habit: 'weekends, on a road of their own' },
  { name: 'Sasuke Uchiha', habit: 'one language above all others' },
  { name: 'Hinata Hyuga', habit: 'two hundred quiet, steady days' },
  { name: 'Neji Hyuga', habit: 'precise, every time' },
  { name: 'Konohamaru Sarutobi', habit: 'just getting started' },
];

type Rule = { name: string; fits: boolean; reason: string };

const count = (value: number, word: string) => `${value.toLocaleString('en-US')} ${word}${value === 1 ? '' : 's'}`;
const percent = (share: number) => `${Math.round(share * 100)}%`;

export function matchCharacter(stats: UnwrappedStats): CharacterMatch {
  const { totals, derived, languages } = stats;
  const { contributions } = totals;
  if (contributions === 0) {
    return { name: 'Shikamaru Nara', reason: 'You spent the year watching the clouds. When you do move, it will be the right move.', also: null };
  }
  const { longestStreak, bestDay, activeDays, weekendShare } = derived;
  const average = contributions / Math.max(activeDays, 1);
  const spoken = languages.filter(({ share }) => share >= 0.05).length;
  const [main] = languages;

  // The rarest habits come first.
  const rules: Rule[] = [
    { name: 'Itachi Uchiha', fits: totals.privateContributions >= contributions * 0.5, reason: `${percent(totals.privateContributions / contributions)} of your work happened in secret.` },
    { name: 'Rock Lee', fits: longestStreak.length >= 30, reason: `${longestStreak.length} days in a row. No shortcuts, just hard work.` },
    { name: 'Might Guy', fits: bestDay !== null && bestDay.count >= 20 && bestDay.count >= average * 5, reason: `You opened every gate at once: ${count(bestDay?.count ?? 0, 'contribution')} in a single day.` },
    { name: 'Iruka Umino', fits: totals.reviews >= contributions * 0.25, reason: `${count(totals.reviews, 'review')}. You make everyone around you better.` },
    { name: 'Naruto Uzumaki', fits: totals.pullRequests >= contributions * 0.25, reason: `${count(totals.pullRequests, 'pull request')} on the go, like a field of shadow clones.` },
    { name: 'Sakura Haruno', fits: totals.issues >= contributions * 0.2, reason: `${count(totals.issues, 'issue')}. You find what hurts and get it healed.` },
    { name: 'Kakashi Hatake', fits: spoken >= 5, reason: `${spoken} languages in regular use. See a technique once and it is yours.` },
    { name: 'Jiraiya', fits: weekendShare >= 0.35, reason: `${percent(weekendShare)} of your work came at weekends, on your own road.` },
    { name: 'Sasuke Uchiha', fits: main !== undefined && main.share >= 0.8, reason: `${percent(main?.share ?? 0)} ${main?.name}. One path, sharpened to a point.` },
    { name: 'Hinata Hyuga', fits: activeDays >= 200, reason: `${count(activeDays, 'active day')}. Quiet, steady, and always there.` },
    { name: 'Neji Hyuga', fits: contributions >= 400, reason: `${average.toFixed(1)} contributions every day you showed up. Precise, every time.` },
    { name: 'Konohamaru Sarutobi', fits: true, reason: `${count(contributions, 'contribution')} so far, and the biggest plans in the village.` },
  ];
  const fitting = rules.filter(({ fits }) => fits);
  return { name: fitting[0].name, reason: fitting[0].reason, also: fitting.length > 2 ? fitting[1].name : null };
}
