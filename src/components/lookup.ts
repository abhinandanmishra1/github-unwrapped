// Looks people up ahead of time. The server keeps what it finds, so the page that needs it opens at once.
import type { UnwrappedStats } from '../lib/stats/types';

const asked = new Map<string, Promise<number[] | null>>();

/** Reads somebody's year into the server's cache. Resolves to the years they were active in, null when unknown. */
export function warmYear(login: string, year: number): Promise<number[] | null> {
  const key = `${login.toLowerCase()}:${year}`;
  let answer = asked.get(key);
  if (!answer) {
    answer = fetch(`/api/stats/${encodeURIComponent(login)}?year=${year}`)
      .then(async (response) => (response.ok ? ((await response.json()) as UnwrappedStats).activeYears : null))
      .catch(() => null)
      .then((found) => {
        // A failure may be over by the next time.
        if (!found) asked.delete(key);
        return found;
      });
    asked.set(key, answer);
  }
  return answer;
}
