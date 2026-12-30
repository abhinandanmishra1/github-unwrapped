'use client';

import { useEffect, useState } from 'react';
import score from '../../scripts/shinobi-music.json';
import { hash } from '../lib/order';
import type { MusicPlan } from '../music/plan';
import { savedMusic, saveMusic } from './library';

export type Music = { state: 'off' | 'composing' | 'failed' } | { state: 'ready'; url: string };

/** The plan's music, composed in the browser while `wanted`, and kept for the next visit. */
export function useMusic(plan: MusicPlan, wanted: boolean): Music {
  const [music, setMusic] = useState<Music>({ state: 'off' });
  const [asked, setAsked] = useState(false);
  // Once asked for, it is kept, so that switching sound off and on again is instant.
  useEffect(() => {
    if (wanted) setAsked(true);
  }, [wanted]);

  useEffect(() => {
    if (!asked) return;
    let url = '';
    let worker: Worker | undefined;
    let stale = false;
    setMusic({ state: 'composing' });
    // The score's own fingerprint is in the name, so that new code composes anew.
    const id = hash(score.score + JSON.stringify(plan));
    const play = (wav: ArrayBuffer) => {
      url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
      setMusic({ state: 'ready', url });
    };
    void savedMusic(id).then((kept) => {
      if (stale) return;
      if (kept) return play(kept);
      worker = new Worker(new URL('./music.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
        play(data);
        void saveMusic(id, data);
        worker?.terminate();
      };
      worker.onerror = () => setMusic({ state: 'failed' });
      worker.postMessage(plan);
    });
    return () => {
      stale = true;
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
    };
  }, [asked, plan]);
  return music;
}
