import { describe, expect, it } from 'vitest';
import { RANKS } from '../../lib/shinobi/rank';
import { CUES } from './cues';
import { ladderRankAt, stampCues } from './ladder';

const indexOf = (id: string) => RANKS.findIndex((rank) => rank.id === id);

describe('ladderRankAt', () => {
  it.each(RANKS.map(({ id }) => id))('climbs one rank at a time to %s and stays there', (final) => {
    const stamp = CUES.rankStamp;
    const climbed = Array.from({ length: 200 }, (_, i) => indexOf(ladderRankAt(stamp - 100 + i, final, stamp)));

    expect(climbed[0]).toBe(0);
    climbed.slice(1).forEach((rank, i) => {
      expect(rank).toBeGreaterThanOrEqual(climbed[i]);
      expect(rank - climbed[i]).toBeLessThanOrEqual(1);
    });
    expect(Math.max(...climbed)).toBe(indexOf(final));
    for (const frame of [stamp, stamp + 1, stamp + 500]) expect(ladderRankAt(frame, final, stamp)).toBe(final);
  });

  it('reaches each rank on its own note', () => {
    CUES.rankClimb.forEach((cue, i) => {
      expect(ladderRankAt(cue, 'sage', CUES.rankStamp)).toBe(RANKS[i].id);
    });
  });

  it('works for any stamp frame', () => {
    expect(ladderRankAt(52, 'kage', 52)).toBe('kage');
    expect(ladderRankAt(0, 'kage', 52)).toBe('academy');
  });
});

describe('stampCues', () => {
  it('spreads fewer missions over the five hits, first and last included', () => {
    expect(stampCues(5)).toEqual([0, 1, 2, 3, 4]);
    expect(stampCues(3)).toEqual([0, 2, 4]);
    expect(stampCues(2)).toEqual([0, 4]);
    expect(stampCues(1)).toEqual([1]);
    expect(stampCues(0)).toEqual([]);
    expect(new Set(stampCues(4)).size).toBe(4);
  });
});
