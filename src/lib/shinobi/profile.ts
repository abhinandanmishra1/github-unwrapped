import type { UnwrappedStats } from '../stats/types';
import { powerScore, rankFor, RANKS, type RankId } from './rank';
import { villageByHash, villageForLanguage, VILLAGE_IDS, VILLAGES, type VillageId } from './villages';

export type ShinobiProfile = {
  home: VillageId;
  /** All five, always in the same order. `share` is the sum of its languages' shares. */
  villages: { id: VillageId; share: number; languages: string[] }[];
  score: number;
  rank: RankId;
  rankTitle: string;
  next: { title: string; remaining: number; /** 0..1 */ progress: number } | null;
};

/** A rank's title as this village says it: Kage is Hokage, Kazekage and so on. */
export function rankTitleIn(home: VillageId, { id, title }: (typeof RANKS)[number]): string {
  return id === 'kage' ? VILLAGES[home].kage : title;
}

/** Sums of shares this close are a tie despite floating point error. */
const TIE_TOLERANCE = 1e-9;

export function shinobiProfile(stats: UnwrappedStats): ShinobiProfile {
  const villages: ShinobiProfile['villages'] = VILLAGE_IDS.map((id) => ({ id, share: 0, languages: [] }));
  const villageOf = (id: VillageId) => villages[VILLAGE_IDS.indexOf(id)];
  for (const { name, share } of stats.languages) {
    const village = villageOf(villageForLanguage(name));
    village.share += share;
    village.languages.push(name);
  }

  // Languages come largest first, so a tie goes to the village of the larger language.
  let home: VillageId | null = null;
  for (const { name } of stats.languages) {
    const id = villageForLanguage(name);
    if (!home || villageOf(id).share > villageOf(home).share + TIE_TOLERANCE) home = id;
  }
  const homeId = home ?? villageByHash(stats.login.toLowerCase());

  const score = powerScore(stats);
  const rank = rankFor(score, stats.totals.contributions);
  const index = RANKS.findIndex((entry) => entry.id === rank);
  const title = (entry: (typeof RANKS)[number]) => rankTitleIn(homeId, entry);

  let next: ShinobiProfile['next'] = null;
  const current = RANKS[index];
  const following = RANKS[index + 1];
  if (following) {
    // A year with no contributions stays at academy however high its score, so stop just short.
    const reached = Math.min(score, following.min - 1);
    next = {
      title: title(following),
      remaining: following.min - reached,
      progress: Math.max(0, (reached - current.min) / (following.min - current.min)),
    };
  }

  return { home: homeId, villages, score, rank, rankTitle: title(current), next };
}
