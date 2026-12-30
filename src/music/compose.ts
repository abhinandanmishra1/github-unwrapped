// Plays a score: about half a minute at 180 beats a minute, in E minor or a key close to it, ending on a
// hopeful G major. A bamboo flute carries our own tune over shamisen, koto and fast drums, and every
// jump, stamp and blow on screen is heard on the frame it happens.
// Pure: runs in a browser worker for the preview and in Node for the MP4, with the same result.
import { seeded } from '../video/random';
import { Biquad, curve, limit, Mixer, SAMPLE_RATE, smooth } from './dsp';
import { bambooFlute, bass, bell, choir, clapper, clash, don, ELEMENTS, gong, handDrum, inhale, koto, pad, shamisen, shime, tap, whoosh, type FluteNote } from './instruments';
import type { VillageId } from '../lib/shinobi/villages';
import type { ChordName, MusicPlan, Section, Sound } from './plan';

export type Track = { sampleRate: number; left: Float32Array; right: Float32Array };

const BEAT = 1 / 3;
const STEP = BEAT / 4;
const G5 = 79;

/** Koto and shamisen notes from low to high, and the held notes of the pad and the choir. */
const CHORDS: Record<ChordName, { bass: number; strings: readonly number[]; held: readonly number[] }> = {
  Em: { bass: 40, strings: [52, 59, 64, 67, 71, 76], held: [52, 59, 64, 67] },
  G: { bass: 43, strings: [55, 59, 62, 67, 71, 74], held: [55, 59, 62, 67] },
  D: { bass: 38, strings: [50, 57, 62, 66, 69, 74], held: [50, 57, 62, 66] },
  C: { bass: 36, strings: [48, 55, 60, 64, 67, 72], held: [52, 55, 60, 64] },
};

/** Sixteenths over four beats: X strong, x light. */
const GROOVES = [
  { don: 'X..xX...X.x.X...', shime: 'X.xxx.xxX.xxx.xx', ka: '....X.......X..x' },
  { don: 'X..X..X.X..X..x.', shime: 'X.xxX.xxX.xxX.xx', ka: '....X..x....X..X' },
  { don: 'X.x.X..xX.x.X.X.', shime: 'x.xXx.xXx.xXx.xX', ka: '..x...X...x...X.' },
  { don: 'X...X.xXX...X.xx', shime: 'XxxxX.xxXxxxX.xx', ka: '....x..X....x.X.' },
];
/** Shamisen eighths over four beats, as steps up the chord; a dot rests. */
const RIFFS = ['0020302.', '02030432', '00320043', '0.240.35'];
/** Koto sixteenth-notes answering above it. */
const RIPPLES = [
  [2, 3, 4, 5, 4, 3],
  [3, 5, 4, 2, 3, 4],
  [5, 4, 3, 5, 3, 2],
  [2, 4, 3, 5, 4, 5],
];

/** The tune's own five notes, E G A B D, over two octaves and a bit. */
const SCALE = [64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91, 93] as const;
/** Each village's figure, as steps of the scale. All of them end higher than they began. */
const MOTIFS: Record<VillageId, readonly number[]> = { leaf: [3, 5, 8], sand: [5, 4, 7], mist: [4, 6, 8], cloud: [6, 7, 9], stone: [2, 5, 7] };

/** Average level aimed for, as RMS above 100 Hz, and the ceiling: AAC can overshoot by a decibel or so. */
const TARGET_RMS = 0.175;
const CEILING = 0.8;

const FADERS = {
  flute: 0.42, octave: 0.13, koto: 0.26, shamisen: 0.3, pad: 0.1, bass: 0.26, don: 0.62, shime: 0.19, ka: 0.17,
  tap: 0.24, clash: 0.3, whoosh: 0.42, bell: 0.13, choir: 0.5, clapper: 0.72, hand: 0.58, element: 0.42, gong: 0.3,
};

class Band {
  readonly mix: Mixer;
  readonly random: () => number;
  private readonly takes = new Map<string, Float32Array>();
  private count = 0;

  constructor(readonly plan: MusicPlan) {
    this.mix = new Mixer(plan.length);
    this.random = seeded(`band:${plan.seed}`);
  }

