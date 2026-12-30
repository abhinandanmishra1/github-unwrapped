import type { UnwrappedStats } from '../stats/types';
import { fetchCalendar } from './calendar';
import { normalizeGraphQL, type UserData } from './normalize';
import { USER_QUERY } from './query';

/** GitHub itself gives up on a query after 10 seconds. */
const TIMEOUT_MS = 15_000;
const ENDPOINT = 'https://api.github.com/graphql';

export class UserNotFoundError extends Error {
  override name = 'UserNotFoundError';
}

export class RateLimitError extends Error {
  override name = 'RateLimitError';
}

export class MissingTokenError extends Error {
  override name = 'MissingTokenError';
}

type GraphQLResponse = {
  data?: { user: UserData['user'] | null };
  errors?: { type?: string; message: string }[];
  /** set on REST-style failures such as 401 */
  message?: string;
};

export async function fetchUnwrapped(
  login: string,
  year: number,
  opts: { token?: string; fetchImpl?: typeof fetch } = {},
): Promise<UnwrappedStats> {
  const { token = process.env.GITHUB_TOKEN, fetchImpl = fetch } = opts;
  if (!token) throw new MissingTokenError('GITHUB_TOKEN is not set');

  const answer = fetchImpl(ENDPOINT, {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'github-unwrapped',
    },
    body: JSON.stringify({
      query: USER_QUERY,
      variables: { login, from: `${year}-01-01T00:00:00Z`, to: `${year}-12-31T23:59:59Z` },
    }),
  });
  // Side by side, as neither needs the other. This one never rejects.
  const calendar = fetchCalendar(login, year, fetchImpl);
  const response = await answer;

  const rateLimited = () => new RateLimitError('GitHub rate limit reached, try again later');
  const limited = response.status === 403 || response.status === 429;
  if (limited && response.headers.get('x-ratelimit-remaining') === '0') throw rateLimited();
  // A failing response need not be JSON (a proxy's HTML error page).
  // An OK response that cannot be parsed ends up without `data`, which is rejected below.
  const body = ((await response.json().catch(() => null)) ?? {}) as GraphQLResponse;
  // Too many requests at once is refused with quota to spare.
  if (limited && (response.headers.has('retry-after') || /rate limit/i.test(body.message ?? ''))) throw rateLimited();

  // The GraphQL API can also report an exhausted quota with HTTP 200.
  if (body.errors?.some((e) => e.type === 'RATE_LIMITED')) throw rateLimited();
  // An organization can hide one of its repos from the token; the rest of the answer is good.
  const error = body.errors?.find((e) => !(e.type === 'FORBIDDEN' && body.data?.user));
  if (error?.type === 'NOT_FOUND') throw new UserNotFoundError(`GitHub user "${login}" not found`);
  if (!response.ok || error) {
    throw new Error(error?.message ?? body.message ?? `GitHub request failed (${response.status})`);
  }
  if (!body.data) throw new Error(`Unreadable response from GitHub (${response.status})`);
  if (!body.data.user) throw new UserNotFoundError(`GitHub user "${login}" not found`);
  return normalizeGraphQL({ user: body.data.user }, year, await calendar);
}

/** Real stats only; callers choose `sampleStats` themselves. */
export function getStats(login: string, year: number): Promise<UnwrappedStats> {
  return fetchUnwrapped(login, year);
}
