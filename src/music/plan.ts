// Turns somebody's video into a score: the tune's sections, and a sound for everything that happens
// on screen. Small and plain, so that it can be sent to a worker, which plays it with compose().
import { duel as fought, type Duel, type Side } from '../lib/battle/duel';
import { FIGHTERS, type FighterId } from '../lib/battle/fighters';
import { FPS } from '../lib/formats';
import type { Subject } from '../lib/order';
import { shinobiProfile } from '../lib/shinobi/profile';
import { missionGrade, RANKS } from '../lib/shinobi/rank';
import type { VillageId } from '../lib/shinobi/villages';
import type { UnwrappedStats } from '../lib/stats/types';
import { shortNames } from '../video/battle/names';
import { allBlows, BATTLE_FRAMES, BEAT as BATTLE_BEAT, FINALE, INTRO, RESULT, ROUNDS } from '../video/battle/timing';
import { seeded } from '../video/random';
import { CUES } from '../video/shinobi/cues';
import { climbFrame, dashFrame, dashLanterns, DASH_LEAP, NAMED, OPENING, stampedMissions, villageWakes } from '../video/shinobi/timing';
import { sceneStart, YEAR_FRAMES } from '../video/timeline';

export type ChordName = 'Em' | 'G' | 'D' | 'C';

/** Everything is timed in seconds from the start. `pan` runs from -1 to 1. */
export type Sound = { at: number; level: number; pan?: number } & (
  /** A village's figure. `lift` moves it up the scale, `rich` doubles it an octave above. */
  | { kind: 'flourish'; motif: VillageId; lift?: number; rich?: boolean }
  /** The hand drum, raised by `lift` semitones. */
  | { kind: 'hand'; lift?: number }
  | { kind: 'don'; size?: number }
  | { kind: 'clash' | 'tap' | 'clapper' | 'sparkle' }
  | { kind: 'whoosh'; length: number }
  | { kind: 'string' | 'bell'; note: number }
  | { kind: 'ohh'; chord: ChordName; length: number }
  | { kind: 'gong'; note: number }
  | { kind: 'element'; village: VillageId }
);

export type Section = {
  /** Beats from the start; a beat is a third of a second. */
  from: number;
  tune: readonly (readonly [note: number, beats: number])[];
  chords: readonly (readonly [ChordName, number])[];
  /** 0 to 1: how hard the drums and strings drive. */
  drive: number;
  /** Ends with a roll into the next section. */
  fill?: boolean;
  /** Nothing but a swell from its first beat to its last, into the biggest hit. */
  build?: boolean;
};

export type MusicPlan = {
  seed: string;
  /** The length of the video, in seconds. */
  length: number;
  /** Semitones from E minor. */
  key: number;
  /** Which of the grooves and string riffs is played. */
  groove: number;
  riff: number;
  /** 0 a low, slack hand drum, 1 a high, tight one. */
  bright: number;
  sections: Section[];
  sounds: Sound[];
  /** The biggest hits: the band draws back for an instant before each. */
  hits: number[];
  /** When the last chord rings out. */
  home: number;
};

const seconds = (frame: number) => frame / FPS;
/** Frames in a beat at 180 beats a minute: every scene of both videos starts on one. */
const BEAT = BATTLE_BEAT;

/** Each village has its own key. */
const KEYS: Record<VillageId, number> = { leaf: 0, sand: 2, mist: -2, cloud: 1, stone: -3 };

const [G4, A4, B4, D5, E5, FS5, G5, A5, B5, C6, D6] = [67, 69, 71, 74, 76, 78, 79, 81, 83, 84, 86];

/** Bars of the tune, by name, so that both videos can be built from the same music. */
const TUNE = {
  opening: [[B4, 2], [D5, 1], [E5, 1], [D5, 3], [B4, 1]],
  steps: [[A4, 2], [B4, 1], [D5, 1]],
  answer: [[B4, 2.5], [A4, 0.5], [G4, 1], [A4, 1], [B4, 1], [D5, 1], [E5, 1]],
  themeA: [[B5, 2.5], [A5, 0.5], [G5, 1], [E5, 3], [D5, 0.5], [E5, 0.5]],
  themeB: [[A5, 1.5], [G5, 0.5], [A5, 1], [D6, 1]],
  high: [[C6, 2], [B5, 1], [A5, 1], [G5, 1.5], [FS5, 0.5], [E5, 1], [D5, 1]],
  rise: [[E5, 2], [G5, 1], [A5, 1]],
  gather: [[G5, 0.5], [A5, 0.5], [B5, 1], [D6, 2]],
  chase: [[E5, 0.5], [D5, 0.5], [E5, 0.5], [G5, 0.5], [E5, 0.5], [G5, 0.5], [A5, 0.5], [G5, 0.5], [A5, 0.5], [B5, 0.5], [A5, 0.5], [B5, 0.5], [D6, 0.5]],
} as const;

