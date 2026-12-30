// The ninja crew's battle cries. Nobody was recorded: each voice is a buzzing source shaped by the
// resonances of a mouth moving from vowel to vowel. The calls are plain exertion sounds of our own.
import { Biquad, curve, noise, render, SAMPLE_RATE, samples, smooth } from './dsp';

export type Word = 'haiya' | 'seiya' | 'hoyo' | 'yaha' | 'dosa' | 'ha' | 'hup' | 'oh' | 'haaa';

type Vowel = readonly [number, number, number];
const VOWELS = {
  a: [800, 1250, 2650],
  i: [320, 2250, 3000],
  e: [520, 1850, 2650],
  o: [500, 880, 2600],
  u: [370, 900, 2400],
} as const satisfies Record<string, Vowel>;

/** A mouth position: [seconds, vowel, voice 0..1, breath 0..1, semitones from the speaker's own pitch, hiss of an s]. */
type Shape = readonly [number, keyof typeof VOWELS, number, number, number, number?];

const WORDS: Record<Word, readonly Shape[]> = {
  haiya: [[0, 'a', 0, 0.9, -2], [0.035, 'a', 0.6, 0.5, 1], [0.06, 'a', 1, 0.14, 3], [0.13, 'a', 1, 0.08, 3], [0.185, 'i', 0.8, 0.05, 2], [0.225, 'i', 0.65, 0.05, 3], [0.28, 'a', 1, 0.16, 7], [0.37, 'a', 1, 0.18, 5], [0.52, 'a', 0, 0.3, -2]],
  seiya: [[0, 'e', 0, 0.1, 0, 0.8], [0.055, 'e', 0.1, 0.1, 1, 0.7], [0.075, 'e', 1, 0.1, 3, 0], [0.14, 'e', 1, 0.08, 3], [0.19, 'i', 0.8, 0.05, 2], [0.23, 'i', 0.65, 0.05, 3], [0.285, 'a', 1, 0.16, 7], [0.37, 'a', 1, 0.18, 5], [0.52, 'a', 0, 0.3, -2]],
  hoyo: [[0, 'o', 0, 0.8, -1], [0.035, 'o', 0.6, 0.4, 1], [0.06, 'o', 1, 0.1, 3], [0.16, 'o', 1, 0.06, 3], [0.215, 'i', 0.7, 0.05, 3], [0.27, 'o', 1, 0.12, 7], [0.38, 'o', 1, 0.14, 5], [0.52, 'o', 0, 0.25, -1]],
  yaha: [[0, 'i', 0.2, 0.1, 1], [0.04, 'i', 0.8, 0.06, 2], [0.09, 'a', 1, 0.1, 4], [0.17, 'a', 0.9, 0.1, 3], [0.205, 'a', 0.1, 0.8, 3], [0.245, 'a', 1, 0.25, 7], [0.35, 'a', 1, 0.2, 5], [0.5, 'a', 0, 0.3, -2]],
  dosa: [[0, 'u', 0.5, 0.5, 0], [0.02, 'o', 1, 0.15, 2], [0.12, 'o', 1, 0.06, 2], [0.16, 'o', 0.15, 0.1, 2, 0.5], [0.205, 'a', 0.1, 0.1, 4, 0.8], [0.235, 'a', 1, 0.15, 6, 0], [0.35, 'a', 1, 0.18, 4], [0.5, 'a', 0, 0.3, -3]],
  ha: [[0, 'a', 0, 0.9, -1], [0.03, 'a', 0.7, 0.45, 3], [0.05, 'a', 1, 0.18, 5], [0.15, 'a', 1, 0.16, 3], [0.28, 'a', 0, 0.35, -4]],
  hup: [[0, 'a', 0, 0.8, 0], [0.025, 'a', 0.8, 0.3, 4], [0.05, 'a', 1, 0.1, 6], [0.1, 'u', 0.8, 0.05, 7], [0.125, 'u', 0, 0.02, 7]],
  oh: [[0, 'o', 0, 0.35, 0], [0.03, 'o', 1, 0.12, 2], [0.17, 'o', 1, 0.06, 1], [0.27, 'u', 0.5, 0.05, -1], [0.34, 'u', 0, 0.05, -3]],
  haaa: [[0, 'a', 0, 0.9, -2], [0.04, 'a', 0.7, 0.5, 2], [0.09, 'a', 1, 0.2, 5], [0.55, 'a', 1, 0.2, 6], [0.8, 'a', 0.8, 0.25, 4], [1.15, 'a', 0, 0.35, -3]],
};

