import { Composition } from 'remotion';
import { DURATION_IN_FRAMES, FORMATS, FPS, type FormatId } from '../lib/formats';
import { sampleRival, sampleStats } from '../lib/sample';
import { Battle } from './battle/Battle';
import './fonts';
import { DEFAULT_SITE_URL } from './text';
import { Unwrapped } from './Unwrapped';

const siteUrl = DEFAULT_SITE_URL;

/** Every video in every size: `year-story`, `battle-square` and so on. */
export function RemotionRoot() {
  return (
    <>
      {(Object.keys(FORMATS) as FormatId[]).map((format) => {
        const { width, height } = FORMATS[format];
        const size = { width, height, fps: FPS, durationInFrames: DURATION_IN_FRAMES };
        return [
          <Composition key={`year-${format}`} id={`year-${format}`} component={Unwrapped} {...size} defaultProps={{ stats: sampleStats(2026), format, siteUrl }} />,
          <Composition key={`battle-${format}`} id={`battle-${format}`} component={Battle} {...size} defaultProps={{ a: sampleStats(2026, 'mona'), b: sampleRival(2026, 'ada'), fighters: { a: 'ember', b: 'tide' }, format, siteUrl }} />,
        ];
      })}
    </>
  );
}
