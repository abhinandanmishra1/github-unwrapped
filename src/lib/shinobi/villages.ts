export type VillageId = 'leaf' | 'sand' | 'mist' | 'cloud' | 'stone';

export type Village = {
  id: VillageId;
  name: string;
  element: string;
  kanji: string;
  /** Title of the village's leader. */
  kage: string;
  technique: string;
  colors: { primary: string; glow: string; deep: string };
};

export const VILLAGES: Record<VillageId, Village> = {
  leaf: {
    id: 'leaf',
    name: 'Hidden Leaf',
    element: 'Fire',
    kanji: '火',
    kage: 'Hokage',
    technique: 'Fire Style: Merge Inferno',
    colors: { primary: '#ff6a2b', glow: '#ffc247', deep: '#7a1c08' },
  },
  sand: {
    id: 'sand',
    name: 'Hidden Sand',
    element: 'Wind',
    kanji: '風',
    kage: 'Kazekage',
    technique: 'Wind Style: Spiral Refactor',
    colors: { primary: '#3ddc97', glow: '#b8ffd9', deep: '#0b4f3a' },
  },
  mist: {
    id: 'mist',
    name: 'Hidden Mist',
    element: 'Water',
    kanji: '水',
    kage: 'Mizukage',
    technique: 'Water Style: Pull Request Dragon',
    colors: { primary: '#2f9bff', glow: '#8fe3ff', deep: '#0a2a6b' },
  },
  cloud: {
    id: 'cloud',
    name: 'Hidden Cloud',
    element: 'Lightning',
    kanji: '雷',
    kage: 'Raikage',
    technique: 'Lightning Style: Thousand Pushes',
    colors: { primary: '#b47cff', glow: '#e6d4ff', deep: '#32146b' },
  },
  stone: {
    id: 'stone',
    name: 'Hidden Stone',
    element: 'Earth',
    kanji: '土',
    kage: 'Tsuchikage',
    technique: 'Earth Style: Monolith Wall',
    colors: { primary: '#d9a441', glow: '#ffe3a3', deep: '#553312' },
  },
};

const LANGUAGES: Record<VillageId, string[]> = {
  leaf: ['JavaScript', 'TypeScript', 'Ruby', 'PHP'],
  sand: ['Python', 'Jupyter Notebook', 'R', 'Julia', 'Lua'],
  mist: ['Go', 'Dart', 'Swift', 'Kotlin', 'Elixir'],
  cloud: ['C++', 'C#', 'Zig', 'Scala', 'Haskell', 'Shell', 'CSS', 'SCSS', 'HTML'],
  stone: ['Rust', 'C', 'Java', 'Assembly'],
};

export const VILLAGE_IDS = Object.keys(VILLAGES) as VillageId[];

const BY_LANGUAGE = new Map(
  VILLAGE_IDS.flatMap((id) => LANGUAGES[id].map((language) => [language, id] as const)),
);

/** A village picked by the FNV-1a hash of `text`: the same text always gives the same one. */
export function villageByHash(text: string): VillageId {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return VILLAGE_IDS[(hash >>> 0) % VILLAGE_IDS.length];
}

export function villageForLanguage(name: string): VillageId {
  return BY_LANGUAGE.get(name) ?? villageByHash(name);
}
