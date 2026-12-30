// Type helpers for the shinobi scenes.
import type { CSSProperties } from 'react';
import { interpolate } from 'remotion';
import { ink } from './theme';

/** Rough advance of a character in ems, in the lettering face or a fallback for scripts it lacks. */
function advance(char: string): number {
  const code = char.codePointAt(0) ?? 0;
  if (code >= 0x1100) return 1.05;
  if (/[WMmw@%]/.test(char)) return 0.98;
  if (/[A-Z0-9]/.test(char)) return 0.7;
  if (/[il.,'’:;| ]/.test(char)) return 0.36;
  return 0.66;
}

/** Largest font size from `min` to `max` at which `text` fits on one line of `width` px. */
export function lineSize(text: string, width: number, max: number, min = 0): number {
  const ems = Array.from(text).reduce((sum, char) => sum + advance(char), 0);
  return Math.max(min, Math.min(max, width / Math.max(ems, 1)));
}

/** Wipes a line on from the left with the soft, slanted edge of a wide brush. */
export function brushOn(frame: number, start: number, length: number): CSSProperties {
  const progress = interpolate(frame, [start, start + length], [-18, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  if (progress >= 100) return {};
  return { maskImage: `linear-gradient(100deg, #000 ${progress}%, transparent ${progress + 18}%)` };
}

/** Slams something down on a hit: large and transparent, then home with a tiny rebound. */
export function slam(frame: number, hit: number, from = 2.2): CSSProperties {
  const scale = interpolate(frame, [hit - 5, hit, hit + 3, hit + 8], [from, 0.94, 1.03, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const opacity = interpolate(frame, [hit - 5, hit - 1], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return { opacity, transform: `scale(${scale})` };
}

/** Keeps light lettering readable over the painting: a tight ink edge and a soft pool behind. */
export function inkShadow(scale: number): string {
  const { sumi } = ink.colors;
  return `0 ${2 * scale}px ${3 * scale}px ${sumi}, 0 0 ${10 * scale}px ${sumi}, 0 0 ${28 * scale}px ${sumi}`;
}

/** A 0..1 share as a whole percentage; anything above zero but under half a percent is "<1%". */
export function sharePercent(share: number): string {
  const percent = Math.round(share * 100);
  return percent === 0 && share > 0 ? '<1%' : `${percent}%`;
}

/** The headline over the map, for the number of villages somebody has written code in. */
export function villagesTitle(count: number): string {
  if (count === 0) return 'Five villages, one of them home';
  if (count === 1) return 'One village holds your code';
  return `${['Two', 'Three', 'Four', 'Five'][count - 2]} villages hold your code`;
}

/** "Go, Dart +3": the first `max` names and a count of the others. */
export function languageList(names: string[], max: number): string {
  const rest = names.length - max;
  return names.slice(0, max).join(', ') + (rest > 0 ? ` +${rest}` : '');
}
