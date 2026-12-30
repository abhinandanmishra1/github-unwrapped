import { describe, expect, it } from 'vitest';
import { parseCliArgs } from './render';

const now = new Date('2026-12-30T00:00:00Z');
const parse = (...args: string[]) => parseCliArgs(args, now);

describe('parseCliArgs', () => {
  it('defaults to every format of the 2026 video in out/', () => {
    expect(parse('--user', 'https://github.com/Octo')).toEqual({
      user: 'Octo',
      vs: undefined,
      fighters: {},
      year: 2026,
      formats: ['story', 'square', 'portrait', 'landscape'],
      muted: false,
      sample: false,
      out: 'out/',
    });
  });

  it('reads every option', () => {
    const args = ['--user', '@octo', '--year', '2024', '--format', 'square'];
    expect(parse(...args, '--mute', '--sample', '--out', 'videos')).toEqual({
      user: 'octo',
      vs: undefined,
      fighters: {},
      year: 2024,
      formats: ['square'],
      muted: true,
      sample: true,
      out: 'videos',
    });
  });

  it('reads a battle', () => {
    expect(parse('--user', 'octo', '--vs', '@ada', '--fighters', 'volt,dusk')).toMatchObject({ user: 'octo', vs: 'ada', fighters: { a: 'volt', b: 'dusk' } });
  });

  it('needs no user for sample data', () => {
    expect(parse('--sample').user).toBeUndefined();
  });

  it.each([
    [[], /--user/],
    [['--user', 'not a name'], /username/],
    [['--user', 'octo', '--format', 'banner'], /format "banner"/],
    [['--user', 'octo', '--year', '2007'], /year "2007"/],
    [['--user', 'octo', '--year', '2027'], /year "2027"/],
    [['--user', 'octo', '--year', '2026.5'], /year "2026.5"/],
    [['--user', 'octo', '--vs', 'Octo'], /two different people/],
    [['--sample', '--vs', 'ada'], /two different people/],
    [['--user', 'octo', '--vs', 'ada', '--fighters', 'volt,volt'], /two different fighters/],
    [['--user', 'octo', '--colour', 'red'], /--colour/],
  ])('rejects %j', (args, message) => {
    expect(() => parse(...args)).toThrow(message);
  });
});
