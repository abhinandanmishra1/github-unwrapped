// The players. Each function renders mono samples, soft at the edges so that nothing clicks.
import type { VillageId } from '../lib/shinobi/villages';
import { Biquad, fall, midiToHz, noise, render, SAMPLE_RATE, samples, smooth, TAU } from './dsp';

/** A sine table: many times faster than Math.sin, which matters on a phone. */
const TABLE_SIZE = 8192;
const SINE = Float32Array.from({ length: TABLE_SIZE + 1 }, (_, i) => Math.sin((TAU * i) / TABLE_SIZE));
/** Sine of a phase counted in turns. */
function sine(turns: number): number {
  const at = (turns - Math.floor(turns)) * TABLE_SIZE;
  const i = at | 0;
  return SINE[i] + (SINE[i + 1] - SINE[i]) * (at - i);
}

export type FluteNote = {
  /** Seconds from the start of the piece. */
  at: number;
  length: number;
  note: number;
  /** 0 to 1. */
  level: number;
  /** Semitones above from which the note is tapped as it speaks. */
  grace?: number;
  /** Leaves a breath after the note. */
  breath?: boolean;
};

/**
 * A bamboo flute playing the whole tune: notes join without a new attack, long ones grow a slow
 * vibrato, and there is only a trace of air in the sound.
 */
export function bambooFlute(notes: readonly FluteNote[], seconds: number, seed: string): Float32Array {
  const hiss = noise(`${seed}/flute`);
  const air = new Biquad('bandpass', 1200, 3);
  const mellow = new Biquad('lowpass', 3000, 0.6);
  let index = 0;
  let phase = 0;
  let pitch = notes[0].note;
  let loud = 0;
  let depth = 0;
  let wander = 0;
  return render(seconds, (t, i) => {
    while (index < notes.length - 1 && t >= notes[index + 1].at) index++;
    const { at, length, note, level, grace = 0, breath = false } = notes[index];
    const age = t - at;
    const sounding = age >= 0 && age < length - (breath ? 0.13 : 0);

    // Glides into each note, a little slower over wide leaps.
    const target = note + (age >= 0 && age < 0.06 ? grace : 0);
    pitch += (target - pitch) / samples(Math.abs(target - pitch) > 3 ? 0.022 : 0.016);
    if (i % 64 === 0) wander += 0.02 * (hiss() - wander);
    const still = smooth((age - 0.32) / 0.5) * (length > 0.7 ? 1 : 0.25);
    depth += (still - depth) / samples(0.06);
    const vibrato = Math.sin(TAU * 4.7 * age);
    const hz = midiToHz(pitch + 0.17 * depth * vibrato + 0.12 * wander);

    // A long note swells and settles; short ones just speak.
    const shape = 0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, Math.max(0, age) / length) ** 0.75);
    const goal = sounding ? level * shape * (1 + 0.07 * depth * vibrato) : 0;
    loud += (goal - loud) / samples(goal > loud ? 0.045 : breath ? 0.05 : 0.085);

    phase += hz / SAMPLE_RATE;
    if (i % 64 === 0) air.tune(hz, 4);
    const bright = 0.5 + 0.5 * loud;
    const tone = sine(phase) + 0.27 * bright * sine(2 * phase + 0.06) + 0.13 * bright * sine(3 * phase + 0.17) + 0.035 * bright * sine(4 * phase);
    return mellow.run((tone * 0.72 + air.run(hiss()) * 0.22) * loud);
  });
}

