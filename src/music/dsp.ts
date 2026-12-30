// Signal-processing building blocks: filters, noise, the stereo mixer, reverb and limiter.
import { seeded } from '../video/random';

export const SAMPLE_RATE = 44100 as const;
export const TAU = 2 * Math.PI;

export const samples = (seconds: number) => Math.round(seconds * SAMPLE_RATE);
/** Frequency in Hz of a MIDI note number (69 = A4 = 440 Hz). */
export const midiToHz = (note: number) => 440 * 2 ** ((note - 69) / 12);
/** 0 to 1 with a flat start and end, for x from 0 to 1. */
export const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Renders `seconds` of sound, with a short fade at the very end so it never clicks. */
export function render(seconds: number, sampleAt: (t: number, i: number) => number): Float32Array {
  const out = new Float32Array(samples(seconds));
  const fade = Math.min(out.length, samples(0.01));
  for (let i = 0; i < out.length; i++) {
    out[i] = sampleAt(i / SAMPLE_RATE, i) * Math.min(1, (out.length - i) / fade);
  }
  return out;
}

/** Per-sample factor of an exponential decay with this time constant, cheaper than calling exp. */
export const fall = (timeConstant: number) => Math.exp(-1 / (timeConstant * SAMPLE_RATE));

/** White noise in [-1, 1), the same for the same seed. */
export function noise(seed: string): () => number {
  const random = seeded(seed);
  return () => random() * 2 - 1;
}

/** Straight lines between [time, value] points, held flat outside them. */
export function curve(points: readonly (readonly [number, number])[]): (t: number) => number {
  let i = 0;
  return (t) => {
    while (i > 0 && t < points[i][0]) i--;
    while (i < points.length - 2 && t >= points[i + 1][0]) i++;
    const [t0, v0] = points[i];
    const [t1, v1] = points[Math.min(i + 1, points.length - 1)];
    if (t <= t0 || t1 === t0) return v0;
    return t >= t1 ? v1 : v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  };
}

type FilterKind = 'lowpass' | 'highpass' | 'bandpass';

/** Second-order filter (RBJ cookbook). `tune` moves it while it runs. */
export class Biquad {
  private b0 = 0;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private s1 = 0;
  private s2 = 0;

  constructor(
    private readonly kind: FilterKind,
    hz: number,
    q = Math.SQRT1_2,
  ) {
    this.tune(hz, q);
  }

