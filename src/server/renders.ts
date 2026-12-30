// The one render queue shared by the API routes.
import path from 'node:path';
import type { FormatId } from '../lib/formats';
import { createQueue } from './queue';
import { renderKey, renderVideo, type Subject } from './render';
import { singleton } from './singleton';

/** More waiting renders than this would keep the last person waiting far too long. */
const MAX_WAITING = 20;

const queue = singleton('render-queue', () => createQueue(1));

/** Starts a render, or joins the same one already on its way. Null when the queue is full. */
export function startRender(subject: Subject, { format, muted }: { format: FormatId; muted: boolean }): { id: string } | null {
  const key = renderKey(subject, format, muted);
  if (!queue.has(key) && queue.waiting() >= MAX_WAITING) return null;
  return queue.enqueue(key, (onProgress) => renderVideo({ ...subject, format, muted, onProgress }));
}

export type RenderStatus = {
  state: 'queued' | 'rendering' | 'done' | 'error';
  /** 0 to 1 */
  progress: number;
  /** Renders to finish before this one starts. */
  ahead?: number;
  /** Where to download the finished video. */
  url?: string;
  error?: string;
};

export function renderStatus(id: string): RenderStatus | undefined {
  const status = queue.status(id);
  if (!status) return undefined;
  const { state, progress, ahead, file, error } = status;
  if (error) console.error(`Render ${id} failed: ${error}`);
  return {
    state,
    progress,
    ...(ahead !== undefined && { ahead }),
    ...(file && { url: `/api/video/${path.basename(file)}` }),
    ...(error && { error: 'The render broke. Try again in a moment.' }),
  };
}
