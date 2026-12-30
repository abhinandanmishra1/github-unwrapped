// Renders videos to MP4 files cached on disk. Server only; paths are relative to the project root.
import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { duel, type Side } from '../lib/battle/duel';
import type { FighterId } from '../lib/battle/fighters';
import type { FormatId } from '../lib/formats';
import type { UnwrappedStats } from '../lib/stats/types';
import { composeGently, encodeWav } from '../music/compose';
import { planBattleMusic, planMusic } from '../music/plan';
import { shortNames } from '../video/battle/names';
import { chromeExecutable } from './browser';
import { singleton } from './singleton';

/** What to film: one person's year, or two people's as a fight. */
export type Subject =
  | { stats: UnwrappedStats }
  | { battle: { a: UnwrappedStats; b: UnwrappedStats; fighters: Record<Side, FighterId> } };

export function renderKey(subject: Subject, format: FormatId, muted: boolean): string {
  const suffix = (isSample: boolean) => `${muted ? '-muted' : ''}${isSample ? '-sample' : ''}`;
  if ('stats' in subject) {
    const { login, year, isSample } = subject.stats;
    return `${login}-${year}-${format}${suffix(isSample)}`.toLowerCase();
  }
  const { a, b, fighters } = subject.battle;
  return `${a.login}-vs-${b.login}-${a.year}-${format}-battle-${fighters.a}-${fighters.b}${suffix(a.isSample || b.isSample)}`.toLowerCase();
}

/** Where finished videos are kept. */
export function rendersDirectory(): string {
  return path.join(/* turbopackIgnore: true */ process.cwd(), '.cache/renders');
}

/** Deletes the oldest videos until the rest fit in RENDER_CACHE_GB (5 unless set), always keeping `newest`. */
async function pruneRenders(directory: string, newest: string): Promise<void> {
  const limit = (Number(process.env.RENDER_CACHE_GB) || 5) * 1e9;
  const files = await Promise.all(
    (await readdir(directory))
      .filter((name) => name.endsWith('.mp4') && !/-tmp-[0-9a-f]{8}\.mp4$/.test(name))
      .map(async (name) => {
        const file = path.join(directory, name);
        const { size, mtimeMs } = await stat(file);
        return { file, size, age: file === newest ? -Infinity : -mtimeMs };
      }),
  );
  let kept = 0;
  for (const { file, size } of files.sort((a, b) => a.age - b.age)) {
    kept += size;
    if (kept > limit && file !== newest) await rm(file, { force: true });
  }
}

/** Shared by the whole process: the server bundles as it starts, the API routes use the result. */
const video = singleton('video-bundle', (): { bundled?: Promise<string> } => ({}));

/** Bundles the video once per process; a failure is forgotten so that a later call retries. */
export function bundleOnce(): Promise<string> {
  video.bundled ??= bundle({
    entryPoint: path.join(/* turbopackIgnore: true */ process.cwd(), 'src/video/index.ts'),
    publicDir: path.join(/* turbopackIgnore: true */ process.cwd(), 'public'),
  }).catch((error: unknown) => {
    video.bundled = undefined;
    throw error;
  });
  return video.bundled;
}

/** Everything a video is made from, besides its props. */
const SOURCES = ['src/lib', 'src/music', 'src/video'];

let version: Promise<string> | undefined;

/** Changes with the video's code, so that a cached MP4 never outlives the code that made it. */
function sourceVersion(): Promise<string> {
  version ??= (async () => {
    const hash = createHash('sha256');
    for (const source of SOURCES) {
      const directory = path.join(/* turbopackIgnore: true */ process.cwd(), source);
      const entries = await readdir(directory, { recursive: true, withFileTypes: true }).catch(() => []);
      const files = entries.filter((entry) => entry.isFile() && !entry.name.includes('.test.')).map((entry) => path.join(entry.parentPath, entry.name));
      for (const file of files.sort()) hash.update(path.relative(directory, file)).update(await readFile(file));
    }
    return hash.digest('hex');
  })();
  return version;
}

