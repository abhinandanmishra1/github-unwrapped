import { afterEach, describe, expect, it, vi } from 'vitest';
import { MissingTokenError, RateLimitError, UserNotFoundError } from '../lib/github/fetch';
import { describeError, failure } from './responses';

afterEach(() => vi.restoreAllMocks());

describe('describeError', () => {
  it.each([
    [new UserNotFoundError('x'), 404, 'not_found'],
    [new RateLimitError('x'), 429, 'rate_limited'],
    [new MissingTokenError('x'), 503, 'missing_token'],
  ])('%s is %i %s', (error, status, code) => {
    expect(describeError(error)).toMatchObject({ status, code });
  });

  it("knows an error from another bundle's copy of the class", () => {
    class UserNotFoundError extends Error {
      override name = 'UserNotFoundError';
    }
    expect(describeError(new UserNotFoundError('x'))).toMatchObject({ code: 'not_found' });
  });

  it('keeps the details of anything unexpected on the server', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const problem = describeError(new Error('Bad credentials for ghp_secret'));
    expect(problem).toMatchObject({ status: 502, code: 'github_error' });
    expect(problem.error).not.toContain('ghp_secret');
    expect(log).toHaveBeenCalled();
  });
});

describe('failure', () => {
  it('is JSON with an error and a code', async () => {
    const response = failure(400, 'invalid_year', 'Pick a year');
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Pick a year', code: 'invalid_year' });
  });
});