  tune(hz: number, q: number): void {
    const w = (TAU * Math.min(hz, SAMPLE_RATE * 0.45)) / SAMPLE_RATE;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    if (this.kind === 'bandpass') {
      this.b0 = alpha / a0;
      this.b1 = 0;
      this.b2 = -alpha / a0;
    } else {
      const sign = this.kind === 'lowpass' ? 1 : -1;
      this.b1 = (sign * (1 - sign * cos)) / a0;
      this.b0 = Math.abs(this.b1) / 2;
      this.b2 = this.b0;
    }
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  run(x: number): number {
    const y = this.b0 * x + this.s1;
    this.s1 = this.b1 * x - this.a1 * y + this.s2;
    this.s2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

export interface Placement {
  /** Seconds from the start of the piece. */
  at: number;
  gain?: number;
  /** -1 is left, 1 is right. */
  pan?: number;
  /** How much goes to the reverb. */
  room?: number;
}

/** Collects sounds on a dry stereo bus and a reverb send. */
export class Mixer {
  readonly left: Float32Array;
  readonly right: Float32Array;
  private readonly roomLeft: Float32Array;
  private readonly roomRight: Float32Array;

  constructor(seconds: number) {
    const length = samples(seconds);
    this.left = new Float32Array(length);
    this.right = new Float32Array(length);
    this.roomLeft = new Float32Array(length);
    this.roomRight = new Float32Array(length);
  }

  add(sound: Float32Array, { at, gain = 1, pan = 0, room = 0.2 }: Placement): void {
    const start = samples(at);
    const angle = ((pan + 1) * Math.PI) / 4;
    const l = Math.cos(angle) * Math.SQRT2 * gain;
    const r = Math.sin(angle) * Math.SQRT2 * gain;
    for (let i = Math.max(0, -start); i < sound.length && start + i < this.left.length; i++) {
      const n = start + i;
      this.left[n] += sound[i] * l;
      this.right[n] += sound[i] * r;
      this.roomLeft[n] += sound[i] * l * room;
      this.roomRight[n] += sound[i] * r * room;
    }
  }

  /** Pours another mixer into this one, dry and send alike, at a gain that follows time in seconds. */
  pour(other: Mixer, gainAt: (t: number) => number): void {
    for (let i = 0; i < this.left.length; i++) {
      const gain = gainAt(i / SAMPLE_RATE);
      this.left[i] += other.left[i] * gain;
      this.right[i] += other.right[i] * gain;
      this.roomLeft[i] += other.roomLeft[i] * gain;
      this.roomRight[i] += other.roomRight[i] * gain;
    }
  }

  /** Turns everything up and down with time in seconds. */
  scale(gainAt: (t: number) => number): void {
    for (let i = 0; i < this.left.length; i++) {
      const gain = gainAt(i / SAMPLE_RATE);
      this.left[i] *= gain;
      this.right[i] *= gain;
      this.roomLeft[i] *= gain;
      this.roomRight[i] *= gain;
    }
  }

  /** Runs the reverb send and mixes it back into the dry bus. */
  addReverb(decaySeconds: number): void {
    reverb(this.roomLeft, this.roomRight, decaySeconds, this.left, this.right);
  }
}

/** Mutually prime delay lengths, about 29 to 73 ms. */
const DELAY_LENGTHS = [1289, 1511, 1733, 1999, 2281, 2579, 2887, 3203];
const PRE_DELAY = samples(0.018);

/** Eight-line feedback delay network with a Hadamard matrix and high-frequency damping. */
function reverb(
  inLeft: Float32Array,
  inRight: Float32Array,
  decaySeconds: number,
  outLeft: Float32Array,
  outRight: Float32Array,
): void {
  const count = DELAY_LENGTHS.length;
  const lines = DELAY_LENGTHS.map((length) => new Float32Array(length));
  const feedback = DELAY_LENGTHS.map((length) => 10 ** ((-3 * length) / (decaySeconds * SAMPLE_RATE)));
  const cursors = new Int32Array(count);
  const damped = new Float64Array(count);
  const taps = new Float64Array(count);
  // Lows go to the drums' own bodies, not the room, which would only turn them to mud.
  const cutLeft = new Biquad('highpass', 140);
  const cutRight = new Biquad('highpass', 140);

  for (let n = PRE_DELAY; n < inLeft.length; n++) {
    const l = cutLeft.run(inLeft[n - PRE_DELAY]);
    const r = cutRight.run(inRight[n - PRE_DELAY]);
    for (let k = 0; k < count; k++) {
      damped[k] += 0.62 * (lines[k][cursors[k]] - damped[k]);
      taps[k] = damped[k];
    }
    outLeft[n] += 0.5 * (taps[0] - taps[2] + taps[4] - taps[6]);
    outRight[n] += 0.5 * (taps[1] - taps[3] + taps[5] - taps[7]);
    // Fast Walsh-Hadamard transform in place, scaled below to keep the energy unchanged.
    for (let step = 1; step < count; step *= 2) {
      for (let k = 0; k < count; k += 2 * step) {
        for (let j = k; j < k + step; j++) {
          const a = taps[j];
          const b = taps[j + step];
          taps[j] = a + b;
          taps[j + step] = a - b;
        }
      }
    }
    for (let k = 0; k < count; k++) {
      lines[k][cursors[k]] = (k % 2 ? r : l) + (taps[k] / Math.sqrt(count)) * feedback[k];
      cursors[k] = (cursors[k] + 1) % lines[k].length;
    }
  }
}

/** Look-ahead peak limiter: turns down smoothly before each peak, so nothing passes the ceiling. */
export function limit(left: Float32Array, right: Float32Array, ceiling: number): void {
  const length = left.length;
  const lookahead = samples(0.004);
  const wanted = new Float32Array(length).fill(1);
  for (let n = 1; n < length; n++) {
    let peak = Math.max(Math.abs(left[n]), Math.abs(right[n]));
    // Also look halfway between samples, where the analogue waveform can go higher.
    if (n > 1 && n < length - 1) {
      for (const x of [left, right]) {
        peak = Math.max(peak, Math.abs((9 * (x[n - 1] + x[n]) - x[n - 2] - x[n + 1]) / 16));
      }
    }
    const gain = ceiling / peak;
    if (gain < 1) for (let k = Math.max(0, n - lookahead); k <= n; k++) wanted[k] = Math.min(wanted[k], gain);
  }
  const release = 1 - Math.exp(-1 / samples(0.09));
  const recent = new Float64Array(lookahead + 1).fill(1);
  let sum = recent.length;
  let held = 1;
  for (let n = 0; n < length; n++) {
    held = Math.min(wanted[n], held + (1 - held) * release);
    const slot = n % recent.length;
    sum += held - recent[slot];
    recent[slot] = held;
    left[n] *= sum / recent.length;
    right[n] *= sum / recent.length;
  }
}
