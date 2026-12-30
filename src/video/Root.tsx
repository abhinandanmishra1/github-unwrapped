import { Composition } from 'remotion';
import { FORMATS, FPS, type FormatId } from '../lib/formats';
import { sampleRival, sampleStats } from '../lib/sample';
import { Battle } from './battle/Battle';
import { BATTLE_FRAMES } from './battle/timing';
import './fonts';
import { DEFAULT_SITE_URL } from './text';
import { YEAR_FRAMES } from './timeline';
import { Unwrapped } from './Unwrapped';

const siteUrl = DEFAULT_SITE_URL;

/** Every video in every size: `year-story`, `battle-square` and so on. */
export function RemotionRoot() {
  return (
    <>
      {(Object.keys(FORMATS) as FormatId[]).map((format) => {
        const { width, height } = FORMATS[format];
        const size = { width, height, fps: FPS };
        return [
          <Composition key={`year-${format}`} id={`year-${format}`} component={Unwrapped} durationInFrames={YEAR_FRAMES} {...size} defaultProps={{ stats: sampleStats(2026), format, siteUrl }} />,
          <Composition key={`battle-${format}`} id={`battle-${format}`} component={Battle} durationInFrames={BATTLE_FRAMES} {...size} defaultProps={{ a: sampleStats(2026, 'mona'), b: sampleRival(2026, 'ada'), fighters: { a: 'ember', b: 'tide' }, format, siteUrl }} />,
        ];
      })}
    </>
  );
}
