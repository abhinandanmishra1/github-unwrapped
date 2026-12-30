import type { UnwrappedStats } from '../stats/types';
import { powerScore, rankFor, RANKS, type RankId } from './rank';
import { villageByHash, villageForLanguage, VILLAGE_IDS, VILLAGES, type VillageId } from './villages';

export type ShinobiProfile = {
  /** The village of their main language: it decides the element, the technique and the Kage's title. */
  home: VillageId;
  mainLanguage: string | null;
  /** All five lands, always in the same order, each with one language or none. */
  lands: { id: VillageId; language: string | null; share: number }[];
  score: number;
  rank: RankId;
  rankTitle: string;
  next: { title: string; remaining: number; /** 0..1 */ progress: number } | null;
};

/** A rank's title as this village says it: Kage is Hokage, Kazekage and so on. */
export function rankTitleIn(home: VillageId, { id, title }: (typeof RANKS)[number]): string {
  return id === 'kage' ? VILLAGES[home].kage : title;
}

/** One land for each language: its own village's when that is free, else any that is. Largest first. */
function settle(languages: UnwrappedStats['languages']): ShinobiProfile['lands'] {
  const taken = new Map<VillageId, UnwrappedStats['languages'][number]>();
  const waiting = languages.slice(0, VILLAGE_IDS.length).filter((language) => {
    const id = villageForLanguage(language.name);
    if (taken.has(id)) return true;
    taken.set(id, language);
    return false;
  });
  for (const id of VILLAGE_IDS) if (!taken.has(id) && waiting.length > 0) taken.set(id, waiting.shift()!);
  return VILLAGE_IDS.map((id) => ({ id, language: taken.get(id)?.name ?? null, share: taken.get(id)?.share ?? 0 }));
}

export function shinobiProfile(stats: UnwrappedStats): ShinobiProfile {
  const languages = [...stats.languages].sort((x, y) => y.share - x.share);
  const mainLanguage = languages[0]?.name ?? null;
  const homeId = mainLanguage ? villageForLanguage(mainLanguage) : villageByHash(stats.login.toLowerCase());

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

  return { home: homeId, mainLanguage, lands: settle(languages), score, rank, rankTitle: title(current), next };
}
