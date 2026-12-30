import { describe, expect, it } from 'vitest';
import { duel } from '../lib/battle/duel';
import { DURATION_IN_FRAMES, FPS } from '../lib/formats';
import { sampleStats } from '../lib/sample';
import { buildYearDays, deriveStats } from '../lib/stats/derive';
import { allBlows, FINALE } from '../video/battle/timing';
import { CUES } from '../video/shinobi/cues';
import { planBattleMusic, planMusic, type MusicPlan, type Sound } from './plan';

const stats = sampleStats(2026);
const empty = { ...stats, days: buildYearDays(2026, []), languages: [], repos: [], totals: { contributions: 0, commits: 0, pullRequests: 0, issues: 0, reviews: 0, privateContributions: 0 } };
const quiet = { ...empty, derived: deriveStats(empty) };
const [mona, ada] = [sampleStats(2026, 'mona'), sampleStats(2026, 'ada')];
const fight = duel(mona, ada);
const battle = planBattleMusic({ duel: fight, names: { a: 'mona', b: 'ada' }, fighters: { a: 'ember', b: 'tide' } });
const at = (plan: MusicPlan, frame: number, kind: Sound['kind']) => plan.sounds.filter((sound) => sound.kind === kind && Math.abs(sound.at * FPS - frame) < 0.01);

describe.each([
  ['a full year', planMusic(stats)],
  ['a quiet year', planMusic(quiet)],
  ['a battle', battle],
  ['a battle of quiet years', planBattleMusic({ duel: duel(quiet, quiet), names: { a: 'x', b: 'y' }, fighters: { a: 'volt', b: 'dusk' } })],
])('the score of %s', (_, plan) => {
  it('stays inside the video', () => {
    for (const { at: time, level, pan = 0 } of plan.sounds) {
      expect(time).toBeGreaterThanOrEqual(0);
      expect(time).toBeLessThan(DURATION_IN_FRAMES / FPS);
      expect(level).toBeGreaterThan(0);
      expect(Math.abs(pan)).toBeLessThanOrEqual(1);
    }
  });

  it('fills every section with chords and tune up to the next', () => {
    plan.sections.forEach((section, i) => {
      const next = plan.sections[i + 1]?.from ?? plan.home * 3;
      const until = section.from / 3 < plan.breath.from && next / 3 > plan.breath.from ? plan.breath.from * 3 : next;
      for (const part of [section.chords, section.tune]) {
        const beats = part.reduce((sum, [, length]) => sum + length, 0);
        expect(beats, `section ${i}`).toBeGreaterThan(until - section.from - 0.35);
      }
    });
  });
});

describe('planMusic', () => {
  it('marks the leap, the scroll, the release and the stamp', () => {
    const plan = planMusic(stats);
    expect(at(plan, 9, 'hand')).toHaveLength(1);
    expect(at(plan, CUES.techniqueRelease, 'sparkle')).toHaveLength(1);
    for (const frame of [CUES.scrollOpen, CUES.rankStamp]) expect(at(plan, frame, 'flourish'), `frame ${frame}`).toHaveLength(1);
  });

  it('jumps once for each rank earned and only taps the rest', () => {
    const jumps = (plan: MusicPlan) => CUES.rankClimb.filter((cue) => at(plan, cue, 'hand').length > 0).length;
    expect(jumps(planMusic(stats))).toBe(5);
    expect(jumps(planMusic(quiet))).toBe(1);
  });

  it('is different for different people', () => {
    const people = ['mona', 'ada', 'linus', 'grace', 'ken'].map((login) => planMusic(sampleStats(2026, login)));
    expect(new Set(people.map(({ groove, riff, bright }) => `${groove}${riff}${bright}`)).size).toBe(people.length);
    expect(planMusic(sampleStats(2026, 'mona'))).toEqual(people[0]);
  });
});

describe('planBattleMusic', () => {
  it('sounds every blow of the year on its frame', () => {
    const list = allBlows(fight);
    expect(list.length).toBeGreaterThan(12);
    const heard = { clash: 'clash', hit: 'clapper', ultimate: 'flourish' } as const;
    for (const { frame, kind } of list) expect(at(battle, frame, heard[kind]), `frame ${frame} ${kind}`).not.toHaveLength(0);
    expect(at(battle, FINALE.release, 'element')).toHaveLength(1);
  });
});
