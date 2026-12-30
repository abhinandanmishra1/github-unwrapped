import { AbsoluteFill, Sequence } from 'remotion';
import { DURATION_IN_FRAMES } from '../../lib/formats';
import { SampleBadge } from '../components/SampleBadge';
import '../fonts';
import { getLayout } from '../layout';
import { Soundtrack } from '../shinobi/Soundtrack';
import { FinalBlow } from './scenes/FinalBlow';
import { Fight } from './scenes/Fight';
import { Outcome } from './scenes/Outcome';
import { Versus } from './scenes/Versus';
import { FINALE, RESULT, ROUNDS } from './timing';
import type { BattleProps } from './types';

const SCENES = [
  { name: 'versus', from: 0, until: ROUNDS.from, Scene: Versus },
  { name: 'fight', from: ROUNDS.from, until: FINALE.from, Scene: Fight },
  { name: 'final-blow', from: FINALE.from, until: RESULT.from, Scene: FinalBlow },
  { name: 'outcome', from: RESULT.from, until: DURATION_IN_FRAMES, Scene: Outcome },
];

/** Two people's years as a duel. Its scenes cut hard on the beat, as a fight should. */
export function Battle(props: BattleProps) {
  return (
    <AbsoluteFill>
      {SCENES.map(({ name, from, until, Scene }) => (
        <Sequence key={name} name={name} from={from} durationInFrames={until - from}>
          <Scene {...props} />
        </Sequence>
      ))}
      <Soundtrack muted={props.muted} src={props.soundtrack} />
      {(props.a.isSample || props.b.isSample) && <SampleBadge layout={getLayout(props.format)} />}
    </AbsoluteFill>
  );
}