  seed(name: string): string {
    return `${this.plan.seed}/${name}/${this.count++}`;
  }

  /** Struck sounds are made once per strength and take, then used again: there are hundreds. */
  private take(name: string, level: number, make: (velocity: number, seed: string) => Float32Array, takes = 3): Float32Array {
    const strength = Math.max(1, Math.min(8, Math.round(level * 8))) / 8;
    const id = `${name}/${strength}/${this.count++ % takes}`;
    let sound = this.takes.get(id);
    if (!sound) this.takes.set(id, (sound = make(strength, `${this.plan.seed}/${id}`)));
    return sound;
  }

  don(at: number, level: number, size = 1, pan = 0): void {
    this.mix.add(this.take(`don${size}`, level, (v, seed) => don(62 * size, v, seed)), { at, pan, gain: FADERS.don, room: 0.2 });
  }

  shime(at: number, level: number, pan = 0.3): void {
    this.mix.add(this.take('shime', level, shime, 4), { at, pan, gain: FADERS.shime, room: 0.18 });
  }

  tap(at: number, level: number, pan = 0, fader = FADERS.tap): void {
    this.mix.add(this.take('tap', level, tap, 4), { at, pan, gain: fader, room: 0.3 });
  }

  string(at: number, note: number, level: number, pan: number, length = 1.1, gain = 1): void {
    const pitch = note + this.plan.key;
    this.mix.add(this.take(`koto${pitch}/${length}`, level, (v, seed) => koto(pitch, length, v, seed), 2), { at, pan, gain: FADERS.koto * gain, room: 0.32 });
  }

  shamisen(at: number, note: number, level: number, pan: number): void {
    const pitch = note + this.plan.key;
    this.mix.add(this.take(`shamisen${pitch}`, level, (v, seed) => shamisen(pitch, 0.42, v, seed), 2), { at, pan, gain: FADERS.shamisen, room: 0.18 });
  }

  bass(at: number, length: number, note: number, level: number): void {
    const pitch = note + this.plan.key;
    this.mix.add(this.take(`bass${pitch}/${length.toFixed(3)}`, level, (v) => bass(pitch, length, v), 1), { at, gain: FADERS.bass, room: 0.03 });
  }

  /** Two takes, left and right, for width. */
  private wide(sound: (seed: string) => Float32Array, name: string, at: number, gain: number, spread: number, room: number): void {
    for (const pan of [-spread, spread]) this.mix.add(sound(this.seed(name)), { at, pan, gain, room });
  }

  pad(at: number, length: number, chord: ChordName, level: number): void {
    const notes = CHORDS[chord].held.map((note) => note + this.plan.key);
    this.wide((seed) => pad(notes, length + 0.3, 0.08, 0.3, seed), 'pad', at, FADERS.pad * level, 0.7, 0.25);
  }

  choir(at: number, length: number, chord: ChordName, level: number, attack = 0.09): void {
    const notes = CHORDS[chord].held.slice(1).map((note) => (note < 57 ? note + 12 : note) + this.plan.key);
    this.wide((seed) => choir(notes, length, attack, length * 0.55, seed), 'choir', at, FADERS.choir * level, 0.75, 0.45);
  }

  flute(notes: readonly FluteNote[]): void {
    const played = notes.map((note) => ({ ...note, note: note.note + this.plan.key }));
    this.mix.add(bambooFlute(played, this.plan.length, this.plan.seed), { at: 0, gain: FADERS.flute, room: 0.36 });
    const low = played.map((note) => ({ ...note, note: note.note - 12, grace: 0 }));
    this.mix.add(bambooFlute(low, this.plan.length, `${this.plan.seed}/low`), { at: 0.01, pan: -0.35, gain: FADERS.octave, room: 0.5 });
  }

