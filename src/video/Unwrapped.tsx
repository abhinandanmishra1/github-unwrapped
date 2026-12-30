import type { ComponentType } from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import type { FormatId } from '../lib/formats';
import type { UnwrappedStats } from '../lib/stats/types';
import { SampleBadge } from './components/SampleBadge';
import './fonts';
import { getLayout } from './layout';
import { Backdrop } from './shinobi/components/Backdrop';
import { Missions } from './shinobi/scenes/Missions';
import { Promotion } from './shinobi/scenes/Promotion';
import { Scroll } from './shinobi/scenes/Scroll';
import { Technique } from './shinobi/scenes/Technique';
import { TrainingPath } from './shinobi/scenes/TrainingPath';
import { Villages } from './shinobi/scenes/Villages';
import { Soundtrack } from './shinobi/Soundtrack';
import { CROSSFADE_FRAMES, sceneStart, sceneWindow, TIMELINE, type SceneId } from './timeline';

export type UnwrappedProps = {
  stats: UnwrappedStats;
  format: FormatId;
  /** Shown at the end; passed in because the video bundle cannot read the server's env. */
  siteUrl?: string;
  /** Leaves the soundtrack out. */
  muted?: boolean;
  /** The person's own music: a URL, or a file in the public folder. Defaults to the sample's. */
  soundtrack?: string;
};

const SCENES: Record<SceneId, ComponentType<UnwrappedProps>> = {
  scroll: Scroll,
  training: TrainingPath,
  villages: Villages,
  missions: Missions,
  technique: Technique,
  promotion: Promotion,
};

/** These paint the whole frame themselves once they have faded in: the backdrop is not seen, and slow to draw. */
const COVERED = [
  { from: sceneStart('villages') + CROSSFADE_FRAMES, until: sceneStart('missions') },
  { from: sceneStart('technique') + CROSSFADE_FRAMES, until: sceneStart('promotion') },
];

/** One person's year. */
export function Unwrapped(props: UnwrappedProps) {
  const frame = useCurrentFrame();
  const covered = COVERED.some(({ from, until }) => frame >= from && frame <= until);
  return (
    <AbsoluteFill>
      {!covered && <Backdrop seed={props.stats.login} />}
      {/* Each scene stays mounted CROSSFADE_FRAMES into the next, which fades in over it. */}
      {TIMELINE.map(({ id }) => {
        const Scene = SCENES[id];
        const { from, durationInFrames } = sceneWindow(id);
        return (
          <Sequence key={id} name={id} from={from} durationInFrames={durationInFrames}>
            <Scene {...props} />
          </Sequence>
        );
      })}
      <Soundtrack muted={props.muted} src={props.soundtrack} />
      {props.stats.isSample && <SampleBadge layout={getLayout(props.format)} />}
    </AbsoluteFill>
  );
}