/** A koto string (Karplus-Strong): a soft pluck of a finger rather than a pick. */
export function koto(note: number, seconds: number, velocity: number, seed: string): Float32Array {
  const hz = midiToHz(note);
  const period = Math.floor(SAMPLE_RATE / hz);
  const size = Math.ceil(SAMPLE_RATE / hz) + 4;
  const string = new Float32Array(size);
  const burst = new Float32Array(period);
  let dull = 0;
  // Twice over the noise makes its ends meet, so that the loop starts without a step.
  for (let pass = 0; pass < 2; pass++) {
    const first = noise(seed);
    for (let i = 0; i < period; i++) {
      dull += (0.16 + 0.34 * velocity) * (first() - dull);
      burst[i] = dull;
    }
  }
  const mean = burst.reduce((sum, x) => sum + x, 0) / period;
  let power = 0;
  const position = Math.round(period * 0.21);
  for (let i = 0; i < period; i++) {
    string[i] = burst[i] - mean - 0.8 * (burst[(i - position + period) % period] - mean);
    power += string[i] ** 2;
  }
  // The same loudness at every pitch, however the noise fell.
  const even = 0.3 / Math.sqrt(power / period || 1);
  const damping = 0.36;
  const loss = 10 ** (-3 / (hz * seconds * 1.25));
  const wood = new Biquad('bandpass', 320, 1.4);
  let write = period;
  let last = 0;
  return render(seconds, (t) => {
    // The finger's pull lifts the pitch for a moment.
    const bend = 0.12 * velocity * Math.exp(-t / 0.05);
    const delay = SAMPLE_RATE / (hz * (1 + bend * 0.0578)) - damping;
    const read = write - delay + size;
    const whole = Math.floor(read);
    const part = read - whole;
    const current = string[whole % size] * (1 - part) + string[(whole + 1) % size] * part;
    string[write] = (current * (1 - damping) + last * damping) * loss;
    last = current;
    write = (write + 1) % size;
    return (current + 0.5 * wood.run(current)) * even * velocity * Math.min(1, t / 0.0025);
  });
}

/** Warm strings under everything: slightly detuned players that open and close slowly. */
export function pad(notes: readonly number[], seconds: number, attack: number, release: number, seed: string): Float32Array {
  const random = noise(seed);
  const players = notes.flatMap((note) =>
    [-0.06, 0.06].map((detune) => ({ step: midiToHz(note + detune + random() * 0.02) / SAMPLE_RATE, phase: Math.abs(random()), rate: 0.13 + 0.1 * Math.abs(random()) })),
  );
  const soft = new Biquad('lowpass', 900, 0.6);
  return render(seconds, (t, i) => {
    let sum = 0;
    for (let k = 0; k < players.length; k++) {
      const p = players[k].phase + players[k].step * i;
      sum += sine(p) + 0.42 * sine(2 * p) + 0.22 * sine(3 * p) + 0.1 * sine(4 * p);
    }
    return soft.run(sum / players.length) * smooth(t / attack) * smooth((seconds - t) / release) * (0.9 + 0.1 * sine(t * players[0].rate));
  });
}

/** A round bass: a sine with enough second harmonic to be heard on a phone. */
export function bass(note: number, seconds: number, velocity: number): Float32Array {
  const step = midiToHz(note) / SAMPLE_RATE;
  return render(seconds, (t, i) => {
    const body = sine(step * i) + 0.42 * sine(2 * step * i) * Math.exp(-t / 0.7) + 0.16 * sine(3 * step * i) * Math.exp(-t / 0.35);
    return body * velocity * smooth(t / 0.018) * Math.exp(-t / (seconds * 0.8)) * smooth((seconds - t) / 0.12);
  });
}

/** A big soft drum: the skin's falling pitch and a felt thud, no crack. */
export function taiko(hz: number, velocity: number, seed: string): Float32Array {
  const hiss = noise(seed);
  const thud = new Biquad('lowpass', 260 + 380 * velocity);
  const ring = 0.16 + 0.1 * velocity;
  const overtones = [
    [1, 0.9, ring],
    [1.59, 0.34, ring * 0.5],
    [2.14, 0.2, ring * 0.33],
  ].map(([ratio, level, decay]) => ({ ratio, level, fall: fall(decay), phase: 0 }));
  let bend = 0.35 + 0.5 * velocity;
  const settle = fall(0.03);
  return render(ring * 6, (t) => {
    const step = (hz * (1 + bend)) / SAMPLE_RATE;
    bend *= settle;
    let body = 0;
    for (const mode of overtones) {
      mode.phase += step * mode.ratio;
      body += sine(mode.phase) * mode.level;
      mode.level *= mode.fall;
    }
    const hit = thud.run(hiss()) * 1.7 * Math.exp(-t / 0.028);
    return Math.tanh((body + hit) * (0.7 + 0.5 * velocity)) * velocity * smooth(t / 0.004);
  });
}

/** A light tap on the drum's rim, warm rather than sharp. */
export function tap(velocity: number, seed: string): Float32Array {
  const hiss = noise(seed);
  const wood = new Biquad('bandpass', 1150, 2.2);
  return render(0.14, (t, i) => {
    const tone = sine((620 / SAMPLE_RATE) * i) * Math.exp(-t / 0.02) + 0.5 * sine((930 / SAMPLE_RATE) * i) * Math.exp(-t / 0.013);
    return (tone * 0.6 + wood.run(hiss()) * Math.exp(-t / 0.012)) * velocity * smooth(t / 0.0025);
  });
}

