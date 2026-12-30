import { FIGHTER_IDS } from '../lib/battle/fighters';
import { FORMATS } from '../lib/formats';

const FIGHTER = `(?:${FIGHTER_IDS.join('|')})`;

/** A finished render, as renderVideo names it: never a temporary file or a path. */
const FINISHED = new RegExp(
  `^([a-z0-9][a-z0-9-]*-\\d{4}-(?:${Object.keys(FORMATS).join('|')})(?:-battle-${FIGHTER}-${FIGHTER})?(?:-muted)?(?:-sample)?)-[0-9a-f]{12}\\.mp4$`,
);

/** What the browser saves the file as, or null for anything that is not a finished render. */
export function downloadName(file: string): string | null {
  const match = FINISHED.exec(file);
  return match ? `github-unwrapped-${match[1]}.mp4` : null;
}

/** The byte range asked for, null for the whole file. Safari only plays video that honours ranges. */
export function parseRange(header: string | null, size: number): { start: number; end: number } | 'unsatisfiable' | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? '');
  if (!match || (match[1] === '' && match[2] === '')) return null;
  const last = size - 1;
  if (match[1] === '') {
    const count = Number(match[2]);
    return count === 0 ? 'unsatisfiable' : { start: Math.max(0, size - count), end: last };
  }
  const start = Number(match[1]);
  if (match[2] !== '' && Number(match[2]) < start) return null;
  if (start > last) return 'unsatisfiable';
  return { start, end: match[2] === '' ? last : Math.min(Number(match[2]), last) };
}