/** What makes one person's music sound different from another's with the same events. */
function character(seed: string) {
  const random = seeded(`music:${seed}`);
  return { groove: Math.floor(random() * 4), riff: Math.floor(random() * 4), bright: 0.2 + random() * 0.6 };
}

const GRADE_LEVEL = { D: 0.5, C: 0.6, B: 0.7, A: 0.85, S: 1 } as const;
const PENTATONIC = [64, 67, 69, 71, 74, 76, 79, 81, 83];

/** The ninja's journey: the Shinobi video. */
export function planMusic(stats: UnwrappedStats): MusicPlan {
  const profile = shinobiProfile(stats);
  const { monthly, longestStreak } = stats.derived;
  const seed = stats.login.toLowerCase();
  const motif = profile.home;
  const rank = RANKS.findIndex(({ id }) => id === profile.rank);
  // The higher ranks hear their figure in octaves.
  const rich = rank >= 3;
  const sounds: Sound[] = [];
  const add = (frame: number, sound: Record<string, unknown>) => sounds.push({ at: seconds(frame), ...sound } as Sound);
  const open = CUES.scrollOpen;

  // The leap from the roof, the scroll, and clappers to start the show.
  add(OPENING.leap, { kind: 'hand', level: 0.8, lift: 3 });
  add(OPENING.leap, { kind: 'whoosh', level: 0.8, length: 0.6, pan: -0.4 });
  add(open, { kind: 'don', level: 1 });
  add(open, { kind: 'gong', level: 0.4, note: 40 });
  add(open, { kind: 'flourish', motif, level: 1, rich });
  add(OPENING.year, { kind: 'don', level: 0.85 });
  add(OPENING.year, { kind: 'clapper', level: 0.8 });
  add(OPENING.seal, { kind: 'don', level: 0.8 });
  add(OPENING.seal, { kind: 'tap', level: 1 });
  for (const beat of [8, 10]) add(beat * BEAT, { kind: 'hand', level: 0.7, lift: beat - 8, pan: beat === 8 ? -0.3 : 0.3 });

  // The climb: a string and a bell for each month, higher for a busier one, with the hand drum climbing alongside.
  const busiest = Math.max(...monthly, 1);
  monthly.forEach((count, month) => {
    if (count === 0) return;
    const level = count / busiest;
    const frame = climbFrame((month + 0.5) / 12);
    const note = PENTATONIC[Math.round(level * (PENTATONIC.length - 1))] + 12;
    add(frame, { kind: 'string', level: 0.5 + 0.4 * level, note, pan: 0.4 });
    add(frame, { kind: 'bell', level: 0.3 + 0.5 * level, note, pan: 0.4 });
  });
  const summit = climbFrame(1);
  for (const beat of [20, 22, 24, 26]) add(beat * BEAT, { kind: 'hand', level: 0.6, lift: (beat - 20) / 2, pan: beat % 4 === 0 ? -0.35 : 0.35 });
  add(summit, { kind: 'don', level: 0.95 });
  add(summit, { kind: 'flourish', motif, level: 0.9, rich });

  // A drum, a bell and a clap for each village that lights up; its own figure and the choir for home.
  const map = sceneStart('villages');
  [...villageWakes(profile)].forEach(([id, wake], i) => {
    const home = id === profile.home;
    add(map + wake, { kind: 'don', level: home ? 1 : 0.7 });
    add(map + wake, { kind: 'bell', level: home ? 1 : 0.7, note: [71, 74, 76, 79, 83][i], pan: home ? 0 : i % 2 === 0 ? -0.5 : 0.5 });
    if (!home) return add(map + wake, { kind: 'clapper', level: 0.65 });
    add(map + wake, { kind: 'flourish', motif, level: 1, rich });
    add(map + wake, { kind: 'ohh', level: 1, chord: 'C', length: 1.6 });
  });

  // Each stamp is a blow, harder for a better grade; an S gets the figure too.
  const missions = stampedMissions(stats.repos);
  for (const cue of CUES.missionStamps) {
    const mission = missions.find(({ stamp }) => stamp === cue);
    const grade = mission && missionGrade(mission.repo.contributions);
    const level = grade ? GRADE_LEVEL[grade] : 0.4;
    add(cue, { kind: 'don', level });
    if (!grade) continue;
    add(cue, { kind: 'tap', level });
    add(cue, grade === 'S' ? { kind: 'flourish', motif, level: 0.95, rich } : { kind: 'clapper', level: 0.45 + 0.5 * level });
    [74, 79, 83, 86, 91].slice(0, { D: 1, C: 1, B: 2, A: 3, S: 5 }[grade]).forEach((note, k) => add(cue + k * 1.3, { kind: 'bell', level: 0.4 + 0.4 * level, note, pan: k * 0.2 - 0.4 }));
  }

  // The dash: a tap for every day of the streak, and the hand drum after them, faster and higher.
  dashLanterns(longestStreak.length).forEach((share, i, all) => {
    const near = i / Math.max(all.length - 1, 1);
    add(dashFrame(share), { kind: 'tap', level: 0.5 + 0.5 * near, pan: i % 2 === 0 ? -0.55 : 0.55 });
  });
  const beats = Math.min(2 + Math.floor(longestStreak.length / 6), 6);
  [0.5, 2.5, 4.25, 5.75, 7, 7.75].slice(0, beats).forEach((beat, i) => add(CUES.dashStart + beat * BEAT, { kind: 'hand', level: 0.6 + 0.07 * i, lift: i, pan: i % 2 === 0 ? -0.35 : 0.35 }));
  add(CUES.gather - DASH_LEAP, { kind: 'hand', level: 0.95, lift: 7 });
  add(CUES.gather - DASH_LEAP, { kind: 'whoosh', level: 1, length: 0.45 });

  // Power gathers: the hand drum climbs, closer and closer together, right up to the release.
  add(CUES.gather, { kind: 'bell', level: 0.8, note: 83 });
  [0, 1, 1.75, 2.375, 2.875, 3.25, 3.5, 3.75].forEach((beat, i) => add(CUES.gather + beat * BEAT, { kind: 'hand', level: 0.55 + 0.055 * i, lift: i, pan: i % 2 === 0 ? -0.35 : 0.35 }));
  add(CUES.techniqueRelease - 12, { kind: 'whoosh', level: 0.9, length: 0.42 });

  // The release.
  const release = CUES.techniqueRelease;
  add(release, { kind: 'don', level: 1, size: 0.8 });
  add(release, { kind: 'don', level: 0.9, size: 1.5, pan: 0.4 });
  add(release, { kind: 'gong', level: 0.6, note: 40 });
  add(release, { kind: 'element', level: 1, village: profile.home });
  add(release, { kind: 'sparkle', level: 0.9 });
  add(release, { kind: 'ohh', level: 1.1, chord: 'Em', length: 1.5 });
  add(release + NAMED.move, { kind: 'don', level: 0.9 });
  add(release + NAMED.best, { kind: 'don', level: 0.8 });
  add(release + NAMED.best, { kind: 'flourish', motif, level: 0.85, rich });

  // A jump for each rank earned, each one higher; the rungs still locked are only tapped.
  const ladder = [62, 66, 69, 74, 78, 81, 86];
  CUES.rankClimb.forEach((cue, i) => {
    if (i > rank) return add(cue, { kind: 'tap', level: 0.4 });
    const pan = i % 2 === 0 ? -0.3 : 0.3;
    add(cue, { kind: 'hand', level: 0.65 + 0.05 * i, lift: i * 2, pan });
    add(cue, { kind: 'string', level: 0.7 + 0.04 * i, note: ladder[i], pan });
    add(cue, { kind: 'bell', level: 0.5, note: ladder[i] + 12, pan });
    add(cue, { kind: 'don', level: 0.4 + 0.06 * i, size: 1.6 });
  });
  const stamp = CUES.rankStamp;
  add(stamp, { kind: 'don', level: 1, size: 0.8 });
  add(stamp, { kind: 'don', level: 0.8, size: 1.5, pan: -0.4 });
  add(stamp, { kind: 'gong', level: 0.8, note: 43 });
  add(stamp, { kind: 'flourish', motif, level: 1, lift: 1, rich: true });
  add(stamp, { kind: 'ohh', level: 1.1, chord: 'G', length: 2 });
  [79, 83, 86, 91].slice(0, 1 + Math.ceil(rank / 2)).forEach((note, i) => add(stamp + 4 + i * 4, { kind: 'bell', level: 0.7, note, pan: 0.4 - i * 0.25 }));

  return {
    seed,
    length: seconds(YEAR_FRAMES),
    key: KEYS[profile.home],
    ...character(seed),
    sections: [
      { from: 0, drive: 0.62, fill: true, tune: [...TUNE.opening, ...TUNE.steps], chords: [['Em', 4], ['G', 4], ['D', 4]] },
      { from: 12, drive: 0.8, fill: true, tune: [...TUNE.answer, ...TUNE.high, ...TUNE.rise, [FS5, 1]], chords: [['Em', 4], ['D', 4], ['C', 4], ['D', 4], ['Em', 4], ['D', 1]] },
      { from: 33, drive: 0.95, fill: true, tune: [...TUNE.themeA, ...TUNE.themeB, [B5, 3]], chords: [['Em', 4], ['C', 4], ['D', 4], ['G', 3]] },
      { from: 48, drive: 0.88, fill: true, tune: [...TUNE.high, ...TUNE.themeB, [B5, 3]], chords: [['C', 4], ['D', 4], ['D', 4], ['G', 3]] },
      { from: 63, drive: 1, tune: [...TUNE.chase, [B5, 0.5], [A5, 0.5], [G5, 0.5], [A5, 1]], chords: [['C', 4], ['D', 5]] },
      { from: 72, drive: 1, build: true, tune: TUNE.gather, chords: [['D', 4]] },
      { from: 76, drive: 1, fill: true, tune: TUNE.themeA, chords: [['Em', 4], ['C', 4]] },
      { from: 84, drive: 0.72, tune: [[FS5, 1.2], [A5, 1.4], [B5, 1.4], [D6, 1.2]], chords: [['D', 5.2]] },
    ],
    sounds,
    hits: [open, release, stamp].map(seconds),
    home: seconds(stamp),
  };
}

