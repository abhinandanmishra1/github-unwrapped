import { existsSync, mkdtempSync } from 'node:fs';
import { mkdtemp, readdir, rm, stat, utimes, writeFile } from 'node:fs/promises';
import os, { tmpdir } from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleRival, sampleStats } from '../lib/sample';
import { chromeExecutable } from './browser';
import { renderKey, renderVideo } from './render';
import { downloadName } from './videoFile';

vi.mock('@remotion/bundler', () => ({ bundle: vi.fn() }));
vi.mock('@remotion/renderer', () => ({ renderMedia: vi.fn(), selectComposition: vi.fn() }));

const stats = sampleStats(2026, 'Octo');
const real = { ...stats, isSample: false };
const battle = { a: stats, b: sampleRival(2026, 'Ada'), fighters: { a: 'ember', b: 'tide' } } as const;
/** Muted, as composing takes seconds. */
const base = { stats, format: 'story', muted: true } as const;

/** One for the whole file, as the module bundles once per process. */
const BUNDLE = mkdtempSync(path.join(tmpdir(), 'bundle-test-'));
afterAll(() => rm(BUNDLE, { recursive: true, force: true }));

let root: string;

const rendered = () => vi.mocked(renderMedia).mock.calls.at(-1)![0];
const cached = () => readdir(path.join(root, '.cache/renders'));

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'render-test-'));
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  vi.stubEnv('SITE_URL', '');
  vi.stubEnv('REMOTION_CHROME', '');
  vi.stubEnv('REMOTION_CONCURRENCY', '');
  vi.stubEnv('RENDER_CACHE_GB', '');
  vi.mocked(bundle).mockReset().mockResolvedValue(BUNDLE);
  vi.mocked(selectComposition)
    .mockReset()
    .mockImplementation(async ({ id }) => ({ id }) as never);
  vi.mocked(renderMedia)
    .mockReset()
    .mockImplementation(async ({ outputLocation, onProgress }) => {
      onProgress?.({ progress: 0.5 } as never);
      await writeFile(outputLocation!, 'mp4');
      return {} as never;
    });
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

describe('renderKey', () => {
  it('names the user, year and format', () => {
    expect(renderKey({ stats: real }, 'story', false)).toBe('octo-2026-story');
  });

  it('marks muted and sample videos, in that order', () => {
    expect(renderKey({ stats }, 'square', true)).toBe('octo-2026-square-muted-sample');
    expect(renderKey({ stats }, 'square', false)).toBe('octo-2026-square-sample');
  });

  it('names both sides of a battle and who they fight as', () => {
    expect(renderKey({ battle: { ...battle, a: real } }, 'story', false)).toBe('octo-vs-ada-2026-story-battle-ember-tide-sample');
    expect(downloadName(`${renderKey({ battle }, 'story', true)}-0123456789ab.mp4`)).toBe('github-unwrapped-octo-vs-ada-2026-story-battle-ember-tide-muted-sample.mp4');
  });
});

describe('chromeExecutable', () => {
  it('reads REMOTION_CHROME, treating empty as unset', () => {
    expect(chromeExecutable()).toBeUndefined();
    vi.stubEnv('REMOTION_CHROME', '/opt/chrome');
    expect(chromeExecutable()).toBe('/opt/chrome');
  });
});

// The bundle promise lives as long as the module, so this group must run before any successful render.
describe('bundling', () => {
  it('retries after a failed bundle, then bundles only once', async () => {
    vi.mocked(bundle).mockRejectedValueOnce(new Error('webpack broke'));

    await expect(renderVideo(base)).rejects.toThrow('webpack broke');
    await renderVideo(base);
    await renderVideo({ ...base, format: 'square' });

    expect(bundle).toHaveBeenCalledTimes(2);
    expect(vi.mocked(bundle).mock.calls[1][0]).toMatchObject({
      entryPoint: path.join(root, 'src/video/index.ts'),
      publicDir: path.join(root, 'public'),
    });
  });
});

