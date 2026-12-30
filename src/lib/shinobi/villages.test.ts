import { describe, expect, it } from 'vitest';
import { villageByHash, villageForLanguage, VILLAGES, type VillageId } from './villages';

const TABLE: Record<VillageId, string[]> = {
  leaf: ['JavaScript', 'TypeScript', 'Ruby', 'PHP'],
  sand: ['Python', 'Jupyter Notebook', 'R', 'Julia', 'Lua'],
  mist: ['Go', 'Dart', 'Swift', 'Kotlin', 'Elixir'],
  cloud: ['C++', 'C#', 'Zig', 'Scala', 'Haskell', 'Shell', 'CSS', 'SCSS', 'HTML'],
  stone: ['Rust', 'C', 'Java', 'Assembly'],
};

describe('VILLAGES', () => {
  it('lists the five villages of the spec', () => {
    const rows = Object.values(VILLAGES).map((v) => [v.id, v.name, v.element, v.kanji, v.kage, v.technique]);
    expect(rows).toEqual([
      ['leaf', 'Hidden Leaf', 'Fire', '火', 'Hokage', 'Fire Style: Merge Inferno'],
      ['sand', 'Hidden Sand', 'Wind', '風', 'Kazekage', 'Wind Style: Spiral Refactor'],
      ['mist', 'Hidden Mist', 'Water', '水', 'Mizukage', 'Water Style: Pull Request Dragon'],
      ['cloud', 'Hidden Cloud', 'Lightning', '雷', 'Raikage', 'Lightning Style: Thousand Pushes'],
      ['stone', 'Hidden Stone', 'Earth', '土', 'Tsuchikage', 'Earth Style: Monolith Wall'],
    ]);
  });

  it('gives each village its own colours', () => {
    const colors = Object.values(VILLAGES).flatMap((v) => [v.colors.primary, v.colors.glow, v.colors.deep]);
    for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(new Set(colors).size).toBe(colors.length);
  });
});

describe('villageForLanguage', () => {
  for (const [village, languages] of Object.entries(TABLE)) {
    it(`maps the ${village} languages`, () => {
      for (const language of languages) expect(villageForLanguage(language)).toBe(village);
    });
  }

  it('gives an unknown language the same village every time', () => {
    for (const name of ['COBOL', 'Nix', 'constructor', '']) {
      const village = villageForLanguage(name);
      expect(Object.keys(VILLAGES)).toContain(village);
      expect(villageForLanguage(name)).toBe(village);
      expect(villageByHash(name)).toBe(village);
    }
  });

  it('spreads unknown names over more than one village', () => {
    const names = ['COBOL', 'Nix', 'Fortran', 'Erlang', 'OCaml', 'Perl', 'Crystal', 'Nim'];
    expect(new Set(names.map(villageForLanguage)).size).toBeGreaterThan(1);
  });
});
