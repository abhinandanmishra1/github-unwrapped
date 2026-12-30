import { describe, expect, it, vi } from 'vitest';
import { UserNotFoundError } from '../github/fetch';
import { sampleStats } from '../sample';
import { getRivals } from './rivals';

const find = async (login: string, year: number) => ({ ...sampleStats(year, login), isSample: false });

describe('getRivals', () => {
  it('gives two people two different ninjas, whatever was asked for', async () => {
    const chosen = await getRivals(find, { a: 'octo', b: 'ada' }, { year: 2026, fighters: { a: 'volt', b: 'dusk' } });
    expect(chosen.fighters).toEqual({ a: 'volt', b: 'dusk' });
    for (const fighters of [{}, { a: 'volt', b: 'volt' }, { b: 'ember' }, { a: 'nobody' }]) {
      const { a, b } = (await getRivals(find, { a: 'octo', b: 'ada' }, { year: 2026, fighters })).fighters;
      expect(a).not.toBe(b);
    }
  });

  it('says which of the two is not on GitHub', async () => {
    const missing = async (login: string, year: number) => {
      if (login === 'ghost-x') throw new UserNotFoundError();
      return find(login, year);
    };
    await expect(getRivals(missing, { a: 'octo', b: 'ghost-x' }, { year: 2026 })).rejects.toMatchObject({ name: 'UserNotFoundError', login: 'ghost-x' });
  });

  it('looks nobody up for made-up data', async () => {
    const nobody = vi.fn();
    const { a, b } = await getRivals(nobody, { a: 'octo', b: 'ada' }, { year: 2026, sample: true });
    expect(nobody).not.toHaveBeenCalled();
    expect([a.isSample, b.isSample]).toEqual([true, true]);
  });
});
