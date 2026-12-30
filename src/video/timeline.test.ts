import { describe, expect, it } from 'vitest';
import { DURATION_IN_FRAMES } from '../lib/formats';
import { CROSSFADE_FRAMES, sceneStart, sceneWindow, TIMELINE } from './timeline';

describe('TIMELINE', () => {
  it('runs the six scenes in order with frames that add up to the whole video', () => {
    expect(TIMELINE.map((scene) => scene.id)).toEqual(['scroll', 'training', 'villages', 'missions', 'technique', 'promotion']);
    expect(TIMELINE.map((scene) => scene.frames)).toEqual([120, 210, 150, 150, 150, 120]);
    expect(TIMELINE.reduce((sum, scene) => sum + scene.frames, 0)).toBe(DURATION_IN_FRAMES);
  });
});

describe('sceneStart', () => {
  it('starts each scene where the previous one ends', () => {
    expect(sceneStart('scroll')).toBe(0);
    expect(sceneStart('training')).toBe(120);
    expect(sceneStart('promotion')).toBe(780);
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

  it('ends the finale exactly on the last frame of the video', () => {
    const finale = sceneWindow('promotion');
    expect(finale).toEqual({ from: 780, durationInFrames: 120 });
    expect(finale.from + finale.durationInFrames).toBe(DURATION_IN_FRAMES);
  });
});