export type ShoutOptions = {
  word: Word;
  /** 0 to 1. */
  level: number;
  /** How many shout together. */
  crowd: number;
  /** 0 is a deep crew, 1 a young, bright one. */
  bright: number;
  /** Semitones to raise everybody by. */
  lift?: number;
  seed: string;
};

/** A crew shouting one word, each a little early or late, and each with their own voice. */
export function shout({ word, level, crowd, bright, lift = 0, seed }: ShoutOptions): Float32Array {
  const shapes = WORDS[word];
  const length = shapes[shapes.length - 1][0] + 0.02;
  const out = new Float32Array(samples(length + 0.05));
  const track = (value: (shape: Shape) => number) => shapes.map((shape) => [shape[0], value(shape)] as const);

  for (let person = 0; person < crowd; person++) {
    const random = noise(`${seed}/${person}`);
    // High and low voices take turns, in a mix that `bright` tips one way or the other.
    const high = (person * 0.618 + 0.35) % 1 < bright;
    const own = (high ? 285 : 158) * 2 ** ((lift + random() * (high ? 3 : 2.4)) / 12);
    const mouth = (high ? 1.15 : 1) * (1 + 0.05 * random());
    const late = samples(person === 0 ? 0 : 0.009 * (1 + random()));

    const [f1, f2, f3] = [0, 1, 2].map((k) => curve(track((shape) => VOWELS[shape[1]][k] * mouth)));
    const voiced = curve(track((shape) => shape[2]));
    const breathy = curve(track((shape) => shape[3]));
    const tune = curve(track((shape) => shape[4]));
    const hissing = curve(track((shape) => shape[5] ?? 0));
    const throat = [new Biquad('bandpass', 800, 6), new Biquad('bandpass', 1250, 8), new Biquad('bandpass', 2650, 9), new Biquad('bandpass', 3700 * mouth, 8)];
    const chest = new Biquad('lowpass', 2600, 0.7);
    const sibilant = new Biquad('bandpass', 5600, 1.4);
    let phase = Math.abs(random());
    let shake = 0;
    let voice = 0;
    let air = 0;
    let hiss = 0;
    let step = 0;
    const sound = render(length, (t, i) => {
      if (i % 32 === 0) {
        shake += 0.1 * (random() - shake);
        throat[0].tune(f1(t), 6);
        throat[1].tune(f2(t), 10);
        throat[2].tune(f3(t), 11);
        voice = voiced(t);
        air = breathy(t);
        hiss = hissing(t);
        step = (own * 2 ** ((tune(t) + 0.7 * shake) / 12)) / SAMPLE_RATE;
      }
      phase = (phase + step) % 1;
      const n = random();
      // A pressed voice: a sharp-edged pulse rather than a plain buzz.
      const pulse = phase < 0.62 ? Math.sin((Math.PI * phase) / 0.62) ** 2 * 1.6 - 0.5 : -0.62;
      const source = chest.run((2 * phase - 1) * 0.55 + pulse * 0.6) * voice + n * air * 0.38;
      const mouthed = throat[0].run(source) + 1.25 * throat[1].run(source) + 0.95 * throat[2].run(source) + 0.4 * throat[3].run(source) + 0.05 * source;
      return Math.tanh(mouthed * 2.1) + sibilant.run(n) * hiss * 0.35;
    });
    const share = level / Math.sqrt(crowd);
    for (let i = 0; i < sound.length && i + late < out.length; i++) out[i + late] += sound[i] * share * smooth(i / 180);
  }
  return out;
}
