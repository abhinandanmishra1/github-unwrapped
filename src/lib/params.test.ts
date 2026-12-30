import { describe, expect, it } from 'vitest';
import { DEFAULT_YEAR, parseYear, yearsFor } from './params';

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
