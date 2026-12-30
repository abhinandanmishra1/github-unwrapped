import { afterEach, describe, expect, it, vi } from 'vitest';
import { MissingTokenError, RateLimitError, UserNotFoundError } from './github/fetch';
import { describeError, PROBLEM_TITLES } from './problems';

afterEach(() => vi.restoreAllMocks());

describe('describeError', () => {
  it.each([
    [new UserNotFoundError('x'), 404, 'not_found'],
    [new RateLimitError('x'), 429, 'rate_limited'],
    [new MissingTokenError('x'), 503, 'missing_token'],
  ])('%s is %i %s', (error, status, code) => {
    expect(describeError(error)).toMatchObject({ status, code });
    expect(PROBLEM_TITLES).toHaveProperty(code);
  });

  it('keeps the details of anything unexpected out of the answer', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const problem = describeError(new Error('Bad credentials for ghp_secret'));
    expect(problem).toMatchObject({ status: 502, code: 'github_error' });
    expect(problem.error).not.toContain('ghp_secret');
    expect(log).toHaveBeenCalled();
  });
});
