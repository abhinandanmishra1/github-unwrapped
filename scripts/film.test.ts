import { mkdtempSync } from 'node:fs';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import os, { tmpdir } from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FPS } from '../src/lib/formats';
import { sampleRival, sampleStats } from '../src/lib/sample';
import { YEAR_FRAMES } from '../src/video/timeline';
import { film } from './film';

vi.mock('@remotion/bundler', () => ({ bundle: vi.fn() }));
vi.mock('@remotion/renderer', () => ({ renderMedia: vi.fn(), selectComposition: vi.fn() }));

const stats = sampleStats(2026, 'Octo');
const battle = { a: stats, b: sampleRival(2026, 'Ada'), fighters: { a: 'ember', b: 'tide' } } as const;

/** One for the whole file, as the module bundles once per process. */
const BUNDLE = mkdtempSync(path.join(tmpdir(), 'bundle-test-'));
afterAll(() => rm(BUNDLE, { recursive: true, force: true }));

let out: string;
const rendered = () => vi.mocked(renderMedia).mock.calls.at(-1)![0];
/** Muted, as composing takes seconds. */
const base = () => ({ subject: { stats }, format: 'story', muted: true, output: path.join(out, 'video.mp4') }) as const;

beforeEach(async () => {
  out = await mkdtemp(path.join(tmpdir(), 'film-test-'));
  vi.stubEnv('REMOTION_CHROME', '');
  vi.stubEnv('REMOTION_CONCURRENCY', '');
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
  await rm(out, { recursive: true, force: true });
});

// The bundle promise lives as long as the module, so this must run before any successful render.
it('retries after a failed bundle, then bundles only once', async () => {
  vi.mocked(bundle).mockRejectedValueOnce(new Error('webpack broke'));
  await expect(film(base())).rejects.toThrow('webpack broke');
  await film(base());
  await film({ ...base(), format: 'square' });
  expect(bundle).toHaveBeenCalledTimes(2);
});

describe('film', () => {
  it('writes the video where it was asked to', async () => {
    const onProgress = vi.fn();
    await film({ ...base(), onProgress });
    expect(await readdir(out)).toEqual(['video.mp4']);
    expect(rendered()).toMatchObject({ codec: 'h264', pixelFormat: 'yuv420p', composition: { id: 'year-story' }, inputProps: { stats, format: 'story', muted: true }, muted: true });
    expect(rendered().inputProps).not.toHaveProperty('soundtrack');
    expect(onProgress.mock.calls).toEqual([[0.5]]);
  });

  it('leaves nothing behind when a render fails', async () => {
    vi.mocked(renderMedia).mockImplementationOnce(async ({ outputLocation }) => {
      await writeFile(outputLocation!, 'half');
      throw new Error('crashed');
    });
    await expect(film(base())).rejects.toThrow('crashed');
    expect(await readdir(out)).toEqual([]);
  });

  it("renders with the person's own music, and clears it away after", async () => {
    let size = 0;
    vi.mocked(renderMedia).mockImplementationOnce(async ({ outputLocation, inputProps }) => {
      size = (await stat(path.join(BUNDLE, 'public', (inputProps as { soundtrack: string }).soundtrack))).size;
      await writeFile(outputLocation!, 'mp4');
      return {} as never;
    });
    await film({ ...base(), muted: false });
    // 16-bit stereo at 44.1 kHz.
    expect(size).toBe(44 + (YEAR_FRAMES / FPS) * 44_100 * 4);
    expect(await readdir(path.join(BUNDLE, 'public/music'))).toEqual([]);
  });

  it('films a battle, with its own music', async () => {
    await film({ ...base(), subject: battle, format: 'square', muted: false });
    expect(rendered()).toMatchObject({ composition: { id: 'battle-square' }, inputProps: { ...battle, format: 'square', muted: false }, muted: false });
    expect(rendered().inputProps).toHaveProperty('soundtrack');
  });

  it('uses every core there is memory for', async () => {
    vi.spyOn(os, 'availableParallelism').mockReturnValue(8);
    const memory = vi.spyOn(process, 'constrainedMemory').mockReturnValue(2 * 1024 ** 3);
    await film(base());
    expect(rendered()).toMatchObject({ concurrency: 2 });
    memory.mockReturnValue(256 * 1024 ** 2);
    await film(base());
    expect(rendered()).toMatchObject({ concurrency: 1 });
  });

  it('takes the browser and concurrency from the environment', async () => {
    vi.stubEnv('REMOTION_CHROME', '/opt/chrome');
    vi.stubEnv('REMOTION_CONCURRENCY', '2');
    await film(base());
    expect(rendered()).toMatchObject({ browserExecutable: '/opt/chrome', concurrency: 2 });
    vi.stubEnv('REMOTION_CONCURRENCY', 'lots');
    await expect(film(base())).rejects.toThrow('REMOTION_CONCURRENCY');
  });
});
