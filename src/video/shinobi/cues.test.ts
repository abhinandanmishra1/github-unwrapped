import { describe, expect, it } from 'vitest';
import { sceneStart, sceneWindow } from '../timeline';
import { CUES } from './cues';

describe('CUES', () => {
  it('puts the two big hits on their agreed frames', () => {
    expect(CUES.techniqueRelease).toBe(705);
    expect(CUES.rankStamp).toBe(832);
  });

  it('keeps every cue inside its own scene, in order', () => {
    const inside = (id: Parameters<typeof sceneStart>[0], frames: readonly number[]) => {
      const { from, durationInFrames } = sceneWindow(id);
      for (const frame of frames) {
        expect(Number.isInteger(frame)).toBe(true);
        expect(frame).toBeGreaterThanOrEqual(from);
        expect(frame).toBeLessThan(from + durationInFrames);
      }
      expect([...frames].sort((a, b) => a - b)).toEqual(frames);
    };
    inside('scroll', [CUES.scrollOpen]);
    inside('missions', CUES.missionStamps);
    inside('technique', [CUES.dashStart, CUES.breath, CUES.techniqueRelease]);
    inside('promotion', [...CUES.rankClimb, CUES.rankStamp]);
  });

  it('has a stamp for each of five missions and a step for each of seven ranks', () => {
    expect(CUES.missionStamps).toHaveLength(5);
    expect(CUES.rankClimb).toHaveLength(7);
  });
});
