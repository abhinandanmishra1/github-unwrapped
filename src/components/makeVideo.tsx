'use client';

// Makes the video file in the visitor's own browser: nothing is uploaded, and no server has to do it.
// Loaded only when it is needed, as the encoders are large.
import { Audio } from '@remotion/media';
import { canRenderMediaOnWeb, renderMediaOnWeb, webRendererController } from '@remotion/web-renderer';
import type { ComponentType } from 'react';
import { FORMATS, FPS, type FormatId } from '../lib/formats';
import type { Order } from '../lib/order';
import { SITE_URL } from '../lib/site';
import { planFor } from '../music/plan';
import { Battle } from '../video/battle/Battle';
import { BATTLE_FRAMES } from '../video/battle/timing';
import { YEAR_FRAMES } from '../video/timeline';
import { Unwrapped } from '../video/Unwrapped';
import { composed } from './composing';
import type { Control, Progress } from './line';

/** Bits a second. Every site encodes the video again, so it should arrive with some to spare. */
const VIDEO_BITRATE = 10_000_000;
const AUDIO_BITRATE = 192_000;

/** Best first: only MP4 is taken everywhere, but any video is better than none. */
const KINDS = [
  { container: 'mp4', videoCodec: 'h264', audioCodec: 'aac' },
  { container: 'webm', videoCodec: 'vp9', audioCodec: 'opus' },
  { container: 'webm', videoCodec: 'vp8', audioCodec: 'opus' },
] as const;

class CannotMakeVideos extends Error {
  override name = 'CannotMakeVideos';
}

type FilmProps = Record<string, unknown> & { film: ComponentType<any>; soundtrack: string | null };

/** The browser renderer reads sound from this kind of element only. */
function WithSound({ film: Film, soundtrack, ...props }: FilmProps) {
  return (
    <>
      <Film {...props} muted />
      {soundtrack && <Audio src={soundtrack} />}
    </>
  );
}

export async function makeVideo({ subject, muted }: Order, format: FormatId, control: Control, onProgress: (progress: Progress) => void): Promise<Blob> {
  const { width, height } = FORMATS[format];
  let kind: (typeof KINDS)[number] | undefined;
  for (const candidate of KINDS) {
    const { canRender } = await canRenderMediaOnWeb({ ...candidate, width, height, muted, videoBitrate: VIDEO_BITRATE, audioBitrate: AUDIO_BITRATE, outputTarget: 'arraybuffer' });
    if (canRender) {
      kind = candidate;
      break;
    }
  }
  if (!kind) throw new CannotMakeVideos();

  const soundtrack = muted ? null : URL.createObjectURL(new Blob([await composed(planFor(subject))], { type: 'audio/wav' }));
  const solo = 'stats' in subject;
  const inputProps: FilmProps = { film: solo ? Unwrapped : Battle, soundtrack, ...subject, format, siteUrl: SITE_URL };
  const controller = webRendererController();
  control.onPause(() => (control.paused ? controller.pause() : controller.resume()));
  try {
    const { getBlob } = await renderMediaOnWeb({
      composition: { id: solo ? 'year' : 'battle', component: WithSound, defaultProps: inputProps, durationInFrames: solo ? YEAR_FRAMES : BATTLE_FRAMES, fps: FPS, width, height },
      inputProps,
      ...kind,
      muted,
      videoBitrate: VIDEO_BITRATE,
      audioBitrate: AUDIO_BITRATE,
      outputTarget: 'arraybuffer',
      licenseKey: 'free-license',
      logLevel: 'warn',
      controller,
      signal: control.signal,
      onProgress: ({ progress, renderEstimatedTime }) => onProgress({ progress, left: progress > 0.03 ? Math.ceil(renderEstimatedTime / 1000) : null }),
    });
    return await getBlob();
  } finally {
    if (soundtrack) URL.revokeObjectURL(soundtrack);
  }
}
