'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FORMATS, type FormatId } from '../lib/formats';
import type { Order } from '../lib/order';
import { savedVideo, saveVideo } from './library';
import { recall, remember } from './memory';

export type Render =
  | { state: 'starting' }
  | { state: 'queued'; ahead: number }
  | { state: 'rendering'; progress: number }
  | {
      state: 'done';
      url: string;
      fileName: string;
      /** The video itself once it has arrived, null when it did not. */
      file?: Blob | null;
      /** Whether it will still be here after a refresh. */
      kept?: boolean;
      /** Made before the numbers changed. */
      outdated?: boolean;
    }
  | { state: 'error'; error: string };
export type Done = Extract<Render, { state: 'done' }>;

const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];
const POLL_MS = 1000;
/** Failed polls in a row before giving up: a phone may lose its signal for a moment. */
const MAX_MISSES = 5;
const OFFLINE = 'The connection dropped. Try again.';
/** The server forgets finished renders in time. */
const JOB_LIFE_MS = 24 * 60 * 60 * 1000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** A video depends on everything in its slug, so changing any of it starts afresh. */
const keyOf = (format: FormatId, { slug }: Order) => `${slug}:${format}`;

export const isBusy = (render: Render | undefined): boolean => render !== undefined && render.state !== 'done' && render.state !== 'error';
export const isReady = (render: Render | undefined): render is Done => render?.state === 'done' && !render.outdated;

function noteJob(key: string, job: { id: string; signature: string } | null): void {
  const jobs = Object.fromEntries(Object.entries(recall().jobs ?? {}).filter(([name, { at }]) => name !== key && Date.now() - at < JOB_LIFE_MS));
  remember({ jobs: job ? { ...jobs, [key]: { ...job, at: Date.now() } } : jobs });
}

/** Renders on the server, watched until they finish and then kept on this device. */
export function useRenders(order: Order) {
  const [renders, setRenders] = useState<Record<string, Render>>({});
  const known = useRef(renders);
  const pending = useRef(new Map<string, Promise<Done | null>>());
  const objectUrls = useRef<string[]>([]);
  const mounted = useRef(true);
  const latest = useRef(order);
  latest.current = order;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      for (const url of objectUrls.current.splice(0)) URL.revokeObjectURL(url);
    };
  }, []);

  const set = useCallback((key: string, render: Render | undefined) => {
    if (!mounted.current) return;
    const { [key]: _old, ...others } = known.current;
    known.current = render ? { ...others, [key]: render } : others;
    setRenders(known.current);
  }, []);

  /** Watches a render to its end. Null when it failed; `quiet` leaves out saying so. */
  const watch = useCallback(
    async (id: string, format: FormatId, { slug, signature, title, path }: Order, quiet = false): Promise<Done | null> => {
      const key = `${slug}:${format}`;
      const fail = (error: string) => {
        noteJob(key, null);
        set(key, quiet ? undefined : { state: 'error', error });
        return null;
      };
      for (let misses = 0; mounted.current; ) {
        const response = await fetch(`/api/render/${id}`).catch(() => null);
        const status = response && (await response.json().catch(() => null));
        if (!response || !status || response.status >= 500) {
          if (++misses >= MAX_MISSES) return fail(OFFLINE);
        } else {
          misses = 0;
          if (!response.ok || status.state === 'error') return fail(status.error ?? 'The render broke. Try again.');
          if (status.state === 'done') {
            const done: Done = { state: 'done', url: status.url, fileName: `github-unwrapped-${slug}-${format}.mp4` };
            set(key, done);
            // Kept in the background: the download need not wait for it.
            void (async () => {
              const video = await fetch(done.url).catch(() => null);
              const file = video?.ok ? await video.blob().catch(() => null) : null;
              set(key, { ...done, file });
              if (!file) return;
              const kept = await saveVideo({ id: key, signature, title, path, size: FORMATS[format].label, fileName: done.fileName, savedAt: Date.now(), file });
              noteJob(key, null);
              set(key, { ...done, file, kept });
            })();
            return done;
          }
          set(key, status.state === 'queued' ? { state: 'queued', ahead: status.ahead ?? 0 } : { state: 'rendering', progress: status.progress });
        }
        await wait(POLL_MS);
      }
      return null;
    },
    [set],
  );

  /** One watcher for each video, however often it is asked for. */
  const once = useCallback((key: string, work: () => Promise<Done | null>): Promise<Done | null> => {
    const running = pending.current.get(key);
    if (running) return running;
    const promise = work().finally(() => pending.current.delete(key));
    pending.current.set(key, promise);
    return promise;
  }, []);

  // What an earlier visit left: finished videos, and renders that were still on their way.
  useEffect(() => {
    const current = latest.current;
    let stale = false;
    void (async () => {
      const jobs = recall().jobs ?? {};
      for (const format of FORMAT_IDS) {
        const key = keyOf(format, current);
        const saved = await savedVideo(key);
        if (stale || known.current[key] || pending.current.has(key)) continue;
        if (saved) {
          const url = URL.createObjectURL(saved.file);
          objectUrls.current.push(url);
          set(key, { state: 'done', url, fileName: saved.fileName, file: saved.file, kept: true, outdated: saved.signature !== current.signature });
        }
        const job = jobs[key];
        if (job && job.signature === current.signature && Date.now() - job.at < JOB_LIFE_MS) void once(key, () => watch(job.id, format, current, true));
      }
    })();
    return () => {
      stale = true;
    };
  }, [order.slug, order.signature, once, set, watch]);

  /** Resolves to the finished video, or null when it failed. */
  const start = useCallback(
    (format: FormatId): Promise<Done | null> => {
      const current = latest.current;
      const key = keyOf(format, current);
      return once(key, async () => {
        set(key, { state: 'starting' });
        const fail = (error: string) => {
          set(key, { state: 'error', error });
          return null;
        };
        const created = await fetch('/api/render', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...current.body, format }),
        }).catch(() => null);
        if (!created) return fail(OFFLINE);
        const job = await created.json().catch(() => ({}));
        if (!created.ok || !job.id) return fail(job.error ?? 'The render did not start. Try again.');
        noteJob(key, { id: job.id, signature: current.signature });
        return watch(job.id, format, current);
      });
    },
    [once, set, watch],
  );

  const get = (format: FormatId): Render | undefined => renders[keyOf(format, order)];
  return { get, start };
}

/** Saves a finished video through the browser's own download. */
export function save({ url, fileName }: { url: string; fileName: string }): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
}

/** What a button or progress line says while a video is on its way. */
export function progressText(render: Render): string {
  switch (render.state) {
    case 'starting':
      return 'Starting…';
    case 'queued':
      return render.ahead > 1 ? `${render.ahead} videos ahead of this one` : 'Next in line';
    case 'rendering':
      return `Rendering, ${Math.round(render.progress * 100)}%`;
    case 'done':
      return render.outdated ? 'From older numbers' : 'Ready';
    case 'error':
      return render.error;
  }
}
