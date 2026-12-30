import type { UnwrappedStats } from '../stats/types';

export type RankId = 'academy' | 'genin' | 'chunin' | 'jonin' | 'anbu' | 'kage' | 'sage';

/** Ascending by `min`, the lowest power score that earns the rank. */
export const RANKS: { id: RankId; title: string; min: number }[] = [
  { id: 'academy', title: 'Academy Student', min: 0 },
  { id: 'genin', title: 'Genin', min: 50 },
  { id: 'chunin', title: 'Chunin', min: 400 },
  { id: 'jonin', title: 'Jonin', min: 1200 },
  { id: 'anbu', title: 'Anbu', min: 2500 },
  { id: 'kage', title: 'Kage', min: 4500 },
  { id: 'sage', title: 'Sage of Six Repos', min: 8000 },
];

const STAR_CAP = 1000;

/** Stars count only on repos the user owns. */
function ownStars({ login, repos }: UnwrappedStats): number {
  const owner = login.toLowerCase();
  return repos
    .filter((repo) => repo.nameWithOwner.split('/')[0].toLowerCase() === owner)
    .reduce((sum, repo) => sum + repo.stars, 0);
}

export function powerScore(stats: UnwrappedStats): number {
  const { totals, derived, languages } = stats;
  return Math.round(
    totals.contributions +
      2 * derived.activeDays +
      5 * derived.longestStreak.length +
      3 * (totals.pullRequests + totals.reviews) +
      0.5 * Math.min(ownStars(stats), STAR_CAP) +
      20 * languages.length,
  );
}

export function rankFor(score: number, contributions: number): RankId {
  if (contributions === 0) return 'academy';
  return RANKS.findLast((rank) => score >= rank.min)?.id ?? 'academy';
}

export function missionGrade(contributions: number): 'S' | 'A' | 'B' | 'C' | 'D' {
  if (contributions >= 200) return 'S';
  if (contributions >= 100) return 'A';
  if (contributions >= 50) return 'B';
  if (contributions >= 20) return 'C';
  return 'D';
}
