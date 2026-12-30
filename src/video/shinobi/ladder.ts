// Pure timing for the mission stamps and the climb through the ranks.
import { RANKS, type RankId } from '../../lib/shinobi/rank';
import { CUES } from './cues';

/** Frames from each climbing note to the stamp. */
const LEADS = CUES.rankClimb.map((cue) => CUES.rankStamp - cue);

/** How many rungs the climbing light has reached, 0 to 7, when the stamp lands on `stampFrame`. */
export function rungsLit(frame: number, stampFrame: number): number {
  return LEADS.filter((lead) => frame >= stampFrame - lead).length;
}

/** The rank held at `frame`: one rung per note, never past the final rank, and settled by the stamp. */
export function ladderRankAt(frame: number, finalRank: RankId, stampFrame: number): RankId {
  if (frame >= stampFrame) return finalRank;
  const last = RANKS.findIndex(({ id }) => id === finalRank);
  return RANKS[Math.min(Math.max(rungsLit(frame, stampFrame) - 1, 0), last)].id;
}

/** Which of the five stamp hits each of `count` missions takes, spread over the scene. */
export function stampCues(count: number): number[] {
  const last = CUES.missionStamps.length - 1;
  // A lone mission waits for the second hit, so there is time to read it first.
  if (count === 1) return [1];
  return Array.from({ length: Math.min(count, last + 1) }, (_, i) => Math.round((i * last) / (Math.min(count, last + 1) - 1)));
}
