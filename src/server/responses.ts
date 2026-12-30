// Turns failures into plain words for people and stable codes for the website.

export type Problem = { status: number; code: string; error: string };

/**
 * Goes by the error's name, not its class: Next.js bundles pages and API routes apart, so an error
 * that comes out of the shared stats cache may be an instance of the other bundle's class.
 */
export function describeError(error: unknown): Problem {
  const name = error instanceof Error ? error.name : '';
  // Battles look up two people, so their errors say which one it was.
  const { login } = (error ?? {}) as { login?: string };
  if (name === 'UserNotFoundError') {
    return { status: 404, code: 'not_found', error: `No GitHub user ${login ? `is called ${login}` : 'has that name'}. Check the spelling?` };
  }
  if (name === 'RateLimitError') {
    return { status: 429, code: 'rate_limited', error: 'GitHub needs a breather: too many people are unwrapping at once. Try again in a few minutes.' };
  }
  if (name === 'MissingTokenError') {
    return { status: 503, code: 'missing_token', error: 'This server has no GitHub token yet, so it cannot look anyone up.' };
  }
  console.error(error);
  return { status: 502, code: 'github_error', error: 'GitHub did not answer properly. Try again in a moment.' };
}

export function failure(status: number, code: string, error: string): Response {
  return Response.json({ error, code }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function failureFrom(error: unknown): Response {
  const problem = describeError(error);
  return failure(problem.status, problem.code, problem.error);
}
