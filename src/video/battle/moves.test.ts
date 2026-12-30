import { describe, expect, it } from 'vitest';
import type { Round } from '../../lib/battle/duel';
import { choreograph, moveAt } from './moves';
import { blows, ROUNDS } from './timing';

const rounds: Pick<Round, 'winner' | 'margin' | 'contributions'>[] = [
  { winner: null, margin: 'even', contributions: { a: 0, b: 0 } },
  { winner: null, margin: 'even', contributions: { a: 4, b: 4 } },
  ...(['close', 'clear', 'crushing'] as const).flatMap((margin) => (['a', 'b'] as const).map((winner) => ({ winner, margin, contributions: { a: 9, b: 5 } }))),
];

describe.each(rounds)('a $margin round won by $winner', (round) => {
  it('starts and ends at rest, so that rounds join up', () => {
    for (const side of ['a', 'b'] as const) {
      const keys = choreograph(round, side);
      expect(moveAt(keys, 0)).toMatchObject({ x: 0, y: 0, turn: 0, weapon: 1 });
      expect(moveAt(keys, ROUNDS.length)).toMatchObject({ x: 0, y: 0, turn: 0, weapon: 1 });
      expect(keys.map(({ f }) => f)).toEqual([...new Set(keys.map(({ f }) => f))].sort((a, b) => a - b));
    }
  });

  it('meets blade to blade on every clash, and strikes home on every hit', () => {
    if (round.contributions.a === 0) return;
    for (const { at, kind } of blows(round)) {
      const [a, b] = (['a', 'b'] as const).map((side) => moveAt(choreograph(round, side), at));
      if (kind === 'clash') expect([a.x, b.x]).toEqual([1, 1]);
      else expect((round.winner === 'a' ? a : b).x).toBeGreaterThanOrEqual(1);
    }
  });

  it('is finite on every frame', () => {
    for (let frame = 0; frame <= ROUNDS.length; frame++) {
      const { x, y, turn, speed, pose } = moveAt(choreograph(round, 'a'), frame);
      for (const value of [x, y, turn, speed, pose.hip, pose.lean, pose.weapon]) expect(Number.isFinite(value)).toBe(true);
    }
  });
});
