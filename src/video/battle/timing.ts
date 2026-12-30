// When things happen in a battle, in frames. The scenes draw to these and the music is composed to
// them. A beat is 10 frames: 180 beats a minute.
import type { Duel, Round } from '../../lib/battle/duel';

export const BEAT = 10;

export const INTRO = { landA: 2 * BEAT, landB: 4 * BEAT, versus: 6 * BEAT };
export const ROUNDS = { from: 12 * BEAT, length: 4 * BEAT };
/** Both gather their power from the first frame to the release, louder and brighter all the way. */
export const FINALE = { from: 60 * BEAT, release: 65 * BEAT, name: 66 * BEAT };
export const RESULT = { from: 75 * BEAT, winner: 77 * BEAT, rows: 79 * BEAT, rowGap: BEAT };

/** The whole battle: 30 seconds. */
export const BATTLE_FRAMES = 90 * BEAT;

export type Blow = { /** Frames from the start of the round. */ at: number; kind: 'clash' | 'hit' | 'ultimate' };

/** How a month is fought: close ones lock blades, clear ones land a hit, crushing ones bring out the best. */
export function blows({ winner, margin }: Pick<Round, 'winner' | 'margin'>): Blow[] {
  if (margin === 'even' || !winner) return [{ at: 10, kind: 'clash' }];
  if (margin === 'close') return [{ at: 8, kind: 'clash' }, { at: 15, kind: 'clash' }, { at: 25, kind: 'hit' }];
  if (margin === 'clear') return [{ at: 10, kind: 'clash' }, { at: 20, kind: 'hit' }];
  return [{ at: 20, kind: 'ultimate' }];
}

/** A month in which neither did anything: they only circle each other. */
export function isStandoff({ contributions }: Pick<Round, 'contributions'>): boolean {
  return contributions.a === 0 && contributions.b === 0;
}

export function roundStart(index: number): number {
  return ROUNDS.from + index * ROUNDS.length;
}

/** Every blow of the year as absolute frames, with whoever strikes. */
export function allBlows({ rounds }: Duel) {
  return rounds.flatMap((round, index) =>
    isStandoff(round) ? [] : blows(round).map(({ at, kind }) => ({ frame: roundStart(index) + at, kind, by: round.winner, round: index })),
  );
}
