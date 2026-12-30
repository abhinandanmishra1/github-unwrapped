export type DayCount = {
  /** YYYY-MM-DD */
  date: string;
  count: number;
};

export type Derived = {
  activeDays: number;
  longestStreak: { length: number; start: string | null; end: string | null };
  bestDay: DayCount | null;
  /** month is 0-11 */
  bestMonth: { month: number; count: number } | null;
  /** 7 totals, Sunday to Saturday */
  weekday: number[];
  weekendShare: number;
  /** 12 totals, January to December */
  monthly: number[];
};

export type UnwrappedStats = {
  login: string;
  name: string;
  avatarUrl: string;
  year: number;
  isSample: boolean;
  totals: {
    contributions: number;
    commits: number;
    pullRequests: number;
    issues: number;
    reviews: number;
    privateContributions: number;
  };
  days: DayCount[];
  /** share is 0..1 */
  languages: { name: string; color: string; share: number }[];
  repos: {
    nameWithOwner: string;
    contributions: number;
    stars: number;
    language: string | null;
    color: string | null;
  }[];
  followers: number;
  /** Every year with contributions, newest first; empty for made-up data, which has any year. */
  activeYears: number[];
  derived: Derived;
};