/** What one browser tab may need while it paints a full-screen technique, with room to spare. */
const TAB_BYTES = 700 * 1024 * 1024;

/** A tab for every core, or as many as there is memory for. */
function renderConcurrency(): number {
  const value = process.env.REMOTION_CONCURRENCY;
  if (!value) {
    // A container's own limit where it has one.
    const memory = Math.min(process.constrainedMemory() || Infinity, os.totalmem());
    return Math.max(1, Math.min(os.availableParallelism(), Math.floor(memory / TAB_BYTES)));
  }
  const concurrency = Number(value);
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error(`REMOTION_CONCURRENCY must be a positive whole number, not "${value}"`);
  }
  return concurrency;
}

function musicFor(subject: Subject) {
  if ('stats' in subject) return planMusic(subject.stats);
  const { a, b, fighters } = subject.battle;
  return planBattleMusic({ duel: duel(a, b), names: shortNames(a, b), fighters });
}

/** The absolute path of the MP4; an earlier render of exactly these props is reused. */
export async function renderVideo({
  format,
  muted,
  siteUrl = process.env.SITE_URL || undefined,
  onProgress,
  ...subject
}: Subject & {
  format: FormatId;
  muted: boolean;
  siteUrl?: string;
  /** 0 to 1 */
  onProgress?: (progress: number) => void;
}): Promise<string> {
  const solo = 'stats' in subject;
  const inputProps: Record<string, unknown> & { soundtrack?: string } = { ...(solo ? { stats: subject.stats } : subject.battle), format, muted, ...(siteUrl && { siteUrl }) };
  // Real stats change during the year, so the props are part of the file name.
  const hash = createHash('sha256').update(await sourceVersion()).update(JSON.stringify(inputProps)).digest('hex').slice(0, 12);
  const name = `${renderKey(subject, format, muted)}-${hash}`.replace(/[^a-z0-9-]/g, '-');
  const directory = rendersDirectory();
  const file = path.join(directory, `${name}.mp4`);
  if (existsSync(file)) {
    onProgress?.(1);
    return file;
  }

  const concurrency = renderConcurrency();
  const browserExecutable = chromeExecutable();
  const serveUrl = await bundleOnce();

  const run = randomBytes(4).toString('hex');
  const music = path.join(serveUrl, 'public/music', `${name}-${run}.wav`);
  await mkdir(directory, { recursive: true });
  // Renamed into place once complete, so a crash never leaves a half-written cache entry.
  const temporary = path.join(directory, `${name}-tmp-${run}.mp4`);
  try {
    if (!muted) {
      // The bundle's public folder is where the browser can load it from.
      await mkdir(path.dirname(music), { recursive: true });
      await writeFile(music, encodeWav(await composeGently(musicFor(subject))));
      inputProps.soundtrack = `music/${path.basename(music)}`;
    }

    const composition = await selectComposition({
      serveUrl,
      id: `${solo ? 'year' : 'battle'}-${format}`,
      inputProps,
      browserExecutable,
    });

    await renderMedia({
      serveUrl,
      composition,
      inputProps,
      outputLocation: temporary,
      codec: 'h264',
      crf: 20,
      // Encodes in two thirds of the time, into a smaller file, with no difference to see.
      x264Preset: 'veryfast',
      pixelFormat: 'yuv420p',
      // Without this a silent video still gets an (empty) audio track.
      muted,
      concurrency,
      browserExecutable,
      onProgress: ({ progress }) => onProgress?.(progress),
    });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
    await rm(music, { force: true });
  }
  // Failing to tidy up is worth a warning, not a lost video.
  await pruneRenders(directory, file).catch((error: unknown) => console.warn('Could not tidy the render cache', error));
  onProgress?.(1);
  return file;
}