/** Vowel resonances of a rounded "Ohh": [Hz, Q, level]. */
const OHH = [
  [430, 4, 1],
  [820, 5, 0.5],
  [2500, 6, 0.035],
];

/** A quiet choir on "Ohh", three singers to a note. */
export function choir(notes: readonly number[], seconds: number, attack: number, release: number, seed: string): Float32Array {
  const random = noise(seed);
  const singers = notes.flatMap((note) => [0, 1, 2].map(() => ({ note: note + random() * 0.11, phase: Math.abs(random()), wander: 0, step: 0, rate: 4.6 + random() * 0.5 })));
  const throat = OHH.map(([hz, q, level]) => ({ filter: new Biquad('bandpass', hz * (1 + 0.04 * random()), q), level }));
  const chest = new Biquad('lowpass', 1500);
  return render(seconds, (t, i) => {
    let source = 0;
    for (const singer of singers) {
      if (i % 128 === 0) {
        singer.wander += 0.05 * (random() - singer.wander);
        singer.step = midiToHz(singer.note + 0.7 * singer.wander + 0.12 * Math.sin(TAU * singer.rate * t) * smooth((t - 0.4) / 0.8)) / SAMPLE_RATE;
      }
      singer.phase = (singer.phase + singer.step) % 1;
      source += 2 * singer.phase - 1;
    }
    source = chest.run(source / Math.sqrt(singers.length)) + 0.04 * random();
    let sum = 0;
    for (const { filter, level } of throat) sum += filter.run(source) * level;
    return sum * smooth(t / attack) * smooth((seconds - t) / release);
  });
}

/** A small temple bell: a warm strike whose partials shimmer apart. */
export function bell(note: number, seconds: number, velocity: number): Float32Array {
  const hz = midiToHz(note);
  const partials = [
    [1, 1, 1],
    [2.003, 0.42, 0.62],
    [3.01, 0.2, 0.4],
    [4.17, 0.09, 0.24],
  ].map(([ratio, level, decay]) => ({ step: (hz * ratio) / SAMPLE_RATE, level, fall: fall((seconds * decay) / 3.4) }));
  return render(seconds, (t, i) => {
    let sum = 0;
    for (const p of partials) {
      sum += sine(p.step * i) * p.level;
      p.level *= p.fall;
    }
    return sum * velocity * smooth(t / 0.005) * smooth((seconds - t) / 0.2);
  });
}

/** A deep bronze gong that blooms after the strike, kept dark. */
export function gong(note: number, seconds: number, seed: string): Float32Array {
  const random = noise(seed);
  const hz = midiToHz(note);
  const partials = [1, 1.48, 2, 2.52, 2.98, 4.02, 5.1].map((ratio, k) => ({
    step: (hz * ratio * (1 + random() * 0.003)) / SAMPLE_RATE,
    phase: Math.abs(random()),
    level: 1 / (1 + k * 0.7),
    bloom: 0.012 + 0.03 * k,
    fall: fall(seconds / (2.4 + k * 0.8)),
  }));
  return render(seconds, (t, i) => {
    let sum = 0;
    for (const p of partials) {
      sum += sine(p.phase + p.step * i) * p.level * (1 - Math.exp(-t / p.bloom));
      p.level *= p.fall;
    }
    return sum * 0.4 * smooth((seconds - t) / 0.4);
  });
}

/** Air drawn in before the release: a soft rise that stops short. */
export function inhale(seconds: number, seed: string): Float32Array {
  const hiss = noise(seed);
  const filter = new Biquad('bandpass', 300, 0.9);
  return render(seconds, (t, i) => {
    const p = t / seconds;
    if (i % 64 === 0) filter.tune(260 + 900 * p * p, 0.9);
    return filter.run(hiss()) * p ** 2.2 * smooth((1 - p) / 0.06);
  });
}

