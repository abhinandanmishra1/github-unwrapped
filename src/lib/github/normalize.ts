// Imported by the browser bundle: nothing server-only here.
import { buildYearDays, deriveStats } from '../stats/derive';
import type { UnwrappedStats } from '../stats/types';

const USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const PROFILE_URL_PREFIX = /^(?:https?:\/\/)?(?:www\.)?github\.com\//i;
const FALLBACK_LANGUAGE_COLOR = '#8b949e';
const TOP_COUNT = 5;

/** A username from whatever was typed (`@name`, profile URL), or null if it is not one. */
export function normalizeUsername(raw: string): string | null {
  const typed = raw.trim();
  const path = typed.replace(PROFILE_URL_PREFIX, '');
  // A pasted profile link may carry the tab it was copied from.
  const name = (path === typed ? path : path.replace(/[?#].*$/, '')).replace(/\/+$/, '').replace(/^@/, '');
  return USERNAME.test(name) ? name : null;
}

type Language = { name: string; color: string | null };

/** The `data` of a successful `USER_QUERY` response. */
export type UserData = {
  user: {
    name: string | null;
    login: string;
    avatarUrl: string;
    followers: { totalCount: number };
    contributionsCollection: {
      totalCommitContributions: number;
      totalPullRequestContributions: number;
      totalIssueContributions: number;
      totalPullRequestReviewContributions: number;
      restrictedContributionsCount: number;
      contributionCalendar: {
        totalContributions: number;
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
      };
      commitContributionsByRepository: {
        contributions: { totalCount: number };
        repository: {
          nameWithOwner: string;
          isPrivate: boolean;
          stargazerCount: number;
          primaryLanguage: Language | null;
        } | null;
      }[];
    };
    repositories: {
      nodes: { languages: { edges: { size: number; node: Language }[] } }[];
    };
  };
};

function topLanguages(repos: UserData['user']['repositories']['nodes']): UnwrappedStats['languages'] {
  const byName = new Map<string, { name: string; color: string; size: number }>();
  let total = 0;
  for (const { size, node } of repos.flatMap((repo) => repo.languages.edges)) {
    const language = byName.get(node.name) ?? {
      name: node.name,
      color: node.color ?? FALLBACK_LANGUAGE_COLOR,
      size: 0,
    };
    language.size += size;
    total += size;
    byName.set(node.name, language);
  }
  return [...byName.values()]
    .sort((a, b) => b.size - a.size)
    .slice(0, TOP_COUNT)
    .map(({ name, color, size }) => ({ name, color, share: total > 0 ? size / total : 0 }));
}

export function normalizeGraphQL({ user }: UserData, year: number): UnwrappedStats {
  const collection = user.contributionsCollection;
  const calendar = collection.contributionCalendar;
  const stats = {
    login: user.login,
    name: user.name || user.login,
    avatarUrl: user.avatarUrl,
    year,
    isSample: false,
    totals: {
      contributions: calendar.totalContributions,
      commits: collection.totalCommitContributions,
      pullRequests: collection.totalPullRequestContributions,
      issues: collection.totalIssueContributions,
      reviews: collection.totalPullRequestReviewContributions,
      privateContributions: collection.restrictedContributionsCount,
    },
    days: buildYearDays(
      year,
      calendar.weeks
        .flatMap((week) => week.contributionDays)
        .map((day) => ({ date: day.date, count: day.contributionCount })),
    ),
    languages: topLanguages(user.repositories.nodes),
    repos: collection.commitContributionsByRepository
      // The video is public: never name a private repo the server token happens to see.
      .flatMap(({ contributions, repository }) => (repository && !repository.isPrivate ? [{ contributions, repository }] : []))
      .map(({ contributions, repository }) => ({
        nameWithOwner: repository.nameWithOwner,
        contributions: contributions.totalCount,
        stars: repository.stargazerCount,
        language: repository.primaryLanguage?.name ?? null,
        color: repository.primaryLanguage?.color ?? null,
      }))
      .sort((a, b) => b.contributions - a.contributions)
      .slice(0, TOP_COUNT),
    followers: user.followers.totalCount,
  };
  return { ...stats, derived: deriveStats(stats) };
}
