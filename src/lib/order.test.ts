import { describe, expect, it } from 'vitest';
import { battleOrder, soloOrder } from './order';
import { sampleRival, sampleStats } from './sample';

const stats = sampleStats(2026, 'Octo');
const fighters = { a: 'ember', b: 'tide' } as const;

describe('orders', () => {
  it('name the person, the year and what is special about the video', () => {
    expect(soloOrder({ ...stats, isSample: false }, { muted: false }).slug).toBe('octo-2026');
    expect(soloOrder(stats, { muted: true }).slug).toBe('octo-2026-muted-sample');
    expect(battleOrder(stats, sampleRival(2026, 'Ada'), { fighters, muted: false }).slug).toBe('octo-vs-ada-2026-battle-ember-tide-sample');
  });

  it('are signed by their numbers', () => {
    const { signature } = soloOrder(stats, { muted: false });
    expect(soloOrder(structuredClone(stats), { muted: true }).signature).toBe(signature);
    expect(soloOrder({ ...stats, followers: stats.followers + 1 }, { muted: false }).signature).not.toBe(signature);
  });
});