/** The duel: blades, drums and clappers for every blow of the year. */
export function planBattleMusic({ duel, names, fighters }: { duel: Duel; names: Record<Side, string>; fighters: Record<Side, FighterId> }): MusicPlan {
  const seed = `${names.a}/${names.b}/${fighters.a}/${fighters.b}`.toLowerCase();
  const village = { a: FIGHTERS[fighters.a].village, b: FIGHTERS[fighters.b].village };
  // Fighters of the same element still have a figure each.
  const other: VillageId = village.a === 'leaf' ? 'sand' : 'leaf';
  const motif: Record<Side, VillageId> = { a: village.a, b: village.a === village.b ? other : village.b };
  const side = { a: -0.45, b: 0.45 };
  const lift = { a: 0, b: 3 };
  const champion = duel.winner ?? 'a';
  const sounds: Sound[] = [];
  const add = (frame: number, sound: Record<string, unknown>) => sounds.push({ at: seconds(frame), ...sound } as Sound);

  for (const [who, frame] of [['a', INTRO.landA], ['b', INTRO.landB]] as const) {
    add(frame - 8, { kind: 'whoosh', level: 0.9, length: 0.4, pan: side[who] });
    add(frame, { kind: 'don', level: 0.95, pan: side[who] * 0.5 });
    add(frame, { kind: 'flourish', motif: motif[who], level: 0.95, pan: side[who] });
  }
  add(INTRO.versus, { kind: 'don', level: 1, size: 0.8 });
  add(INTRO.versus, { kind: 'gong', level: 0.6, note: 40 });
  add(INTRO.versus, { kind: 'clash', level: 0.9 });
  add(INTRO.versus, { kind: 'ohh', level: 1, chord: 'D', length: 1.3 });
  // Clappers, closer and closer together: the fight is about to start.
  [8, 9, 9.75, 10.25, 10.625, 11, 11.25, 11.5].forEach((beat, i) => add(beat * BEAT, { kind: 'clapper', level: 0.6 + 0.05 * i, pan: i % 2 === 0 ? -0.2 : 0.2 }));

  for (const { frame, kind, by } of allBlows(duel)) {
    const pan = by ? side[by] : 0;
    if (kind === 'clash') {
      add(frame, { kind: 'clash', level: 0.75, pan: pan * 0.5 });
      add(frame, { kind: 'don', level: 0.55 });
      continue;
    }
    const winner = by ?? 'a';
    const big = kind === 'ultimate';
    add(frame - 7, { kind: 'whoosh', level: big ? 1 : 0.7, length: 0.36, pan });
    add(frame, { kind: 'don', level: big ? 1 : 0.85 });
    add(frame, big ? { kind: 'flourish', motif: motif[winner], level: 0.95, pan } : { kind: 'clapper', level: 0.8, pan });
    if (big) {
      add(frame, { kind: 'don', level: 0.8, size: 1.5, pan: -pan });
      add(frame, { kind: 'clash', level: 0.6, pan });
      add(frame, { kind: 'element', level: 0.4, village: village[winner] });
    }
  }

  // Both gather their power, drum answering drum, faster and faster.
  [0, 1, 1.75, 2.5, 3, 3.5, 3.875, 4.25, 4.5, 4.75].forEach((beat, i) => {
    const who = i % 2 === 0 ? 'a' : 'b';
    add(FINALE.from + beat * BEAT, { kind: 'hand', level: 0.6 + 0.04 * i, lift: lift[who] + Math.floor(i / 2), pan: side[who] });
  });
  add(FINALE.release - 12, { kind: 'whoosh', level: 1, length: 0.4 });
  add(FINALE.release, { kind: 'don', level: 1, size: 0.8 });
  add(FINALE.release, { kind: 'don', level: 0.9, size: 1.5, pan: 0.4 });
  add(FINALE.release, { kind: 'gong', level: 0.6, note: 40 });
  add(FINALE.release, { kind: 'element', level: 1, village: village[champion] });
  add(FINALE.release, { kind: 'sparkle', level: 0.9 });
  add(FINALE.release, { kind: 'ohh', level: 1.1, chord: 'Em', length: 1.6 });
  add(FINALE.name, { kind: 'don', level: 0.9 });
  for (const beat of [69, 71, 73]) add(beat * BEAT, { kind: 'hand', level: 0.65, lift: beat - 69 });

  add(RESULT.from, { kind: 'don', level: 0.7 });
  for (let row = 0; row < 5; row++) {
    add(RESULT.rows + row * RESULT.rowGap, { kind: 'tap', level: 0.9, pan: row % 2 === 0 ? -0.3 : 0.3 });
    add(RESULT.rows + row * RESULT.rowGap, { kind: 'string', level: 0.75, note: [62, 66, 69, 74, 78][row], pan: 0.2 });
  }
  add(RESULT.winner, { kind: 'don', level: 1 });
  add(RESULT.winner, { kind: 'flourish', motif: motif[champion], level: 1, rich: true });
  const home = 84 * BEAT;
  add(home, { kind: 'don', level: 1, size: 0.8 });
  add(home, { kind: 'gong', level: 0.8, note: 43 });
  add(home, { kind: 'ohh', level: 1.1, chord: 'G', length: 1.8 });
  add(home, { kind: 'flourish', motif: motif[champion], level: 0.9, lift: 1, rich: true });

  return {
    seed,
    length: seconds(BATTLE_FRAMES),
    key: KEYS[village[champion]],
    ...character(seed),
    sections: [
      { from: 0, drive: 0.7, fill: true, tune: [...TUNE.opening, ...TUNE.steps], chords: [['Em', 4], ['G', 4], ['D', 4]] },
      { from: ROUNDS.from / BEAT, drive: 0.88, tune: [...TUNE.themeA, ...TUNE.themeB, [B5, 4]], chords: [['Em', 4], ['C', 4], ['D', 4], ['G', 4]] },
      { from: 28, drive: 0.92, fill: true, tune: [...TUNE.high, ...TUNE.rise, [B5, 2], [A5, 1], [FS5, 1]], chords: [['C', 4], ['D', 4], ['Em', 4], ['D', 4]] },
      { from: 44, drive: 1, fill: true, tune: [...TUNE.themeA, ...TUNE.themeB, [B5, 2], [D6, 2]], chords: [['Em', 4], ['C', 4], ['D', 4], ['G', 4]] },
      { from: 60, drive: 1, build: true, tune: [[E5, 1], ...TUNE.gather], chords: [['D', 5]] },
      { from: 65, drive: 1, fill: true, tune: [...TUNE.rise, [B5, 2], [A5, 1], [G5, 1], [FS5, 2]], chords: [['Em', 4], ['C', 4], ['D', 2]] },
      { from: 75, drive: 0.75, tune: [[E5, 1], [G5, 1], [A5, 2], [B5, 2], [A5, 1], [FS5, 2]], chords: [['Em', 4], ['D', 5]] },
    ],
    sounds,
    hits: [INTRO.versus, FINALE.release, home].map(seconds),
    home: seconds(home),
  };
}

/** The score for whatever is being filmed. */
export function planFor(subject: Subject): MusicPlan {
  if ('stats' in subject) return planMusic(subject.stats);
  const { a, b, fighters } = subject;
  return planBattleMusic({ duel: fought(a, b), names: shortNames(a, b), fighters });
}
