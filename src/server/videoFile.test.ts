import { describe, expect, it } from 'vitest';
import { downloadName, parseRange } from './videoFile';

describe('downloadName', () => {
  it('drops the hash from a finished render', () => {
    expect(downloadName('octo-cat-2026-story-0123456789ab.mp4')).toBe('github-unwrapped-octo-cat-2026-story.mp4');
    expect(downloadName('octo-2026-square-muted-sample-0123456789ab.mp4')).toBe('github-unwrapped-octo-2026-square-muted-sample.mp4');
  });

  it.each([
    'octo-2026-story-0123456789ab-tmp-01234567.mp4',
    '../octo-2026-story-0123456789ab.mp4',
    'octo-2026-story.mp4',
    'octo-2026-banner-0123456789ab.mp4',
    'OCTO-2026-story-0123456789ab.mp4',
    '-2026-story-0123456789ab.mp4',
    'octo-2026-story-0123456789ab.mp4\n',
    '.env',
  ])('refuses %j', (file) => {
    expect(downloadName(file)).toBeNull();
  });
});

describe('parseRange', () => {
  it('reads one range of bytes', () => {
    expect(parseRange('bytes=0-1', 100)).toEqual({ start: 0, end: 1 });
    expect(parseRange('bytes=10-', 100)).toEqual({ start: 10, end: 99 });
    expect(parseRange('bytes=-20', 100)).toEqual({ start: 80, end: 99 });
    expect(parseRange('bytes=90-500', 100)).toEqual({ start: 90, end: 99 });
  });

  it('ignores a header it does not understand', () => {
    for (const header of [null, 'items=0-1', 'bytes=0-1,5-6', 'bytes=-', 'bytes=9-3']) expect(parseRange(header, 100)).toBeNull();
  });

  it('reports a range past the end', () => {
    expect(parseRange('bytes=100-', 100)).toBe('unsatisfiable');
    expect(parseRange('bytes=-0', 100)).toBe('unsatisfiable');
  });
});
