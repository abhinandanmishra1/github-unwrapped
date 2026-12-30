// The fight, blow by blow: where each fighter is, how they stand and how high they are, on any frame
// of a round. Pure, so that every frame depends on nothing but its number.
import type { Round, Side } from '../../lib/battle/duel';
import { POSES, blend, type Pose, type PoseName } from './poses';
import { blows, isStandoff, ROUNDS } from './timing';

type Key = {
  f: number;
  pose: PoseName;
  /** 0 is the fighter's own mark, 1 is blade to blade in the middle; below 0 is driven back. */
  x: number;
  /** Height off the ground, in body heights. */
  y?: number;
  /** Degrees, positive tipping backwards. */
  turn?: number;
  /** Size of the weapon. */
  weapon?: number;
};

export type Move = { pose: Pose; x: number; y: number; turn: number; weapon: number; /** Travel since the last frame, for after-images. */ speed: number };

const REST: Key = { f: 0, pose: 'stance', x: 0 };
/** The strongest blows swing something this many times too big. */
export const ULTIMATE_WEAPON = 2.3;

/** One fighter's part in a round, as key poses. */
export function choreograph(round: Pick<Round, 'winner' | 'margin' | 'contributions'>, side: Side): Key[] {
  if (isStandoff(round)) return [REST, { f: 20, pose: 'focus', x: 0.12 }, { f: ROUNDS.length, pose: 'stance', x: 0 }];
  const strikes = round.winner === side;
  const keys: Key[] = [REST];
  for (const { at, kind } of blows(round)) {
    // Drop what the fighter was still getting round to.
    while (keys.length > 1 && keys[keys.length - 1].f > at - 7) keys.pop();
    if (kind === 'clash') {
      keys.push({ f: at - 5, pose: 'run', x: 0.45 }, { f: at - 2, pose: 'windup', x: 0.85 }, { f: at, pose: 'slash', x: 1 }, { f: at + 3, pose: 'slash', x: 0.98 }, { f: at + 9, pose: 'stance', x: 0.35 });
    } else if (kind === 'hit') {
      if (strikes) keys.push({ f: at - 6, pose: 'run', x: 0.5 }, { f: at - 2, pose: 'windup', x: 0.95 }, { f: at, pose: 'slash', x: 1.15 }, { f: at + 5, pose: 'slash', x: 1.25 }, { f: at + 14, pose: 'stance', x: 0.1 });
      else keys.push({ f: at - 4, pose: 'block', x: 0.45 }, { f: at, pose: 'hit', x: 0.4, turn: 8 }, { f: at + 5, pose: 'hit', x: -0.25, turn: 14 }, { f: at + 14, pose: 'stance', x: 0 });
    } else if (strikes) {
      keys.push(
        { f: 5, pose: 'windup', x: -0.05, weapon: 1.2 },
        { f: 13, pose: 'leap', x: 0.5, y: 0.95, weapon: ULTIMATE_WEAPON },
        { f: 17, pose: 'leap', x: 0.85, y: 0.9, weapon: ULTIMATE_WEAPON },
        { f: at, pose: 'slash', x: 1, weapon: ULTIMATE_WEAPON },
        { f: 28, pose: 'slash', x: 1, weapon: ULTIMATE_WEAPON },
        { f: 37, pose: 'stance', x: 0.05 },
      );
    } else {
      keys.push({ f: 12, pose: 'block', x: 0.2 }, { f: at, pose: 'hit', x: 0.15, turn: 6 }, { f: 24, pose: 'launch', x: -0.5, y: 0.5, turn: 38 }, { f: 30, pose: 'kneel', x: -0.75 }, { f: 34, pose: 'kneel', x: -0.7 }, { f: ROUNDS.length, pose: 'stance', x: 0 });
    }
  }
  if (keys[keys.length - 1].f < ROUNDS.length) keys.push({ f: ROUNDS.length, pose: 'stance', x: 0 });
  return keys;
}

function place(keys: readonly Key[], frame: number): Omit<Move, 'speed'> {
  const next = keys.findIndex(({ f }) => f > frame);
  const to = keys[next === -1 ? keys.length - 1 : next];
  const from = keys[next === -1 ? keys.length - 1 : Math.max(next - 1, 0)];
  const raw = to.f === from.f ? 1 : (frame - from.f) / (to.f - from.f);
  // Fast into a strike, soft out of it.
  const t = to.pose === 'slash' && from.pose !== 'slash' ? raw ** 2 : raw * raw * (3 - 2 * raw);
  const value = (pick: (key: Key) => number) => pick(from) + (pick(to) - pick(from)) * t;
  return { pose: blend(POSES[from.pose], POSES[to.pose], t), x: value(({ x }) => x), y: value(({ y = 0 }) => y), turn: value(({ turn = 0 }) => turn), weapon: value(({ weapon = 1 }) => weapon) };
}

export function moveAt(keys: readonly Key[], frame: number): Move {
  const now = place(keys, frame);
  const before = place(keys, Math.max(frame - 1, 0));
  return { ...now, speed: now.x - before.x };
}
