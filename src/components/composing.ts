'use client';

import score from '../../scripts/shinobi-music.json';
import { hash } from '../lib/order';
import type { MusicPlan } from '../music/plan';
import { savedMusic, saveMusic } from './library';

const underway = new Map<string, Promise<ArrayBuffer>>();

function inWorker(plan: MusicPlan): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./music.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
      worker.terminate();
      resolve(data);
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error('The music could not be composed'));
    };
    worker.postMessage(plan);
  });
}

/** The plan's music as a WAV file: kept from an earlier visit, or composed off the page's own thread. */
export function composed(plan: MusicPlan): Promise<ArrayBuffer> {
  // The score's own fingerprint is in the name, so that new code composes anew.
  const id = hash(score.score + JSON.stringify(plan));
  let wav = underway.get(id);
  if (!wav) {
    wav = savedMusic(id).then(async (kept) => {
      if (kept) return kept;
      const made = await inWorker(plan);
      void saveMusic(id, made);
      return made;
    });
    underway.set(id, wav);
    // Kept by the browser from here on; a failure may not happen twice.
    void wav.catch(() => {}).then(() => underway.delete(id));
  }
  return wav;
}
