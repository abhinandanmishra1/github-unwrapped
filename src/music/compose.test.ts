import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fingerprint, FINGERPRINT_FILE } from '../../scripts/compose-sample';
import { duel } from '../lib/battle/duel';
import { FPS } from '../lib/formats';
import { BATTLE_FRAMES, FINALE } from '../video/battle/timing';
import { sampleStats } from '../lib/sample';
import { CUES } from '../video/shinobi/cues';
import { YEAR_FRAMES } from '../video/timeline';
import { compose, composeGently, encodeWav, type Track } from './compose';
import { planBattleMusic, planMusic } from './plan';

const RATE = 44100;
const plan = planMusic(sampleStats(2026));
const battle = planBattleMusic({ duel: duel(sampleStats(2026, 'mona'), sampleStats(2026, 'ada')), names: { a: 'mona', b: 'ada' }, fighters: { a: 'ember', b: 'tide' } });

let track: Track;
let fight: Track;
beforeAll(() => {
  track = compose(plan);
  fight = compose(battle);
}, 60_000);

function rms({ left, right }: Track, from: number, to: number): number {
  let sum = 0;
  const [a, b] = [Math.round(from * RATE), Math.round(to * RATE)];
  for (let i = a; i < b; i++) sum += left[i] ** 2 + right[i] ** 2;
  return Math.sqrt(sum / (2 * (b - a)));
}

describe('compose', () => {
  it.each([
    ['a full year', YEAR_FRAMES, () => track],
    ['a battle', BATTLE_FRAMES, () => fight],
  ])('makes a clean track of %s', (_, frames, make) => {
    const { sampleRate, left, right } = make();
    expect(sampleRate).toBe(RATE);
    for (const channel of [left, right]) {
      expect(channel).toHaveLength((frames / FPS) * RATE);
      expect(channel.every(Number.isFinite)).toBe(true);
      const peak = channel.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
      expect(peak).toBeGreaterThan(0.5);
      // Below -1 dB.
      expect(peak).toBeLessThan(0.89);
      // No sudden jump between samples, which would click.
      let step = 0;
      for (let i = 1; i < channel.length; i++) step = Math.max(step, Math.abs(channel[i] - channel[i - 1]));
      expect(step).toBeLessThan(0.3);
    }
  });

  it('starts at full tilt and fades to silence', () => {
    expect(rms(track, 0, 2)).toBeGreaterThan(0.6 * rms(track, 12, 16));
    const end = YEAR_FRAMES / FPS;
    expect(rms(track, end - 0.05, end)).toBeLessThan(0.003);
  });

  it.each([
    ['a year', () => track, CUES.gather, CUES.techniqueRelease],
    ['a battle', () => fight, FINALE.from, FINALE.release],
  ])('swells into the release of %s without ever dropping out', (_, made, from, release) => {
    const [start, hit] = [from / FPS, release / FPS];
    const before = rms(made(), start - 2, start);
    for (let at = start - 1; at < hit - 0.1; at += 0.1) expect(rms(made(), at, at + 0.1), `${at.toFixed(1)} s`).toBeGreaterThan(0.4 * before);
    expect(rms(made(), hit - 0.5, hit)).toBeGreaterThan(rms(made(), start, start + 0.5));
    expect(rms(made(), hit, hit + 0.15)).toBeGreaterThan(1.1 * rms(made(), hit - 0.15, hit));
  });

  it('lands on every picture cue', () => {
    for (const frame of [CUES.scrollOpen, CUES.rankStamp]) {
      const at = frame / FPS;
      expect(rms(track, at, at + 0.12), `frame ${frame}`).toBeGreaterThan(1.3 * rms(track, at - 0.12, at));
    }
  });

  it('is the same again for the same person, and different for another', async () => {
    const again = await composeGently(plan);
    expect(Buffer.from(again.left.buffer).equals(Buffer.from(track.left.buffer))).toBe(true);
    const other = compose({ ...plan, seed: 'somebody-else' });
    expect(Buffer.from(other.left.buffer).equals(Buffer.from(track.left.buffer))).toBe(false);
  });

  it('has a sample file made from this score', () => {
    // Fails when the score or its timing changed: run `npm run compose` and commit the result.
    expect(fingerprint()).toEqual(JSON.parse(readFileSync(FINGERPRINT_FILE, 'utf8')));
  });
}, 60_000);

describe('encodeWav', () => {
  it('writes a 16-bit stereo file', () => {
    const wav = Buffer.from(encodeWav({ sampleRate: RATE, left: Float32Array.of(0, 1, -2), right: Float32Array.of(0.5, 0, 0) }));
    expect(wav.toString('ascii', 0, 4) + wav.toString('ascii', 8, 16)).toBe('RIFFWAVEfmt ');
    expect(wav).toHaveLength(44 + 12);
    expect([44, 46, 48, 52].map((at) => wav.readInt16LE(at))).toEqual([0, 16384, 32767, -32767]);
  });
});
