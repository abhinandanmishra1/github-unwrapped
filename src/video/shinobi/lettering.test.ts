import { describe, expect, it } from 'vitest';
import { languageList, lineSize, sharePercent, villagesTitle } from './lettering';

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

describe('languageList', () => {
  it('names up to the limit and counts the rest', () => {
    expect(languageList(['Go'], 2)).toBe('Go');
    expect(languageList(['C++', 'Zig', 'CSS'], 3)).toBe('C++, Zig, CSS');
    expect(languageList(['C++', 'Zig', 'CSS', 'HTML'], 2)).toBe('C++, Zig +2');
    expect(languageList([], 2)).toBe('');
  });
});

describe('villagesTitle', () => {
  it('counts the villages that really hold code', () => {
    expect([0, 1, 2, 5].map(villagesTitle)).toEqual([
      'Five villages, one of them home',
      'One village holds your code',
      'Two villages hold your code',
      'Five villages hold your code',
    ]);
  });
});