  /** A village's own figure, thrown off by koto and bells: three quick notes, the last left to ring. */
  flourish(at: number, motif: VillageId, level: number, pan: number, lift = 0, rich = false): void {
    MOTIFS[motif].forEach((step, i, all) => {
      const last = i === all.length - 1;
      const note = SCALE[step + lift];
      const time = at + i * STEP;
      this.string(time, note, level * (last ? 1 : 0.8), pan, last ? 1.6 : 0.8, 1.4);
      if (rich) this.string(time, note + 12, level * 0.6, -pan, 1.1);
      this.mix.add(bell(note + 12 + this.plan.key, last ? 1.8 : 0.7, level * (last ? 1 : 0.55)), { at: time, pan: pan * 0.6, gain: FADERS.bell * 1.5, room: 0.5 });
    });
  }

  /** Plays one of the things that happen on screen. */
  play(sound: Sound): void {
    const { at, level, pan = 0 } = sound;
    const { key, bright } = this.plan;
    const place = (made: Float32Array, gain: number, room: number, later = 0, side = pan) => this.mix.add(made, { at: at + later, pan: side, gain, room });
    switch (sound.kind) {
      case 'clapper':
        return place(this.take('clapper', level, clapper, 4), FADERS.clapper, 0.4);
      case 'hand': {
        // Everybody's drum is laced a little tighter or looser.
        const note = 55 + Math.round(bright * 6) + (sound.lift ?? 0);
        return place(this.take(`hand${note}`, level, (v, own) => handDrum(note, v, own), 2), FADERS.hand, 0.3);
      }
      case 'flourish':
        return this.flourish(at, sound.motif, level, pan, sound.lift, sound.rich);
      case 'sparkle':
        for (let i = 0; i < 9; i++) place(bell(SCALE[SCALE.length - 1 - i] + key, 1.5, level * (1 - i * 0.07)), FADERS.bell, 0.6, i * 0.055, i % 2 === 0 ? -0.6 : 0.6);
        return;
      case 'don':
        return this.don(at, level, sound.size, pan);
      case 'tap':
        return this.tap(at, level, pan);
      case 'clash':
        return place(this.take('clash', level, clash, 4), FADERS.clash, 0.35);
      case 'whoosh':
        return place(whoosh(sound.length, level, this.seed('whoosh')), FADERS.whoosh, 0.2);
      case 'string':
        return this.string(at, sound.note, level, pan, 1.6);
      case 'bell':
        return place(bell(sound.note + key, 1.6, level), FADERS.bell, 0.5);
      case 'ohh':
        return this.choir(at, sound.length, sound.chord, level, 0.05);
      case 'gong':
        return place(gong(sound.note + key, Math.min(this.plan.length - at, 5), this.seed('gong')), FADERS.gong * level, 0.4);
      case 'element':
        return this.wide((own) => ELEMENTS[sound.village](level > 0.7 ? 3 : 1.2, own), 'element', at, FADERS.element * level, 0.8, 0.4);
    }
  }
}

/** The end of a section in seconds: the next one, or home. */
function sectionEnd({ sections, home }: MusicPlan, index: number): number {
  return sections[index + 1] ? sections[index + 1].from * BEAT : home;
}

function playFlute(band: Band): void {
  const { plan, random } = band;
  const notes: FluteNote[] = [];
  plan.sections.forEach((section, index) => {
    let at = section.from * BEAT;
    const end = sectionEnd(plan, index);
    // Into and out of the build the player does not stop for air: nothing may break the swell.
    const joined = section.build || plan.sections[index + 1]?.build;
    section.tune.forEach(([note, beats], i) => {
      const last = i === section.tune.length - 1;
      const length = Math.min(beats * BEAT, end - at);
      if (length <= 0.02) return;
      // Taps from the note above come and go with the player.
      const grace = beats >= 1 && random() < 0.4 ? 2 : 0;
      notes.push({ at, length: last ? end - at : length, note, level: 0.9 + 0.1 * section.drive, grace, breath: last && index < plan.sections.length - 1 && !joined });
      at += beats * BEAT;
    });
  });
  notes.push({ at: plan.home, length: plan.length - plan.home, note: G5, level: 1 });
  band.flute(notes);
}

