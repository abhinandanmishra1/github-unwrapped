// Made-up but plausible stats for development and demos; always `isSample: true`.
import { buildYearDays, deriveStats } from './stats/derive';
import type { UnwrappedStats } from './stats/types';

const DEFAULT_LOGIN = 'octo-sample';

/** mulberry32 seeded from a string: same seed, same sequence, in [0, 1). */
function seededRandom(seed: string): () => number {
  let state = 0;
  for (const char of seed) state = (Math.imul(state, 31) + char.charCodeAt(0)) | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Temper = { streakStart: [month: number, day: number]; streakDays: number; weekday: number; weekend: number; peak: number };

const STEADY: Temper = { streakStart: [2, 16], streakDays: 34, weekday: 0.82, weekend: 0.3, peak: 14 };
/** Fewer days, but bigger ones, and a streak in the autumn: a good match for the first. */
const FIERCE: Temper = { streakStart: [8, 7], streakDays: 26, weekday: 0.72, weekend: 0.52, peak: 19 };

function sampleDays(year: number, random: () => number, { streakStart: [month, day], streakDays, weekday, weekend: atWeekends, peak }: Temper): UnwrappedStats['days'] {
  const streakStart = Date.UTC(year, month, day);
  return buildYearDays(year, []).map(({ date }) => {
    const time = Date.parse(date);
    const weekDay = new Date(time).getUTCDay();
    const weekend = weekDay === 0 || weekDay === 6;
    // Position relative to the streak, in days.
    const offset = (time - streakStart) / 86_400_000;
    const inStreak = offset >= 0 && offset < streakDays;
    // The days either side stay empty so the streak is exactly as long as it should be.
    const bordersStreak = offset === -1 || offset === streakDays;
    const active = inStreak || (!bordersStreak && random() < (weekend ? atWeekends : weekday));
    const count = active ? 1 + Math.floor(random() ** 2 * (weekend ? 6 : peak)) : 0;
    return { date, count };
  });
}

const LANGUAGES = [
  { name: 'TypeScript', color: '#3178c6', share: 0.46 },
  { name: 'Python', color: '#3572A5', share: 0.21 },
  { name: 'Go', color: '#00ADD8', share: 0.17 },
  { name: 'Rust', color: '#dea584', share: 0.09 },
  { name: 'CSS', color: '#663399', share: 0.04 },
];
const RIVAL_LANGUAGES = [
  { name: 'Go', color: '#00ADD8', share: 0.52 },
  { name: 'Rust', color: '#dea584', share: 0.31 },
  { name: 'Shell', color: '#89e051', share: 0.11 },
];

export function sampleStats(year: number, login = DEFAULT_LOGIN): UnwrappedStats {
  return makeStats(year, login, STEADY, LANGUAGES);
}

/** Somebody with other habits, for the far side of a sample battle. */
export function sampleRival(year: number, login: string): UnwrappedStats {
  return makeStats(year, login, FIERCE, RIVAL_LANGUAGES);
}

function makeStats(year: number, login: string, temper: Temper, languages: UnwrappedStats['languages']): UnwrappedStats {
  const days = sampleDays(year, seededRandom(`${login}:${year}`), temper);
  const contributions = days.reduce((sum, day) => sum + day.count, 0);
  const portion = (share: number) => Math.round(contributions * share);
  const pullRequests = portion(0.12);
  const issues = portion(0.05);
  const reviews = portion(0.08);
  const privateContributions = portion(0.15);
  const commits = contributions - pullRequests - issues - reviews - privateContributions;

  const repo = (name: string, share: number, stars: number, language: string, color: string) => ({
    nameWithOwner: `${login}/${name}`,
    contributions: Math.round(commits * share),
    stars,
    language,
    color,
  });

  const stats = {
    login,
    name: login === DEFAULT_LOGIN ? 'Octo Sample' : login,
    avatarUrl: '',
    year,
    isSample: true,
    totals: { contributions, commits, pullRequests, issues, reviews, privateContributions },
    days,
    languages,
    repos: [
      repo('nebula-dashboard', 0.34, 482, 'TypeScript', '#3178c6'),
      repo('orbit-cli', 0.22, 217, 'Go', '#00ADD8'),
      repo('star-mapper', 0.17, 96, 'Python', '#3572A5'),
      repo('comet-engine', 0.11, 58, 'Rust', '#dea584'),
      repo('dotfiles', 0.05, 12, 'Shell', '#89e051'),
    ],
    followers: 312,
    activeYears: [],
  };
  return { ...stats, derived: deriveStats(stats) };
}