/** The element let loose at the release. All of them are rumble and air: nothing above 2 kHz bites. */
export const ELEMENTS: Record<VillageId, (seconds: number, seed: string) => Float32Array> = {
  // Fire: a roar that leaps up and crackles away.
  leaf: (seconds, seed) => {
    const hiss = noise(seed);
    const roar = new Biquad('lowpass', 900, 0.7);
    const spark = new Biquad('bandpass', 1300, 1.5);
    let crackle = 0;
    return render(seconds, (t, i) => {
      if (i % 64 === 0) roar.tune(260 + 1200 * Math.exp(-t / 0.35), 0.7);
      const n = hiss();
      if (i % 400 === 0) crackle = Math.max(0, hiss() - 0.55) * 2.4;
      crackle *= 0.9965;
      return (roar.run(n) * (0.85 + 0.15 * Math.sin(TAU * 7 * t)) + spark.run(n) * crackle) * smooth(t / 0.03) * Math.exp(-t / (seconds * 0.3)) * smooth((seconds - t) / 0.3);
    });
  },
  // Wind: gusts that circle.
  sand: (seconds, seed) => {
    const hiss = noise(seed);
    const gust = new Biquad('bandpass', 600, 1.4);
    return render(seconds, (t, i) => {
      if (i % 64 === 0) gust.tune(620 + 380 * Math.sin(TAU * 1.15 * t) + 260 * Math.exp(-t / 0.4), 1.7);
      return gust.run(hiss()) * 1.6 * (0.7 + 0.3 * Math.sin(TAU * 1.15 * t + 1)) * smooth(t / 0.06) * Math.exp(-t / (seconds * 0.42)) * smooth((seconds - t) / 0.4);
    });
  },
  // Water: a wave that breaks and draws back.
  mist: (seconds, seed) => {
    const hiss = noise(seed);
    const wave = new Biquad('lowpass', 700, 0.5);
    let drop = 0;
    let dropHz = 500;
    let phase = 0;
    return render(seconds, (t, i) => {
      if (i % 64 === 0) wave.tune(240 + 900 * Math.exp(-(((t - 0.35) / 0.4) ** 2)) + 160 * Math.sin(TAU * 0.6 * t), 0.5);
      if (i % 2600 === 0) {
        drop = Math.max(0, hiss()) * 0.35;
        dropHz = 420 + 480 * Math.abs(hiss());
      }
      drop *= 0.9988;
      phase += (dropHz * (1 + 0.5 * (0.35 - drop))) / SAMPLE_RATE;
      return (wave.run(hiss()) * 1.15 + sine(phase) * drop * 0.5) * smooth(t / 0.05) * Math.exp(-t / (seconds * 0.45)) * smooth((seconds - t) / 0.4);
    });
  },
  // Lightning: thunder rolling away in claps.
  cloud: (seconds, seed) => {
    const hiss = noise(seed);
    const low = new Biquad('lowpass', 500, 0.6);
    const claps = [0, 0.16, 0.42, 0.85, 1.3];
    return render(seconds, (t, i) => {
      if (i % 64 === 0) low.tune(170 + 1300 * Math.exp(-t / 0.16), 0.6);
      let roll = 0;
      claps.forEach((at, k) => {
        if (t >= at) roll += (1 / (1 + k * 0.5)) * Math.min(1, (t - at) / 0.02) * Math.exp(-(t - at) / 0.32);
      });
      return low.run(hiss()) * 1.7 * roll * smooth((seconds - t) / 0.4);
    });
  },
  // Earth: a deep rumble with stone settling in it.
  stone: (seconds, seed) => {
    const hiss = noise(seed);
    const deep = new Biquad('lowpass', 210, 0.8);
    const rock = new Biquad('bandpass', 420, 1.6);
    let tumble = 0;
    return render(seconds, (t, i) => {
      if (i % 3100 === 0) tumble = Math.max(0, hiss()) * 1.4 * Math.exp(-t / 0.9);
      tumble *= 0.9984;
      const n = hiss();
      return (deep.run(n) * 2.6 + rock.run(n) * tumble) * (0.8 + 0.2 * Math.sin(TAU * 9 * t)) * smooth(t / 0.02) * Math.exp(-t / (seconds * 0.36)) * smooth((seconds - t) / 0.4);
    });
  },
};

/** The small rope-tightened drum that keeps the quick time. */
export function shime(velocity: number, seed: string): Float32Array {
  const hiss = noise(seed);
  const skin = new Biquad('bandpass', 1900, 0.9);
  let phase = 0;
  return render(0.16, (t) => {
    phase += (345 * (1 + 0.35 * velocity * Math.exp(-t / 0.012))) / SAMPLE_RATE;
    const body = sine(phase) * Math.exp(-t / 0.034) + 0.45 * sine(phase * 1.62) * Math.exp(-t / 0.02);
    return Math.tanh((body + skin.run(hiss()) * 0.9 * Math.exp(-t / 0.011)) * 1.3) * velocity * smooth(t / 0.0016);
  });
}

