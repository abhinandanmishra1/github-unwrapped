// Renders one video to an MP4 file with Remotion's own renderer. The website makes the same videos in the browser.
import { randomBytes } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import type { FormatId } from '../src/lib/formats';
import type { Subject } from '../src/lib/order';
import { SITE_URL } from '../src/lib/site';
import { compose, encodeWav } from '../src/music/compose';
import { planFor } from '../src/music/plan';
import { chromeExecutable } from './browser';

let bundled: Promise<string> | undefined;

/** Bundles the video once per process; a failure is forgotten so that a later call retries. */
function bundleOnce(): Promise<string> {
  bundled ??= bundle({
    entryPoint: path.join(process.cwd(), 'src/video/index.ts'),
    publicDir: path.join(process.cwd(), 'public'),
  }).catch((error: unknown) => {
    bundled = undefined;
    throw error;
  });
  return bundled;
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

type FilmOptions = {
  subject: Subject;
  format: FormatId;
  muted: boolean;
  /** Where the MP4 goes. */
  output: string;
  /** 0 to 1 */
  onProgress?: (progress: number) => void;
};

export async function film({ subject, format, muted, output, onProgress }: FilmOptions): Promise<void> {
  const concurrency = renderConcurrency();
  const browserExecutable = chromeExecutable();
  const serveUrl = await bundleOnce();
  const inputProps: Record<string, unknown> = { ...subject, format, muted, siteUrl: SITE_URL };

  const run = randomBytes(4).toString('hex');
  // The bundle's public folder is where the browser can load it from.
  const music = path.join(serveUrl, 'public/music', `${run}.wav`);
  // Renamed into place once complete, so a crash never leaves half a video.
  const temporary = `${output}.${run}.mp4`;
  await mkdir(path.dirname(output), { recursive: true });
  try {
    if (!muted) {
      await mkdir(path.dirname(music), { recursive: true });
      await writeFile(music, encodeWav(compose(planFor(subject))));
      inputProps.soundtrack = `music/${path.basename(music)}`;
    }
    const composition = await selectComposition({ serveUrl, id: `${'stats' in subject ? 'year' : 'battle'}-${format}`, inputProps, browserExecutable });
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
    await rename(temporary, output);
  } finally {
    await rm(temporary, { force: true });
    await rm(music, { force: true });
  }
}
