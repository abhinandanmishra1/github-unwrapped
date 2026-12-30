import { describe, expect, it } from 'vitest';
import { seeded } from './random';

const firstThree = (seed: string) => {
  const next = seeded(seed);
  return [next(), next(), next()];
};

describe('seeded', () => {
  it('gives the same sequence for the same seed', () => {
    expect(firstThree('octocat')).toEqual(firstThree('octocat'));
  });

  it('gives a different sequence for a different seed', () => {
    expect(firstThree('octocat')).not.toEqual(firstThree('torvalds'));
  });

  it('stays in [0, 1)', () => {
    for (const value of [...firstThree('octocat'), ...firstThree('torvalds'), ...firstThree('')]) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});