/** A big drum struck hard: the soft drum's body with the crack of the stick. */
export function don(hz: number, velocity: number, seed: string): Float32Array {
  const body = taiko(hz, velocity, seed);
  const hiss = noise(`${seed}/stick`);
  const crack = new Biquad('bandpass', 1500, 0.8);
  const stick = samples(0.05);
  for (let i = 0; i < stick; i++) {
    const t = i / SAMPLE_RATE;
    body[i] += crack.run(hiss()) * 0.75 * velocity ** 1.5 * Math.exp(-t / 0.009) * smooth(t / 0.0015);
  }
  return body;
}

/** Two blades meeting: a bright ring that dies fast, with its top kept in check. */
export function clash(velocity: number, seed: string): Float32Array {
  const random = noise(seed);
  const scrape = new Biquad('bandpass', 3100, 1.6);
  const root = 1180 * (1 + 0.12 * random());
  const partials = [1, 1.51, 2.09, 2.76, 3.42].map((ratio, k) => ({ step: (root * ratio * (1 + 0.01 * random())) / SAMPLE_RATE, level: 0.42 / (1 + 0.55 * k), fall: fall(0.15 / (1 + 0.3 * k)) }));
  return render(0.6, (t, i) => {
    let ring = 0;
    for (const p of partials) {
      ring += sine(p.step * i) * p.level;
      p.level *= p.fall;
    }
    return (ring + scrape.run(random()) * 0.8 * Math.exp(-t / 0.022)) * velocity * smooth(t / 0.0018) * smooth((0.6 - t) / 0.1);
  });
}

/** Something fast going past: a leap or a swing. */
export function whoosh(seconds: number, velocity: number, seed: string): Float32Array {
  const hiss = noise(seed);
  const air = new Biquad('bandpass', 500, 1.1);
  return render(seconds, (t, i) => {
    const p = t / seconds;
    if (i % 32 === 0) air.tune(380 + 1500 * Math.sin(Math.PI * p) ** 2, 1.1);
    return air.run(hiss()) * 1.5 * Math.sin(Math.PI * p) ** 2 * velocity;
  });
}

/** A shamisen: the koto's string, struck with a plectrum against a drum skin. */
export function shamisen(note: number, seconds: number, velocity: number, seed: string): Float32Array {
  const string = koto(note, seconds, Math.min(1, 0.55 + 0.45 * velocity), seed);
  const hiss = noise(`${seed}/plectrum`);
  const skin = new Biquad('bandpass', 950, 1);
  for (let i = 0; i < string.length; i++) {
    const t = i / SAMPLE_RATE;
    const slap = t < 0.05 ? skin.run(hiss()) * 0.5 * Math.exp(-t / 0.009) * smooth(t / 0.0015) : 0;
    string[i] = Math.tanh(string[i] * 1.9 + slap) * velocity;
  }
  return string;
}

/** Two hardwood blocks struck together, as before a play begins: dry, warm and quickly gone. */
export function clapper(velocity: number, seed: string): Float32Array {
  const random = noise(seed);
  const knock = new Biquad('bandpass', 1500, 1.2);
  const root = 880 * (1 + 0.03 * random());
  const partials = [
    [1, 0.62, 0.05],
    [1.83, 0.34, 0.032],
    [2.71, 0.12, 0.018],
  ].map(([ratio, level, decay]) => ({ step: (root * ratio) / SAMPLE_RATE, level, fall: fall(decay) }));
  return render(0.34, (t, i) => {
    let wood = 0;
    for (const p of partials) {
      wood += sine(p.step * i) * p.level;
      p.level *= p.fall;
    }
    return (wood + knock.run(random()) * 0.7 * Math.exp(-t / 0.007)) * velocity * smooth(t / 0.0018);
  });
}

/** A hand drum with laced heads: squeezing the cords bends each note upwards, "pon". */
export function handDrum(note: number, velocity: number, seed: string): Float32Array {
  const hiss = noise(seed);
  const palm = new Biquad('bandpass', 700, 0.9);
  const hz = midiToHz(note);
  let phase = 0;
  return render(0.6, (t) => {
    phase += (hz * (0.8 + 0.2 * smooth(t / 0.075))) / SAMPLE_RATE;
    const skin = sine(phase) * Math.exp(-t / 0.13) + 0.3 * sine(phase * 2.01) * Math.exp(-t / 0.06) + 0.1 * sine(phase * 3.02) * Math.exp(-t / 0.03);
    return (skin + palm.run(hiss()) * 0.8 * Math.exp(-t / 0.012)) * velocity * smooth(t / 0.003);
  });
}