describe('renderVideo', () => {
  it('writes a cache file named after the render key and a hash of the props', async () => {
    const onProgress = vi.fn();
    const file = await renderVideo({ ...base, onProgress });

    expect(path.dirname(file)).toBe(path.join(root, '.cache/renders'));
    expect(path.basename(file)).toMatch(/^octo-2026-story-muted-sample-[0-9a-f]{12}\.mp4$/);
    expect(await cached()).toEqual([path.basename(file)]);
    expect(onProgress.mock.calls).toEqual([[0.5], [1]]);
  });

  it('renders h264 to a temporary file', async () => {
    const file = await renderVideo(base);

    expect(rendered()).toMatchObject({ codec: 'h264', crf: 20, x264Preset: 'veryfast', pixelFormat: 'yuv420p', serveUrl: BUNDLE });
    expect(rendered().outputLocation).not.toBe(file);
    expect(rendered().outputLocation).toMatch(/\.mp4$/);
  });

  it('reuses the cached file for the same props', async () => {
    const first = await renderVideo(base);
    const onProgress = vi.fn();
    const second = await renderVideo({ ...base, onProgress });

    expect(second).toBe(first);
    expect(renderMedia).toHaveBeenCalledTimes(1);
    expect(onProgress.mock.calls).toEqual([[1]]);
  });

  it('renders again when the stats or the site URL change', async () => {
    const first = await renderVideo(base);
    const newer = await renderVideo({ ...base, stats: { ...stats, followers: stats.followers + 1 } });
    const moved = await renderVideo({ ...base, siteUrl: 'example.test' });

    expect(new Set([first, newer, moved]).size).toBe(3);
    expect(renderMedia).toHaveBeenCalledTimes(3);
  });

  it('leaves nothing behind when a render fails', async () => {
    vi.mocked(renderMedia).mockImplementationOnce(async ({ outputLocation }) => {
      await writeFile(outputLocation!, 'half');
      throw new Error('crashed');
    });

    await expect(renderVideo(base)).rejects.toThrow('crashed');
    expect(await cached()).toEqual([]);
    expect(existsSync(await renderVideo(base))).toBe(true);
  });

  it('deletes the oldest videos once the cache is over its limit', async () => {
    // Each fake video is 3 bytes: room for two.
    vi.stubEnv('RENDER_CACHE_GB', '0.000000007');
    const files: string[] = [];
    for (const [i, format] of (['story', 'square', 'portrait'] as const).entries()) {
      files.push(await renderVideo({ ...base, format }));
      await utimes(files[i], 1000 + i, 1000 + i);
    }

    expect(files.map((file) => existsSync(file))).toEqual([false, true, true]);
  });

  it.each([false, true])('with muted=%s films the year, silent or not', async (muted) => {
    await renderVideo({ ...base, muted });

    const inputProps = { stats, format: 'story', muted };
    expect(vi.mocked(selectComposition).mock.calls[0][0]).toMatchObject({ id: 'year-story', inputProps });
    expect(rendered()).toMatchObject({ composition: { id: 'year-story' }, inputProps, muted });
    expect('soundtrack' in rendered().inputProps!).toBe(!muted);
  });

  it("renders with the person's own music, and clears it away after", async () => {
    let size = 0;
    vi.mocked(renderMedia).mockImplementationOnce(async ({ outputLocation, inputProps }) => {
      size = (await stat(path.join(BUNDLE, 'public', (inputProps as { soundtrack: string }).soundtrack))).size;
      await writeFile(outputLocation!, 'mp4');
      return {} as never;
    });
    await renderVideo({ ...base, muted: false });

    // 30 seconds of 16-bit stereo at 44.1 kHz.
    expect(size).toBe(44 + 30 * 44_100 * 4);
    expect(await readdir(path.join(BUNDLE, 'public/music'))).toEqual([]);
  });

  it('films a battle, with its own music', async () => {
    await renderVideo({ battle, format: 'square', muted: false });

    expect(rendered()).toMatchObject({ composition: { id: 'battle-square' }, inputProps: { ...battle, format: 'square', muted: false }, muted: false });
    expect(rendered().inputProps).toHaveProperty('soundtrack');
  });

  it('uses every core there is memory for', async () => {
    vi.spyOn(os, 'availableParallelism').mockReturnValue(8);
    const memory = vi.spyOn(process, 'constrainedMemory').mockReturnValue(2 * 1024 ** 3);
    await renderVideo(base);
    expect(rendered()).toMatchObject({ concurrency: 2 });

    memory.mockReturnValue(256 * 1024 ** 2);
    await renderVideo({ ...base, format: 'square' });
    expect(rendered()).toMatchObject({ concurrency: 1 });
  });

  it('takes the site URL from SITE_URL unless one is given', async () => {
    vi.stubEnv('SITE_URL', 'env.example');
    await renderVideo(base);
    expect(rendered().inputProps).toMatchObject({ siteUrl: 'env.example' });

    await renderVideo({ ...base, siteUrl: 'arg.example' });
    expect(rendered().inputProps).toMatchObject({ siteUrl: 'arg.example' });
  });

  it('passes the browser and concurrency from the environment', async () => {
    vi.stubEnv('REMOTION_CHROME', '/opt/chrome');
    vi.stubEnv('REMOTION_CONCURRENCY', '2');
    await renderVideo(base);

    expect(rendered()).toMatchObject({ browserExecutable: '/opt/chrome', concurrency: 2 });
    expect(vi.mocked(selectComposition).mock.calls[0][0]).toMatchObject({ browserExecutable: '/opt/chrome' });
  });

  it('rejects a concurrency that is not a positive whole number', async () => {
    vi.stubEnv('REMOTION_CONCURRENCY', 'lots');
    await expect(renderVideo(base)).rejects.toThrow('REMOTION_CONCURRENCY');
  });
});
