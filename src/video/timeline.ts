// The order and length of the scenes. Pure, so the server and tests can use it without React.

export type SceneId = 'scroll' | 'training' | 'villages' | 'missions' | 'technique' | 'promotion';

export const TIMELINE: readonly { id: SceneId; frames: number }[] = [
  { id: 'scroll', frames: 120 },
  { id: 'training', frames: 210 },
  { id: 'villages', frames: 150 },
  { id: 'missions', frames: 150 },
  { id: 'technique', frames: 210 },
  { id: 'promotion', frames: 150 },
];

/** The whole film of a year: 33 seconds. */
export const YEAR_FRAMES = TIMELINE.reduce((sum, scene) => sum + scene.frames, 0);

/** Frames over which one scene fades out while the next fades in. */
export const CROSSFADE_FRAMES = 10;

function indexOf(id: SceneId): number {
  const index = TIMELINE.findIndex((scene) => scene.id === id);
  if (index === -1) throw new Error(`Unknown scene ${id}`);
  return index;
}

/** First frame of a scene's own slot. */
export function sceneStart(id: SceneId): number {
  return TIMELINE.slice(0, indexOf(id)).reduce((sum, scene) => sum + scene.frames, 0);
}

/**
 * When a scene is mounted: its own slot, plus CROSSFADE_FRAMES into the next scene's slot so the
 * two overlap while one fades out and the other fades in. The last scene ends with the video.
 */
export function sceneWindow(id: SceneId): { from: number; durationInFrames: number } {
  const index = indexOf(id);
  const last = index === TIMELINE.length - 1;
  return { from: sceneStart(id), durationInFrames: TIMELINE[index].frames + (last ? 0 : CROSSFADE_FRAMES) };
}
