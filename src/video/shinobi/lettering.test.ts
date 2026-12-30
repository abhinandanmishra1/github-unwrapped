import { describe, expect, it } from 'vitest';
import { languagesTitle, lineSize, sharePercent } from './lettering';

describe('lineSize', () => {
  it('uses the full size for a short name and shrinks a long one', () => {
    expect(lineSize('Octo', 700, 130)).toBe(130);
    expect(lineSize('A remarkably long name', 700, 130)).toBeLessThan(90);
  });

  it('allows for wide letters and full-width characters', () => {
    expect(lineSize('WWWWWWWWWW', 700, 130)).toBeLessThan(lineSize('illiillii.', 700, 130));
    expect(lineSize('山田太郎山田太郎', 700, 130) * 8).toBeLessThanOrEqual(700);
  });

  it('never goes below the minimum, and copes with an empty line', () => {
    expect(lineSize('W'.repeat(60), 700, 130, 48)).toBe(48);
    expect(lineSize('', 700, 130)).toBe(130);
  });
});

describe('sharePercent', () => {
  it('rounds, and never calls a small share nothing', () => {
    expect(sharePercent(0.463)).toBe('46%');
    expect(sharePercent(1)).toBe('100%');
    expect(sharePercent(0.002)).toBe('<1%');
  });
});

describe('languagesTitle', () => {
  it('counts the languages on the map', () => {
    expect([0, 1, 2, 4, 5].map(languagesTitle)).toEqual([
      'Your languages are still ahead',
      'Your code speaks one language',
      'Your code speaks two languages',
      'Your code speaks four languages',
      'Your top five languages',
    ]);
  });
});
