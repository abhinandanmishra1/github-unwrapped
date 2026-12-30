// Shared timing helpers for the scenes.
import type { CSSProperties } from 'react';
import { Easing, interpolate } from 'remotion';
import { CROSSFADE_FRAMES } from './timeline';

/**
 * Opacity for a scene's content: fades in over its first CROSSFADE_FRAMES and out over its last.
 * Pass the scene's mounted duration (useVideoConfig inside its Sequence), so the fade-out lands in
 * the overlap with the next scene. The first scene skips the fade-in and the last the fade-out.
 */
export function sceneFade(
  frame: number,
  durationInFrames: number,
  { fadeIn = true, fadeOut = true }: { fadeIn?: boolean; fadeOut?: boolean } = {},
): number {
  return interpolate(
    frame,
    [0, CROSSFADE_FRAMES, durationInFrames - CROSSFADE_FRAMES, durationInFrames],
    [fadeIn ? 0 : 1, 1, 1, fadeOut ? 0 : 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad) },
  );
}

/** 0..1 progress between two frames with an ease-out curve. */
export function rise(frame: number, start: number, length: number): number {
  return interpolate(frame, [start, start + length], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
}

/** Style for an element that fades in while rising `distance` px into place from `start`. */
export function riseIn(frame: number, start: number, length: number, distance: number): CSSProperties {
  const progress = rise(frame, start, length);
  return { opacity: progress, transform: `translateY(${(1 - progress) * distance}px)` };
}

const numberFormat = new Intl.NumberFormat('en-US');

export function formatCount(value: number): string {
  return numberFormat.format(Number.isFinite(value) ? Math.round(value) : 0);
}
