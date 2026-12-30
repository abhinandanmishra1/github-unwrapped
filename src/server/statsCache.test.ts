import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleStats } from '../lib/sample';
import { createStatsCache } from './statsCache';

const HOUR = 3_600_000;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('createStatsCache', () => {
  it('fetches once within the hour and again after it', async () => {
    const fetcher = vi.fn(async (login: string, year: number) => sampleStats(year, login));
    const get = createStatsCache(fetcher);
    const first = await get('octo', 2026);
    vi.advanceTimersByTime(HOUR - 1);
    expect(await get('octo', 2026)).toBe(first);
    expect(fetcher).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2);
    await get('octo', 2026);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('keeps years apart but not the case of a login', async () => {
    const fetcher = vi.fn(async (login: string, year: number) => sampleStats(year, login));
    const get = createStatsCache(fetcher);
    await get('Octo', 2026);
    await get('octo', 2026);
    await get('octo', 2025);
    expect(fetcher.mock.calls).toEqual([['Octo', 2026], ['octo', 2025]]);
  });

  it('shares one request between callers who ask at the same time', async () => {
    const fetcher = vi.fn(async (login: string, year: number) => sampleStats(year, login));
    const get = createStatsCache(fetcher);
    const [a, b] = await Promise.all([get('octo', 2026), get('octo', 2026)]);
    expect(a).toBe(b);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('does not remember a failure', async () => {
    const fetcher = vi.fn(async (login: string, year: number) => sampleStats(year, login)).mockRejectedValueOnce(new Error('down'));
    const get = createStatsCache(fetcher);
    await expect(get('octo', 2026)).rejects.toThrow('down');
    await expect(get('octo', 2026)).resolves.toMatchObject({ login: 'octo' });
  });

  it('drops the oldest entry when full', async () => {
    const fetcher = vi.fn(async (login: string, year: number) => sampleStats(year, login));
    const get = createStatsCache(fetcher, 2);
    for (const login of ['a', 'b', 'c', 'c', 'b']) await get(login, 2026);
    expect(fetcher).toHaveBeenCalledTimes(3);
    await get('a', 2026);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it('gives sample stats without fetching', async () => {
    const fetcher = vi.fn();
    const stats = await createStatsCache(fetcher)('octo', 2025, { sample: true });
    expect(stats).toMatchObject({ login: 'octo', year: 2025, isSample: true });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
