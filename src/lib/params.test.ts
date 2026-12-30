import { describe, expect, it } from 'vitest';
import { DEFAULT_YEAR, parseRenderRequest, parseYear, yearsFor } from './params';

const now = new Date('2026-12-30T12:00:00Z');

describe('parseYear', () => {
  it('defaults to 2026', () => {
    expect(parseYear(null, now)).toBe(2026);
    expect(parseYear('', now)).toBe(2026);
    expect(DEFAULT_YEAR).toBe(2026);
  });

  it('never defaults to a year that has not begun', () => {
    expect(parseYear(null, new Date('2025-06-01T00:00:00Z'))).toBe(2025);
  });

  it('accepts 2008 to the current year', () => {
    for (const year of [2008, 2024, 2026]) expect(parseYear(String(year), now)).toBe(year);
  });

  it.each(['2030', '2027', '2007', '2005', '2024.5', '20x4', '-2024', '1e3', '0x7e8', ' '])('rejects %j', (raw) => {
    expect(parseYear(raw, now)).toEqual({ error: expect.stringContaining('2008') });
  });
});

describe('yearsFor', () => {
  const mona = { activeYears: [2026, 2025, 2023, 2020] };
  const ada = { activeYears: [2025, 2023, 2019] };

  it('offers only the years somebody was active in, and the one on show', () => {
    expect(yearsFor([mona], 2026, now)).toEqual([2026, 2025, 2023, 2020]);
    expect(yearsFor([mona], 2009, now)).toEqual([2026, 2025, 2023, 2020, 2009]);
  });

  it('offers a battle the years both were there for', () => {
    expect(yearsFor([mona, ada], 2025, now)).toEqual([2025, 2023]);
    expect(yearsFor([{ activeYears: [2026] }, { activeYears: [2012] }], 2026, now)).toEqual([2026, 2012]);
  });

  it('offers every year for made-up data', () => {
    expect(yearsFor([{ activeYears: [] }], 2026, now)).toHaveLength(19);
  });
});

describe('parseRenderRequest', () => {
  const body = { username: '@Octo', year: 2024, format: 'story' };

  it('fills in the sound', () => {
    expect(parseRenderRequest(body, now)).toEqual({ login: 'Octo', year: 2024, format: 'story', muted: false, sample: false });
  });

  it('reads every field', () => {
    expect(parseRenderRequest({ ...body, muted: true, sample: true }, now)).toMatchObject({ muted: true, sample: true });
  });

  it('reads a battle, with or without fighters', () => {
    const battle = { ...body, opponent: 'https://github.com/ada' };
    expect(parseRenderRequest(battle, now)).toEqual({ logins: { a: 'Octo', b: 'ada' }, fighters: {}, year: 2024, format: 'story', muted: false, sample: false });
    expect(parseRenderRequest({ ...battle, muted: true, fighters: { a: 'volt', b: 'dusk' } }, now)).toMatchObject({ fighters: { a: 'volt', b: 'dusk' }, muted: true });
  });

  it.each([
    [null, 'invalid_request'],
    [{ ...body, opponent: 'no one' }, 'invalid_username'],
    [{ ...body, opponent: 'octo' }, 'same_person'],
    [{ ...body, opponent: 'ada', fighters: { a: 'goku' } }, 'invalid_fighter'],
    [{ ...body, opponent: 'ada', fighters: { a: 'volt', b: 'volt' } }, 'invalid_fighter'],
    ['octo', 'invalid_request'],
    [{ ...body, username: 'not a name' }, 'invalid_username'],
    [{ ...body, username: 7 }, 'invalid_username'],
    [{ ...body, year: 2031 }, 'invalid_year'],
    [{ ...body, year: {} }, 'invalid_year'],
    [{ ...body, format: 'banner' }, 'invalid_format'],
    [{ ...body, format: undefined }, 'invalid_format'],
    [{ ...body, muted: 'yes' }, 'invalid_request'],
  ])('rejects %j as %s', (input, code) => {
    expect(parseRenderRequest(input, now)).toEqual({ error: expect.any(String), code });
  });
});
