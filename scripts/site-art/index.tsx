import { Composition, registerRoot } from 'remotion';
import { Village } from './Village';

registerRoot(() => (
  <>
    <Composition id="wide" component={Village} width={2400} height={1350} fps={30} durationInFrames={1} defaultProps={{ shape: 'wide' as const }} />
    <Composition id="tall" component={Village} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={{ shape: 'tall' as const }} />
  </>
));
