'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FORMATS, type FormatId } from '../lib/formats';
import type { Order } from '../lib/order';
import { savedVideo, saveVideo } from './library';
import { Line, type Status } from './line';

export type Render =
  | Status
  | {
      state: 'done';
      url: string;
      fileName: string;
      file: Blob;
      /** Whether it will still be here after a refresh. */
      kept: boolean;
      /** Made before the numbers changed. */
      outdated?: boolean;
    }
  | { state: 'error'; error: string };
export type Done = Extract<Render, { state: 'done' }>;

const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];

/** A video depends on everything in its slug, so changing any of it starts afresh. */
const keyOf = (format: FormatId, { slug }: Order) => `${slug}:${format}`;

/** Whether somebody is waiting for it. Getting one ready on the side does not count. */
export const isBusy = (render: Render | undefined): boolean => (render?.state === 'queued' || render?.state === 'rendering') && render.eager;
export const isReady = (render: Render | undefined): render is Done => render?.state === 'done' && !render.outdated;

function explain(error: unknown): string {
  console.error(error);
  if ((error as Error | null)?.name === 'CannotMakeVideos' || typeof VideoEncoder === 'undefined') {
    return 'This browser cannot make videos. Open this page in an up-to-date Chrome, Edge, Safari or Firefox.';
  }
  return 'The video could not be finished. Close other heavy tabs and try again.';
}

/** Phones low on memory or data do nothing that was not asked for. */
function isSpare(): boolean {
  const { connection, deviceMemory = 8 } = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  return typeof VideoEncoder !== 'undefined' && !connection?.saveData && deviceMemory >= 4;
}

/** Videos made in this browser, one at a time, and then kept on this device. */
export function useRenders(order: Order) {
  const [renders, setRenders] = useState<Record<string, Render>>({});
  const known = useRef(renders);
  const objectUrls = useRef<string[]>([]);
  const latest = useRef(order);
  latest.current = order;

  const set = useCallback((key: string, render: Render | undefined) => {
    const { [key]: _old, ...others } = known.current;
    known.current = render ? { ...others, [key]: render } : others;
    setRenders(known.current);
  }, []);
  const line = useRef<Line<Done>>(null);
  line.current ??= new Line<Done>(set);

  useEffect(() => {
    const work = line.current!;
    // Leaving would lose the video somebody is waiting for.
    const ask = (event: BeforeUnloadEvent) => work.busy && event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => {
      window.removeEventListener('beforeunload', ask);
      work.drop({ eager: true });
      for (const url of objectUrls.current.splice(0)) URL.revokeObjectURL(url);
    };
  }, []);

  /** What an earlier visit left. */
  const restore = useCallback(
    async (format: FormatId, current: Order): Promise<void> => {
      const key = keyOf(format, current);
      if (known.current[key]) return;
      const saved = await savedVideo(key);
      if (!saved || known.current[key]) return;
      const url = URL.createObjectURL(saved.file);
      objectUrls.current.push(url);
      set(key, { state: 'done', url, fileName: saved.fileName, file: saved.file, kept: true, outdated: saved.signature !== current.signature });
    },
    [set],
  );
  useEffect(() => {
    for (const format of FORMAT_IDS) void restore(format, latest.current);
  }, [order.slug, order.signature, restore]);

  const make = useCallback(
    (format: FormatId, eager: boolean): Promise<Done | null> => {
      const current = latest.current;
      const key = keyOf(format, current);
      const before = known.current[key];
      return line
        .current!.add(key, eager, async (control, onProgress) => {
          const { makeVideo } = await import('./makeVideo');
          const file = await makeVideo(current, format, control, onProgress);
          const url = URL.createObjectURL(file);
          objectUrls.current.push(url);
          const fileName = `github-unwrapped-${current.slug}-${format}.${file.type.includes('webm') ? 'webm' : 'mp4'}`;
          const done: Done = { state: 'done', url, fileName, file, kept: false };
          set(key, done);
          const { signature, title, path } = current;
          // Kept in the background: the download need not wait for it.
          void saveVideo({ id: key, signature, title, path, size: FORMATS[format].label, fileName, savedAt: Date.now(), file }).then((kept) => known.current[key] === done && set(key, { ...done, kept }));
          return done;
        })
        .then(
          (done) => {
            // Dropped: back to what there was.
            if (!done) set(key, before?.state === 'done' ? before : undefined);
            return done;
          },
          (error: unknown) => {
            const status = known.current[key];
            const awaited = status?.state === 'rendering' && status.eager;
            const text = explain(error);
            // Nobody asked for it yet, so nobody needs to hear that it failed.
            set(key, awaited ? { state: 'error', error: text } : undefined);
            return null;
          },
        );
    },
    [set],
  );

  /** Resolves to the finished video, or null when it failed. */
  const start = useCallback((format: FormatId) => make(format, true), [make]);

  /** Gets a video ready before it is asked for, while nothing else needs the processor. Returns how to stop. */
  const prepare = useCallback(
    (format: FormatId): (() => void) => {
      let stopped = false;
      void restore(format, latest.current).then(() => {
        if (stopped || !isSpare() || known.current[keyOf(format, latest.current)]?.state === 'done') return;
        void make(format, false);
      });
      return () => {
        stopped = true;
        line.current!.drop();
      };
    },
    [make, restore],
  );
  const hold = useCallback((held: boolean) => line.current!.hold(held), []);

  const get = (format: FormatId): Render | undefined => renders[keyOf(format, order)];
  return { get, start, prepare, hold };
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

const timeLeft = (seconds: number) => (seconds >= 90 ? `about ${Math.round(seconds / 60)} minutes left` : seconds >= 10 ? `about ${Math.round(seconds / 5) * 5} seconds left` : 'a few seconds left');

/** What a button or progress line says while a video is on its way. */
export function progressText(render: Render): string {
  switch (render.state) {
    case 'queued':
      return render.eager ? 'Next in line' : 'Waiting';
    case 'rendering': {
      const percent = `${Math.floor(render.progress * 100)}%`;
      if (render.paused) return `${percent}, goes on after the preview`;
      if (!render.eager) return `Getting ready, ${percent}`;
      return render.left === null ? `${percent}` : `${percent}, ${timeLeft(render.left)}`;
    }
    case 'done':
      return render.outdated ? 'From older numbers' : 'Ready';
    case 'error':
      return render.error;
  }
}
