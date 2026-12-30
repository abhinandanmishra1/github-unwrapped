import { describe, expect, it, vi } from 'vitest';
import { UserNotFoundError } from '../lib/github/fetch';
import { sampleStats } from '../lib/sample';
import { describeError } from './responses';
import { getRivals } from './rivals';
import { getCachedStats } from './statsCache';

vi.mock('./statsCache', () => ({ getCachedStats: vi.fn() }));

describe('getRivals', () => {
  it('gives two people two different ninjas, whatever was asked for', async () => {
    vi.mocked(getCachedStats).mockImplementation(async (login, year) => sampleStats(year, login));

    const chosen = await getRivals({ a: 'octo', b: 'ada' }, { year: 2026, fighters: { a: 'volt', b: 'dusk' } });
    expect(chosen.fighters).toEqual({ a: 'volt', b: 'dusk' });
    for (const fighters of [{}, { a: 'volt', b: 'volt' }, { b: 'ember' }, { a: 'nobody' }]) {
      const { a, b } = (await getRivals({ a: 'octo', b: 'ada' }, { year: 2026, fighters })).fighters;
      expect(a).not.toBe(b);
    }
  });

  it('says which of the two is not on GitHub', async () => {
    vi.mocked(getCachedStats).mockImplementation(async (login, year) => {
      if (login === 'ghost-x') throw new UserNotFoundError();
      return sampleStats(year, login);
    });
    const error = await getRivals({ a: 'octo', b: 'ghost-x' }, { year: 2026 }).catch((reason: unknown) => reason);
    expect(describeError(error)).toMatchObject({ status: 404, error: expect.stringContaining('ghost-x') });
  });
});
