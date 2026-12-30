import { describe, expect, it } from 'vitest';
import { CROSSFADE_FRAMES, sceneStart, sceneWindow, TIMELINE, YEAR_FRAMES } from './timeline';

describe('TIMELINE', () => {
  it('runs the six scenes in order with 33 seconds in all', () => {
    expect(TIMELINE.map((scene) => scene.id)).toEqual(['scroll', 'training', 'villages', 'missions', 'technique', 'promotion']);
    expect(TIMELINE.map((scene) => scene.frames)).toEqual([120, 210, 150, 150, 210, 150]);
    expect(YEAR_FRAMES).toBe(990);
  });
});

describe('sceneStart', () => {
  it('starts each scene where the previous one ends', () => {
    expect(sceneStart('scroll')).toBe(0);
    expect(sceneStart('training')).toBe(120);
    expect(sceneStart('promotion')).toBe(840);
  });
});

describe('sceneWindow', () => {
  it('keeps every scene mounted through its cross-fade into the next one', () => {
    for (let i = 0; i < TIMELINE.length - 1; i++) {
      const current = sceneWindow(TIMELINE[i].id);
      const next = sceneWindow(TIMELINE[i + 1].id);
      expect(current.from + current.durationInFrames).toBe(next.from + CROSSFADE_FRAMES);
    }
  });

  it('starts every scene on a beat of the music', () => {
    for (const { id } of TIMELINE) expect(sceneStart(id) % 10, id).toBe(0);
  });

  it('ends the finale exactly on the last frame of the video', () => {
    const finale = sceneWindow('promotion');
    expect(finale).toEqual({ from: 840, durationInFrames: 150 });
    expect(finale.from + finale.durationInFrames).toBe(YEAR_FRAMES);
  });
});