/** A swell to the release: a drum roll, plucked strings and voices, all rising together, never pausing. */
function playBuild(band: Band, section: Section, until: number): void {
  const start = section.from * BEAT;
  const length = until - start;
  const [chord] = section.chords[0];
  const { bass: root, strings } = CHORDS[chord];
  band.pad(start, length, chord, 1.3);
  band.choir(start, length + 0.1, chord, 0.75, length * 0.85);
  band.mix.add(inhale(length, `${band.plan.seed}/inhale`), { at: start, gain: 0.42, room: 0.2 });
  const steps = Math.round(length / STEP);
  for (let i = 0; i < steps; i++) {
    const near = i / (steps - 1);
    const at = Math.max(0, start + i * STEP + (band.random() - 0.5) * 0.005);
    // Eighths at first, then every sixteenth.
    if (i % 2 === 0 || near > 0.45) {
      band.don(at, (i % 4 === 0 ? 0.6 : 0.36) + 0.34 * near, 1.5 - 0.4 * near, i % 2 === 0 ? -0.3 : 0.3);
      band.shamisen(at, strings[Math.min(Math.floor(near * 4) + (i % 4 === 2 ? 2 : i % 2), 5)] + 12, 0.6 + 0.35 * near, -0.32);
    }
    band.shime(at, (i % 4 === 0 ? 0.7 : 0.4) + 0.3 * near);
    if (i % 2 === 1) band.string(at, strings[Math.min(1 + Math.floor(near * 5), 5)] + 12, 0.45 + 0.35 * near, 0.4, 0.8);
    if (i % 2 === 0) band.bass(at, 2 * STEP, root, 0.7 + 0.3 * near);
  }
}

/** Drums, strings and bass under one section. */
function playSection(band: Band, section: Section, until: number): void {
  if (section.build) return playBuild(band, section, until);
  const { plan, random } = band;
  const groove = GROOVES[plan.groove];
  const riff = RIFFS[plan.riff];
  const ripple = RIPPLES[(plan.riff + plan.groove) % RIPPLES.length];
  const start = section.from * BEAT;
  const { drive } = section;
  const strength = (mark: string) => (mark === 'X' ? 1 : mark === 'x' ? 0.55 : 0);

  let chordAt = start;
  for (const [chord, beats] of section.chords) {
    const length = Math.min(beats * BEAT, until - chordAt);
    if (length <= 0.05) break;
    const { bass: root, strings } = CHORDS[chord];
    band.pad(chordAt, length, chord, 0.7 + 0.5 * drive);
    if (drive >= 0.85) band.choir(chordAt, length + 0.2, chord, 0.34, 0.2);
    for (let eighth = 0; eighth * 2 * STEP < length - 0.03; eighth++) {
      const at = chordAt + eighth * 2 * STEP;
      const step = riff[eighth % 8];
      const accent = eighth % 8 === 0 || eighth % 8 === 3 || eighth % 8 === 6;
      if (step !== '.') band.shamisen(at, strings[Number(step)] + (Number(step) < 2 ? 12 : 0), (accent ? 0.95 : 0.66) * (0.72 + 0.28 * drive), -0.32);
      if (eighth % 2 === 0) band.bass(at, 2 * STEP * 1.7, root + (eighth % 8 === 6 ? 12 : 0), 0.7 + 0.3 * drive);
      else if (drive > 0.8) band.bass(at, 2 * STEP, root, 0.55);
    }
    if (drive >= 0.7) {
      for (let sixteenth = 1; sixteenth * STEP < length - 0.03; sixteenth += 2) {
        band.string(chordAt + sixteenth * STEP, strings[ripple[((sixteenth - 1) / 2) % ripple.length]] + 12, 0.42 + 0.16 * drive, 0.4, 0.8);
      }
    }
    chordAt += beats * BEAT;
  }

  const steps = Math.floor((until - start) / STEP + 0.01);
  const roll = section.fill ? steps - 6 : Infinity;
  for (let i = 0; i < steps; i++) {
    // Off the grid by a few milliseconds, as hands are.
    const at = Math.max(0, start + i * STEP + (random() - 0.5) * 0.006);
    if (i >= roll) {
      const near = (i - roll) / 5;
      band.don(at, 0.42 + 0.4 * near, 1.6 - 0.25 * near, i % 2 === 0 ? -0.35 : 0.35);
      band.shime(at, 0.6 + 0.4 * near);
      continue;
    }
    const mark = i % 16;
    const low = strength(groove.don[mark]);
    if (low > 0) band.don(at, low * (0.5 + 0.34 * drive));
    const high = strength(groove.shime[mark]);
    if (high > 0 && (drive > 0.65 || mark % 2 === 0)) band.shime(at, high * (0.5 + 0.45 * drive));
    const wood = strength(groove.ka[mark]);
    if (wood > 0) band.tap(at, wood * (0.6 + 0.3 * drive), 0.5, FADERS.ka);
  }
}

