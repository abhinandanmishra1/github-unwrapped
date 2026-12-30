'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { duel, type Side } from '../lib/battle/duel';
import type { FighterId } from '../lib/battle/fighters';
import { battleOrder } from '../lib/order';
import { battlePath, buildBattleCaption, profilePath } from '../lib/share';
import type { UnwrappedStats } from '../lib/stats/types';
import { planBattleMusic } from '../music/plan';
import { shortNames } from '../video/battle/names';
import { BattleSummary } from './BattleSummary';
import { CharacterCard } from './CharacterCard';
import { FighterPicker } from './FighterPicker';
import { recall, remember } from './memory';
import { Studio } from './Studio';
import { useMusic } from './useMusic';

const BattlePreview = dynamic(() => import('./BattlePreview'), { ssr: false, loading: () => <div className="screen screen-empty">Loading the fight…</div> });

type BattleStudioProps = { a: UnwrappedStats; b: UnwrappedStats; initialFighters: Record<Side, FighterId>; years: number[]; siteUrl?: string };

export function BattleStudio({ a, b, initialFighters, years, siteUrl }: BattleStudioProps) {
  const router = useRouter();
  const [fighters, setFighters] = useState(initialFighters);
  const [sound, setSound] = useState(true);
  useEffect(() => setSound(recall().sound ?? true), []);

  const names = useMemo(() => shortNames(a, b), [a, b]);
  const plan = useMemo(() => planBattleMusic({ duel: duel(a, b), names, fighters }), [a, b, names, fighters]);
  const music = useMusic(plan, sound);
  const { year } = a;
  const sample = a.isSample || b.isSample;
  const logins = { a: a.login, b: b.login };
  const pathFor = (options: { year?: number; fighters?: Record<Side, FighterId> }) => battlePath(logins, { year, fighters, sample, ...options });
  const path = pathFor({});
  const order = useMemo(() => battleOrder(a, b, { fighters, muted: !sound, path }), [a, b, fighters, sound, path]);

  const pick = (next: Record<Side, FighterId>) => {
    setFighters(next);
    window.history.replaceState(null, '', pathFor({ fighters: next }));
  };

  return (
    <Studio
      home={{ href: '/#battle', label: 'Another battle' }}
      title={`${names.a} vs ${names.b}`}
      year={year}
      years={years}
      logins={[a.login, b.login]}
      onYear={(next) => router.push(pathFor({ year: next }))}
      sampleNote={sample ? `Sample data: these numbers are made up, not @${a.login}’s or @${b.login}’s.` : null}
      order={order}
      sound={{
        on: sound,
        onChange: (on) => {
          setSound(on);
          remember({ sound: on });
        },
        about: 'The music follows the fight: every blow and clash lands where the two years meet.',
      }}
      caption={buildBattleCaption(a, b)}
      siteUrl={siteUrl}
      screen={(format) => <BattlePreview a={a} b={b} fighters={fighters} format={format} muted={!sound} music={music} siteUrl={siteUrl} />}
      controls={
        <div className="rosters">
          <FighterPicker side="a" label={`${names.a} fights as`} fighters={fighters} onChange={pick} />
          <FighterPicker side="b" label={`${names.b} fights as`} fighters={fighters} onChange={pick} />
        </div>
      }
    >
      <BattleSummary a={a} b={b} fighters={fighters} />
      <div className="characters">
        <CharacterCard stats={a} whose={names.a} />
        <CharacterCard stats={b} whose={names.b} />
      </div>
      <div className="row">
        {[a, b].map((stats) => (
          <Link key={stats.login} className="button button-quiet" href={profilePath(stats.login, { year, sample })}>
            {stats === a ? names.a : names.b}’s own year
          </Link>
        ))}
      </div>
    </Studio>
  );
}
