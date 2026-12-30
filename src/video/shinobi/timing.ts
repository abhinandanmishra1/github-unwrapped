// When things happen in the shinobi scenes, for one person's data. The scenes draw to these frames
// and the music is composed to them, so what is seen and what is heard cannot drift apart.
import type { ShinobiProfile } from '../../lib/shinobi/profile';
import type { VillageId } from '../../lib/shinobi/villages';
import type { UnwrappedStats } from '../../lib/stats/types';
import { sceneStart } from '../timeline';
import { CUES } from './cues';
import { stampCues } from './ladder';

/** Moments in the opening: the leap from the roof, then the slams that follow the scroll opening. */
export const OPENING = { leap: 9, year: CUES.scrollOpen + 15, seal: CUES.scrollOpen + 30 };

/** The runner jumps this many frames before the breath. */
export const DASH_LEAP = 7;
/** The technique's name and the best day, in frames after the release. */
export const NAMED = { move: 9, best: 24 };

/** Frames between the villages lighting up. The music plays three beats to every two of these. */
export const BEAT_FRAMES = 15;

/** The climb up the lantern path, in frames of its scene. */
export const CLIMB = { start: BEAT_FRAMES, end: BEAT_FRAMES * 11 };

/** Absolute frame at which the climb has covered `progress` (0..1) of the year; it eases in and out. */
export function climbFrame(progress: number): number {
  const eased = Math.acos(1 - 2 * Math.min(Math.max(progress, 0), 1)) / Math.PI;
  return sceneStart('training') + CLIMB.start + (CLIMB.end - CLIMB.start) * eased;
}

/** When each village lights up, in frames of its scene: one a beat, smallest first, home last. Others sleep. */
export function villageWakes({ villages, home }: ShinobiProfile): Map<VillageId, number> {
  const waking = villages.filter(({ id, share }) => id !== home && share > 0).sort((a, b) => a.share - b.share);
  const wakes = new Map(waking.map(({ id }, i) => [id, (i + 1) * BEAT_FRAMES]));
  return wakes.set(home, Math.max(waking.length + 1, 2) * BEAT_FRAMES);
}

/** The top repos, most commits first, each with the absolute frame of its stamp: the best comes last. */
export function stampedMissions(repos: UnwrappedStats['repos']): { repo: UnwrappedStats['repos'][number]; stamp: number }[] {
  const top = [...repos].sort((a, b) => b.contributions - a.contributions).slice(0, CUES.missionStamps.length);
  const hits = stampCues(top.length).reverse();
  return top.map((repo, i) => ({ repo, stamp: CUES.missionStamps[hits[i]] }));
}

/** How the dash gathers speed: distance is time to this power. */
export const DASH_POWER = 1.55;
/** The whole streak has been counted by this share of the way, so that its number can be read. */
export const DASH_COUNTED = 0.8;
/** More lanterns than this would run together. */
const MAX_LANTERNS = 40;

/** Lanterns along the dash, one for each day of the streak, as shares of the way. */
export function dashLanterns(streak: number): number[] {
  const count = Math.min(Math.max(streak, 0), MAX_LANTERNS);
  return Array.from({ length: count }, (_, i) => (DASH_COUNTED * (i + 1)) / count);
}

/** Absolute frame at which the runner has covered `share` of the way. */
export function dashFrame(share: number): number {
  return CUES.dashStart + (CUES.breath - CUES.dashStart) * share ** (1 / DASH_POWER);
}