/** Evens out loudness between people, shapes the big hits, and fades to silence. */
function master({ left, right }: Mixer, plan: MusicPlan): void {
  const { length, hits, home, sections } = plan;
  const points: [number, number][] = [[0, 0.92], [4, 1]];
  for (const hit of hits) {
    const build = sections.find((section, i) => section.build && Math.abs(sectionEnd(plan, i) - hit) < 0.01);
    // A build swells right up to its hit.
    if (build) points.push([build.from * BEAT, 0.9], [hit - 0.07, 1.04], [hit - 0.015, 0.8], [hit - 0.002, 1.14], [hit + 1, 1.04]);
    // Elsewhere the band draws back for an instant, so that the hit stands out.
    else points.push([hit - 0.14, 1.02], [hit - 0.02, 0.5], [hit - 0.002, 1.1], [hit + 0.5, 1.02]);
  }
  const shape = curve(points.sort(([a], [b]) => a - b));
  const fade = length - Math.min(1.5, length - home);
  const channels = [left, right].map((x) => ({ x, rumble: new Biquad('highpass', 32), bite: new Biquad('highpass', 3000), heard: new Biquad('highpass', 100) }));
  let sum = 0;
  for (let i = 0; i < left.length; i++) {
    const t = i / SAMPLE_RATE;
    const gain = shape(t) * smooth((length - t) / (length - fade)) * smooth(t / 0.01);
    for (const { x, rumble, bite, heard } of channels) {
      const clean = rumble.run(x[i]);
      // A gentle shelf takes the edge off the top.
      x[i] = (clean - 0.25 * bite.run(clean)) * gain;
      sum += heard.run(x[i]) ** 2;
    }
  }
  const level = TARGET_RMS / Math.sqrt(sum / (2 * left.length) || 1);
  for (const x of [left, right]) for (let i = 0; i < x.length; i++) x[i] *= level;
  limit(left, right, CEILING);
}

/** The work in slices of a fraction of a second, ending with the finished track. */
function* composing(plan: MusicPlan): Generator<void, Track> {
  const band = new Band(plan);
  playFlute(band);
  yield;
  for (const [index, section] of plan.sections.entries()) {
    playSection(band, section, sectionEnd(plan, index));
    yield;
  }
  // Home: the last chord rings under everything.
  band.pad(plan.home, plan.length - plan.home, 'G', 1.3);
  band.bass(plan.home, plan.length - plan.home, CHORDS.G.bass, 1);
  [55, 62, 67, 71, 74, 79, 83].forEach((note, i) => band.string(plan.home + i * 0.028, note, 0.85, i * 0.15 - 0.45, 2.1));
  yield;
  for (const [i, sound] of plan.sounds.entries()) {
    band.play(sound);
    if (i % 8 === 7) yield;
  }
  yield;
  band.mix.addReverb(1.9);
  yield;
  master(band.mix, plan);
  return { sampleRate: SAMPLE_RATE, left: band.mix.left, right: band.mix.right };
}

export function compose(plan: MusicPlan): Track {
  const work = composing(plan);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
  }
}

/** The same, letting the server answer other requests between slices. */
export async function composeGently(plan: MusicPlan): Promise<Track> {
  const work = composing(plan);
  for (;;) {
    const { done, value } = work.next();
    if (done) return value;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** 16-bit stereo WAV. */
export function encodeWav({ sampleRate, left, right }: Track): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(44 + left.length * 4);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + left.length * 4, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, left.length * 4, true);
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + i * 4, Math.round(Math.min(1, Math.max(-1, left[i])) * 32767), true);
    view.setInt16(46 + i * 4, Math.round(Math.min(1, Math.max(-1, right[i])) * 32767), true);
  }
  return bytes;
}
