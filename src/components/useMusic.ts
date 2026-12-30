'use client';

import { useEffect, useState } from 'react';
import type { MusicPlan } from '../music/plan';
import { composed } from './composing';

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
    let stale = false;
    setMusic({ state: 'composing' });
    composed(plan).then(
      (wav) => {
        if (stale) return;
        url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
        setMusic({ state: 'ready', url });
      },
      () => !stale && setMusic({ state: 'failed' }),
    );
    return () => {
      stale = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [asked, plan]);
  return music;
}
