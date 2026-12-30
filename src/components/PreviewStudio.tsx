'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { soloOrder } from '../lib/order';
import { buildCaption, profilePath } from '../lib/share';
import type { UnwrappedStats } from '../lib/stats/types';
import { planMusic } from '../music/plan';
import { ChallengeForm } from './ChallengeForm';
import { CharacterCard } from './CharacterCard';
import { recall, remember } from './memory';
import { StatsSummary } from './StatsSummary';
import { Studio } from './Studio';
import { useMusic } from './useMusic';

// The video code is large and draws on canvases, so it loads in the browser only.
const Preview = dynamic(() => import('./Preview'), { ssr: false, loading: () => <div className="screen screen-empty">Loading the film…</div> });

/** One person's year. */
export function PreviewStudio({ stats, years, siteUrl }: { stats: UnwrappedStats; years: number[]; siteUrl?: string }) {
  const router = useRouter();
  const [sound, setSound] = useState(true);
  useEffect(() => setSound(recall().sound ?? true), []);

  const { login, name, year, isSample: sample } = stats;
  const plan = useMemo(() => planMusic(stats), [stats]);
  const music = useMusic(plan, sound);
  const path = profilePath(login, { year, sample });
  const order = useMemo(() => soloOrder(stats, { muted: !sound, path }), [stats, sound, path]);

  return (
    <Studio
      home={{ href: '/', label: 'Another username' }}
      title={`${name}’s ${year} in code`}
      year={year}
      years={years}
      logins={[login]}
      onYear={(next) => router.push(profilePath(login, { year: next, sample }))}
      sampleNote={sample ? `Sample data: these numbers are made up, not @${login}’s.` : null}
      order={order}
      sound={{
        on: sound,
        onChange: (on) => {
          setSound(on);
          remember({ sound: on });
        },
        about: `The music is composed from ${sample ? 'the sample' : `@${login}’s`} year: every month, mission and streak day is in it.`,
      }}
      caption={buildCaption(stats)}
      siteUrl={siteUrl}
      screen={(format) => <Preview stats={stats} format={format} muted={!sound} music={music} siteUrl={siteUrl} />}
    >
      <CharacterCard stats={stats} />
      <ChallengeForm login={login} year={year} sample={sample} />
      <StatsSummary stats={stats} />
    </Studio>
  );
}
