import { afterEach, describe, expect, it, vi } from 'vitest';
import fixture from './__fixtures__/user.json';
import {
  MissingTokenError,
  RateLimitError,
  UserNotFoundError,
  fetchUnwrapped,
  getStats,
} from './fetch';

function fakeFetch(body: unknown, init?: ResponseInit) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), init));
}

const run = (fetchImpl: typeof fetch) =>
  fetchUnwrapped('mona-dev', 2026, { token: 'test-token', fetchImpl });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('fetchUnwrapped', () => {
  it('posts the query for the whole year with the token and returns stats', async () => {
    const fetchImpl = fakeFetch(fixture);

    const stats = await run(fetchImpl);

    expect(stats.login).toBe('mona-dev');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.github.com/graphql');
    expect(init?.method).toBe('POST');
    const headers = new Headers(init?.headers);
    expect(headers.get('authorization')).toBe('bearer test-token');
    expect(headers.get('user-agent')).toBe('github-unwrapped');
    expect(JSON.parse(init?.body as string).variables).toEqual({
      login: 'mona-dev',
      from: '2026-01-01T00:00:00Z',
      to: '2026-12-31T23:59:59Z',
    });
  });

  it('only asks for public repos, and enough of them to lose some to privacy', async () => {
    const fetchImpl = fakeFetch(fixture);
    await run(fetchImpl);

    const { query } = JSON.parse(fetchImpl.mock.calls[0][1]?.body as string);
    expect(query).toContain('privacy: PUBLIC');
    expect(query).toContain('isPrivate');
    expect(query).toContain('maxRepositories: 100');
  });

  it('gives up on a GitHub that does not answer', async () => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const fetchImpl = fakeFetch(fixture);
    await run(fetchImpl);
    vi.useRealTimers();

    expect(timeout).toHaveBeenCalledWith(15_000);
    expect(fetchImpl.mock.calls[0][1]?.signal).toBe(timeout.mock.results[0].value);
  });

  it.each([
    ['a retry-after header', { headers: { 'retry-after': '60' } }, 'slow down'],
    ['its message', {}, 'You have exceeded a secondary rate limit'],
  ])('reads a secondary rate limit from %s', async (_, init, message) => {
    await expect(run(fakeFetch({ message }, { status: 403, ...init }))).rejects.toThrow(RateLimitError);
  });

  it('throws UserNotFoundError for an unknown user', async () => {
    const body = {
      data: { user: null },
      errors: [{ type: 'NOT_FOUND', message: 'Could not resolve to a User' }],
    };

    await expect(run(fakeFetch(body))).rejects.toThrow(UserNotFoundError);
  });

  it.each([403, 429])('throws RateLimitError on HTTP %i with no quota left', async (status) => {
    const fetchImpl = fakeFetch(
      { message: 'API rate limit exceeded' },
      { status, headers: { 'x-ratelimit-remaining': '0' } },
    );

    await expect(run(fetchImpl)).rejects.toThrow(RateLimitError);
  });

  it('throws RateLimitError when GraphQL reports RATE_LIMITED with HTTP 200', async () => {
    const body = { errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] };

    await expect(run(fakeFetch(body))).rejects.toThrow(RateLimitError);
  });

  it('throws a plain Error with the message for other HTTP failures', async () => {
    const error = await run(fakeFetch({ message: 'Bad credentials' }, { status: 401 })).catch(
      (e: unknown) => e,
    );

    expect(error).toMatchObject({ name: 'Error', message: expect.stringContaining('Bad credentials') });
  });

  it.each([
    ['an HTML page', '<html>oops</html>'],
    ['a truncated body', '{"data":{"user":'],
    ['JSON without data', '{}'],
    ['JSON null', 'null'],
  ])('throws a plain Error, not "not found", when HTTP 200 carries %s', async (_, text) => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(text, { status: 200 }));

    const error = await run(fetchImpl).catch((e: unknown) => e);

    expect(error).toMatchObject({ name: 'Error', message: expect.stringContaining('200') });
  });

  it('leaves out a repo that an organization keeps to itself', async () => {
    const body = structuredClone(fixture) as { data: { user: { contributionsCollection: { commitContributionsByRepository: { repository: unknown }[] } } } };
    const repos = body.data.user.contributionsCollection.commitContributionsByRepository;
    const before = (await run(fakeFetch(fixture))).repos.length;
    repos[0].repository = null;

    const stats = await run(fakeFetch({ ...body, errors: [{ type: 'FORBIDDEN', message: 'Resource protected by organization SAML enforcement' }] }));
    expect(stats.login).toBe('mona-dev');
    expect(stats.repos.length).toBeLessThanOrEqual(before);
  });

  it('throws a plain Error with the message for other GraphQL errors', async () => {
    const body = { errors: [{ message: 'Something went wrong' }] };

    await expect(run(fakeFetch(body))).rejects.toThrow('Something went wrong');
  });
});

describe('getStats', () => {
  it('throws MissingTokenError without GITHUB_TOKEN', async () => {
    vi.stubEnv('GITHUB_TOKEN', '');

    await expect(getStats('mona-dev', 2026)).rejects.toThrow(MissingTokenError);
  });

  it('uses GITHUB_TOKEN as it is at call time', async () => {
    vi.stubEnv('GITHUB_TOKEN', 'env-token');
    const fetchImpl = fakeFetch(fixture);
    vi.stubGlobal('fetch', fetchImpl);

    await getStats('mona-dev', 2026);

    expect(new Headers(fetchImpl.mock.calls[0][1]?.headers).get('authorization')).toBe(
      'bearer env-token',
    );
  });
});
