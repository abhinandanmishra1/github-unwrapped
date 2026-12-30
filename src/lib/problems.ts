// Turns failures into plain words for people and stable codes for the website.

export type Problem = { status: number; code: string; error: string };

/** Headings for pages that could not be made, by the problem's code. */
export const PROBLEM_TITLES: Record<string, string> = {
  invalid_username: 'That is not a GitHub username',
  invalid_year: 'That year is out of range',
  same_person: 'Nobody can fight themselves',
  not_found: 'Nobody by that name',
  rate_limited: 'GitHub needs a breather',
  missing_token: 'This site is not set up yet',
  github_error: 'GitHub did not answer',
  offline: 'The connection dropped',
};

export const BAD_USERNAME = 'GitHub usernames have letters, numbers and single hyphens, up to 39 characters.';

/** Failures that may be over a moment later. */
export const PASSING: readonly string[] = ['rate_limited', 'github_error', 'offline'];

/** Goes by the error's name. Battles look up two people, so their pages add who it was. */
export function describeError(error: unknown): Problem {
  const name = error instanceof Error ? error.name : '';
  if (name === 'UserNotFoundError') return { status: 404, code: 'not_found', error: 'No GitHub user has that name. Check the spelling?' };
  if (name === 'RateLimitError') {
    return { status: 429, code: 'rate_limited', error: 'GitHub needs a breather: too many people are unwrapping at once. Try again in a few minutes.' };
  }
  if (name === 'MissingTokenError') return { status: 503, code: 'missing_token', error: 'This site has no GitHub token yet, so it cannot look anyone up.' };
  console.error(error);
  return { status: 502, code: 'github_error', error: 'GitHub did not answer properly. Try again in a moment.' };
}
