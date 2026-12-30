import type { DayCount, Derived, UnwrappedStats } from './types';

/** Every date of the year in order; dates missing from `days` count as 0. */
export function buildYearDays(year: number, days: DayCount[]): DayCount[] {
  const counts = new Map(days.map((day) => [day.date, day.count]));
  const result: DayCount[] = [];
  const cursor = new Date(Date.UTC(year, 0, 1));
  while (cursor.getUTCFullYear() === year) {
    const date = cursor.toISOString().slice(0, 10);
    result.push({ date, count: counts.get(date) ?? 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return result;
}

function findLongestStreak(days: DayCount[]): Derived['longestStreak'] {
  let best: Derived['longestStreak'] = { length: 0, start: null, end: null };
  let length = 0;
  let start = '';
  for (const { date, count } of days) {
    if (count === 0) {
      length = 0;
      continue;
    }
    if (length === 0) start = date;
    length += 1;
    if (length > best.length) best = { length, start, end: date };
  }
  return best;
}

export function deriveStats(input: Omit<UnwrappedStats, 'derived'>): Derived {
  const days = buildYearDays(input.year, input.days);

  const weekday = new Array<number>(7).fill(0);
  const monthly = new Array<number>(12).fill(0);
  let activeDays = 0;
  let bestDay: DayCount | null = null;
  for (const day of days) {
    if (day.count === 0) continue;
    const date = new Date(`${day.date}T00:00:00Z`);
    weekday[date.getUTCDay()] += day.count;
    monthly[date.getUTCMonth()] += day.count;
    activeDays += 1;
    if (!bestDay || day.count > bestDay.count) bestDay = day;
  }

  const dayTotal = monthly.reduce((sum, count) => sum + count, 0);
  const topMonth = Math.max(...monthly);
  const bestMonth = topMonth > 0 ? { month: monthly.indexOf(topMonth), count: topMonth } : null;
  const weekendShare = dayTotal > 0 ? (weekday[0] + weekday[6]) / dayTotal : 0;
  const longestStreak = findLongestStreak(days);

  return {
    activeDays,
    longestStreak,
    bestDay,
    bestMonth,
    weekday,
    weekendShare,
    monthly,
  };
}
