// The moments where picture and music meet, as absolute frames. The scenes animate to these and
// scripts/compose-shinobi.ts composes to them, so moving one here means running `npm run compose`.
import { sceneStart } from '../timeline';

const missions = sceneStart('missions');
const technique = sceneStart('technique');
const promotion = sceneStart('promotion');

export const CUES = {
  /** The ink scroll snaps open: one deep drum. */
  scrollOpen: sceneStart('scroll') + 30,
  /** Each of the five mission scrolls gets its stamp, a beat and a half apart. */
  missionStamps: [30, 53, 75, 98, 120].map((offset) => missions + offset),
  /** The ninja starts to run: the accelerating drum roll begins. */
  dashStart: technique,
  /** The run is over: power gathers for four beats, and the music builds without a break. */
  gather: technique + 90,
  /** The technique goes off: the biggest hit of the piece. */
  techniqueRelease: technique + 130,
  /** One rising note per rank, evenly spaced so that the stamp lands as the eighth. */
  rankClimb: [3, 10, 17, 24, 31, 38, 45].map((offset) => promotion + offset),
  /** The final rank is stamped: gong and last chord. */
  rankStamp: promotion + 52,
} as const;
