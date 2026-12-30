// Pull Request Dragon: a dragon of living water spirals up out of the waves and bares its teeth.
import { seeded } from '../../random';
import { mix, tint, type Ctx } from '../ink';
import { ink } from '../theme';
import { ease, fraction, paintGlowSky, paintRays, technique, type Stage } from './shared';

const { sumi } = ink.colors;
const FOAM = '#f0fbff';
const TURNS = 2.15;
/** Where on its last turn the head stops: at the front, looking left. */
const HEAD_ANGLE = Math.PI * 0.62;
const SAMPLES = 340;

type Spine = { x: number; y: number; /** 1 nearest the viewer, -1 behind. */ depth: number; r: number; nx: number; ny: number; s: number };

/** The dragon's spine from tail to head, a helix that climbs the frame. */
function spine({ fx, fy, unit, h, t }: Stage): Spine[] {
  const grown = 0.32 + 0.68 * ease(t, 0, 22);
  const foot = h + unit * 0.2;
  // Low enough that the whole head stays in the frame.
  const top = Math.max(fy - unit * 0.42, unit * 0.27);
  const at = (s: number) => {
    const angle = HEAD_ANGLE - (1 - s) * TURNS * Math.PI * 2 + Math.sin(t * 0.06 + s * 5) * 0.12 * (1 - s * 0.5);
    const wide = unit * (0.43 - 0.13 * s) * (1 + 0.04 * Math.sin(t * 0.09 + s * 9));
    const depth = Math.sin(angle);
    return { x: fx + Math.cos(angle) * wide, y: foot + (top - foot) * s ** 0.92 + depth * unit * 0.07, depth };
  };
  const points = Array.from({ length: SAMPLES }, (_, i) => {
    const s = (i / (SAMPLES - 1)) * grown;
    return { ...at(s), s };
  });
  return points.map((point, i) => {
    const before = points[Math.max(i - 1, 0)];
    const after = points[Math.min(i + 1, SAMPLES - 1)];
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    // The normal on the upper side, where the fins are.
    let nx = (after.y - before.y) / length;
    let ny = -(after.x - before.x) / length;
    if (ny > 0) [nx, ny] = [-nx, -ny];
    const along = i / (SAMPLES - 1);
    const r = unit * 0.088 * Math.min(1, 0.12 + along * 2.6) * (1 - 0.3 * Math.max(0, along - 0.8) / 0.2) * (1 + 0.1 * point.depth);
    return { ...point, r, nx, ny };
  });
}

function discs(ctx: Ctx, run: Spine[], grow: number, extra: number, shift: number, color: (point: Spine) => string) {
  for (const point of run) {
    const { x, y, r, nx, ny } = point;
    const px = x - nx * r * shift;
    const py = y - ny * r * shift;
    ctx.fillStyle = color(point);
    ctx.beginPath();
    ctx.arc(px, py, r * grow + extra, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Samples by which a far stretch runs on under the near one, so that the bend has no seam. */
const OVERLAP = 14;

/** One stretch of the body, wholly in front of the axis or behind it. */
function drawRun(ctx: Ctx, run: Spine[], near: boolean, unit: number, colors: Stage['colors'], t: number) {
  // Darker the further away, without a step where near meets far.
  const shade = (color: string, { depth }: Spine) => mix(color, colors.deep, Math.min(Math.max(0.36 - 0.42 * depth, 0), 0.7));
  // Fins: a crest of water along the back.
  for (const [i, point] of run.entries()) {
    const { x, y, r, nx, ny } = point;
    if (i % 5 !== 0 || Math.abs(point.depth) < 0.3) continue;
    const tall = r * (0.75 + 0.25 * Math.sin(i * 1.9 + t * 0.4));
    const back = run[Math.max(i - 7, 0)];
    const tip = { x: back.x + nx * (r + tall), y: back.y + ny * (r + tall) };
    const ahead = run[Math.min(i + 4, run.length - 1)];
    ctx.beginPath();
    ctx.moveTo(back.x + nx * r * 0.5, back.y + ny * r * 0.5);
    ctx.quadraticCurveTo(x + nx * r * 1.1, y + ny * r * 1.1, tip.x, tip.y);
    ctx.quadraticCurveTo(ahead.x + nx * r * 1.3, ahead.y + ny * r * 1.3, ahead.x + nx * r * 0.5, ahead.y + ny * r * 0.5);
    ctx.closePath();
    ctx.fillStyle = shade(colors.glow, point);
    ctx.fill();
    ctx.strokeStyle = sumi;
    ctx.lineWidth = unit * 0.004;
    ctx.stroke();
  }
  const last = run[run.length - 1].s;
  const outlined = near ? run.filter((point, i) => i >= OVERLAP && (i < run.length - OVERLAP || last > 0.97)) : run;
  discs(ctx, outlined, 1, unit * 0.006, 0, () => sumi);
  discs(ctx, run, 1, 0, 0, (point) => shade(mix(colors.primary, colors.deep, 0.45), point));
  discs(ctx, run, 0.86, 0, -0.12, (point) => shade(colors.primary, point));
  // Pale belly with cross bands; it turns out of sight at the bends.
  const turned = run.filter(({ depth }) => Math.abs(depth) > 0.16).map((point) => ({ ...point, belly: Math.min(1, (Math.abs(point.depth) - 0.16) * 2.4) }));
  for (const point of turned) discs(ctx, [point], 0.46 * point.belly, 0, 1 - 0.5 * point.belly, (at) => shade(mix(colors.glow, FOAM, 0.35), at));
  ctx.lineCap = 'round';
  let gone = 0;
  for (let i = 1; i < run.length; i++) {
    const point = run[i];
    const { x, y, r, nx, ny } = point;
    gone += Math.hypot(x - run[i - 1].x, y - run[i - 1].y);
    const step = r * 0.42;
    if (gone < step) continue;
    gone = 0;
    const tx = -ny;
    const ty = nx;
    if (Math.abs(point.depth) < 0.45) continue;
    ctx.strokeStyle = colors.deep;
    ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.moveTo(x - nx * r * 0.16, y - ny * r * 0.16);
    ctx.quadraticCurveTo(x - nx * r * 0.5 + tx * r * 0.16, y - ny * r * 0.5 + ty * r * 0.16, x - nx * r * 0.88, y - ny * r * 0.88);
    ctx.stroke();
    // Scales: overlapping arcs across the back, brighter towards the light.
    for (const [k, across] of [0.02, 0.32, 0.62].entries()) {
      const offset = (i % 2) * 0.12 + across;
      const cx = x + nx * r * offset;
      const cy = y + ny * r * offset;
      const facing = Math.atan2(ty, tx);
      ctx.strokeStyle = shade(k === 2 ? FOAM : colors.glow, point);
      ctx.lineWidth = r * 0.055;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.2, facing - 1.25, facing + 1.25);
      ctx.stroke();
    }
  }
}

/** The head, drawn looking right in units of its own length, then mirrored to look where it goes. */
function drawHead(ctx: Ctx, at: Spine, unit: number, colors: Stage['colors'], t: number, roar: number) {
  const size = unit * 0.36;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(-size, size);
  ctx.rotate(-0.16 + 0.05 * Math.sin(t * 0.11));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const line = 0.022;
  const shape = (fill: string, draw: () => void) => {
    ctx.beginPath();
    draw();
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = sumi;
    ctx.lineWidth = line;
    ctx.stroke();
  };

  // Mane: locks of water streaming back, longest at the top.
  const locks = 11;
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < locks; i++) {
      const v = i / (locks - 1);
      const wave = Math.sin(t * 0.3 - i * 0.8 + layer) * 0.08;
      const length = (0.86 - 0.36 * v) * (layer === 0 ? 1.12 : 0.8);
      const y0 = -0.36 + v * 0.74;
      const x0 = 0.1 - 0.1 * Math.abs(v - 0.4);
      const tipX = x0 - length;
      const tipY = y0 - 0.34 + v * 0.62 + wave;
      shape(layer === 0 ? mix(colors.deep, colors.primary, 0.4) : i % 2 === 0 ? colors.glow : FOAM, () => {
        ctx.moveTo(x0, y0 - 0.07);
        ctx.bezierCurveTo(x0 - length * 0.4, y0 - 0.16 + wave, x0 - length * 0.7, tipY + 0.1, tipX, tipY);
        ctx.bezierCurveTo(x0 - length * 0.6, tipY + 0.2, x0 - length * 0.3, y0 + 0.1, x0, y0 + 0.08);
      });
    }
  }
  // Antlers.
  for (const [dx, dy, color] of [[0.09, 0.05, mix('#e9dcb4', sumi, 0.35)], [0, 0, '#f3e7c2']] as const) {
    shape(color, () => {
      ctx.moveTo(0.1 + dx, -0.3 + dy);
      ctx.bezierCurveTo(0.02 + dx, -0.56, -0.2 + dx, -0.7, -0.5 + dx, -0.74 + dy);
      ctx.bezierCurveTo(-0.34 + dx, -0.68, -0.26 + dx, -0.64, -0.2 + dx, -0.59 + dy);
      ctx.bezierCurveTo(-0.3 + dx, -0.56, -0.38 + dx, -0.52, -0.46 + dx, -0.46 + dy);
      ctx.bezierCurveTo(-0.3 + dx, -0.5, -0.18 + dx, -0.5, -0.1 + dx, -0.5 + dy);
      ctx.bezierCurveTo(-0.04 + dx, -0.42, -0.04 + dx, -0.36, -0.04 + dx, -0.26 + dy);
    });
  }

  // Mouth, then the lower jaw, hinged open.
  shape('#5a1220', () => {
    ctx.moveTo(0.1, -0.02);
    ctx.lineTo(0.92, 0.06);
    ctx.lineTo(0.72, 0.06 + 0.42 * roar);
    ctx.lineTo(0.16, 0.26);
  });
  ctx.save();
  ctx.translate(0.12, 0.14);
  ctx.rotate(0.5 * roar);
  shape('#ff8f8a', () => {
    ctx.moveTo(0.12, 0.02);
    ctx.bezierCurveTo(0.35, -0.12, 0.5, 0.06, 0.66, -0.06 - 0.03 * Math.sin(t * 0.5));
    ctx.bezierCurveTo(0.56, 0.1, 0.4, 0.12, 0.14, 0.12);
  });
  for (const x of [0.34, 0.48, 0.62, 0.72]) {
    shape(FOAM, () => {
      ctx.moveTo(x - 0.035, 0.09);
      ctx.lineTo(x + 0.01, -0.07);
      ctx.lineTo(x + 0.04, 0.09);
    });
  }
  shape(colors.primary, () => {
    ctx.moveTo(-0.16, -0.02);
    ctx.bezierCurveTo(0.1, 0.12, 0.42, 0.08, 0.76, 0.06);
    ctx.bezierCurveTo(0.86, 0.08, 0.84, 0.18, 0.74, 0.19);
    ctx.bezierCurveTo(0.5, 0.26, 0.12, 0.32, -0.16, 0.2);
  });
  // Beard.
  for (let i = 0; i < 4; i++) {
    const x = 0.12 + i * 0.16;
    shape(i % 2 === 0 ? colors.glow : FOAM, () => {
      ctx.moveTo(x, 0.2);
      ctx.quadraticCurveTo(x - 0.06, 0.34, x - 0.22, 0.42 + 0.04 * Math.sin(t * 0.3 + i));
      ctx.quadraticCurveTo(x + 0.02, 0.4, x + 0.12, 0.2);
    });
  }
  ctx.restore();

  // Fangs hang from the upper lip.
  for (const [x, long] of [[0.86, 0.17], [0.72, 0.1], [0.6, 0.12], [0.48, 0.09], [0.37, 0.08]]) {
    shape(FOAM, () => {
      ctx.moveTo(x - 0.045, 0.07);
      ctx.lineTo(x - 0.005, 0.09 + long);
      ctx.lineTo(x + 0.04, 0.07);
    });
  }
  // Skull, brow and muzzle.
  shape(colors.primary, () => {
    ctx.moveTo(-0.24, -0.2);
    ctx.bezierCurveTo(-0.08, -0.42, 0.14, -0.44, 0.28, -0.34);
    ctx.bezierCurveTo(0.36, -0.26, 0.44, -0.2, 0.58, -0.2);
    ctx.bezierCurveTo(0.7, -0.28, 0.86, -0.28, 0.93, -0.18);
    ctx.bezierCurveTo(1.03, -0.12, 1.04, 0.02, 0.96, 0.08);
    ctx.bezierCurveTo(0.78, 0.14, 0.56, 0.06, 0.38, 0.12);
    ctx.bezierCurveTo(0.24, 0.18, 0.16, 0.24, 0.04, 0.3);
    ctx.bezierCurveTo(-0.12, 0.3, -0.24, 0.16, -0.24, -0.2);
  });
  // Light along the muzzle and cheek.
  ctx.fillStyle = colors.glow;
  ctx.beginPath();
  ctx.moveTo(0.3, -0.28);
  ctx.bezierCurveTo(0.42, -0.17, 0.52, -0.15, 0.62, -0.17);
  ctx.bezierCurveTo(0.74, -0.24, 0.84, -0.24, 0.9, -0.16);
  ctx.bezierCurveTo(0.74, -0.18, 0.7, -0.1, 0.56, -0.1);
  ctx.bezierCurveTo(0.44, -0.1, 0.34, -0.18, 0.3, -0.28);
  ctx.fill();
  ctx.strokeStyle = colors.deep;
  ctx.lineWidth = 0.02;
  for (const [x, y, r] of [[0.06, 0.06, 0.09], [-0.06, -0.02, 0.09], [-0.08, 0.14, 0.09], [0.0, -0.14, 0.08]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, -1.1, 1.1);
    ctx.stroke();
  }
  ctx.fillStyle = sumi;
  ctx.beginPath();
  ctx.ellipse(0.88, -0.14, 0.04, 0.022, -0.5, 0, Math.PI * 2);
  ctx.fill();
  // Fierce eye under a heavy brow.
  shape('#fff27a', () => {
    ctx.moveTo(0.2, -0.13);
    ctx.quadraticCurveTo(0.34, -0.2, 0.46, -0.06);
    ctx.quadraticCurveTo(0.32, -0.02, 0.2, -0.13);
  });
  ctx.fillStyle = sumi;
  ctx.beginPath();
  ctx.ellipse(0.345, -0.105, 0.02, 0.05, 0.1, 0, Math.PI * 2);
  ctx.fill();
  shape(FOAM, () => {
    ctx.moveTo(0.52, -0.1);
    ctx.bezierCurveTo(0.4, -0.24, 0.26, -0.26, 0.12, -0.2);
    ctx.bezierCurveTo(0.02, -0.26, -0.06, -0.34, -0.2, -0.36);
    ctx.bezierCurveTo(-0.02, -0.46, 0.2, -0.42, 0.34, -0.3);
    ctx.bezierCurveTo(0.42, -0.24, 0.48, -0.18, 0.52, -0.1);
  });
  // Whiskers trail behind as it moves.
  for (const side of [0, 1]) {
    ctx.beginPath();
    ctx.moveTo(0.9, -0.02 + side * 0.04);
    for (let i = 1; i <= 24; i++) {
      const s = i / 24;
      ctx.lineTo(0.9 + 0.42 * Math.sin(s * 2.6) - s * 1.5, -0.02 + (side === 0 ? -0.95 : 0.75) * s ** 1.3 + Math.sin(s * 8 - t * 0.28 + side) * 0.09 * s);
    }
    ctx.strokeStyle = sumi;
    ctx.lineWidth = 0.05;
    ctx.stroke();
    ctx.strokeStyle = colors.glow;
    ctx.lineWidth = 0.028;
    ctx.stroke();
  }
  ctx.restore();
}

/** A breaking wave in the manner of an old print: hollow face, striped back and fingers of foam. */
function crest(ctx: Ctx, x: number, y: number, size: number, flip: number, colors: Stage['colors'], shade: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * flip, size);
  const back = () => {
    ctx.moveTo(-1.5, 0.9);
    ctx.bezierCurveTo(-0.85, 0.62, -0.6, -0.52, 0.12, -0.72);
    ctx.bezierCurveTo(0.56, -0.84, 0.9, -0.52, 0.82, -0.12);
    ctx.bezierCurveTo(0.7, -0.44, 0.36, -0.44, 0.24, -0.1);
    ctx.bezierCurveTo(0.1, 0.36, 0.6, 0.72, 1.5, 0.9);
    ctx.closePath();
  };
  ctx.beginPath();
  back();
  ctx.fillStyle = mix(colors.primary, colors.deep, shade);
  ctx.fill();
  ctx.strokeStyle = sumi;
  ctx.lineWidth = 0.022;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const d = i * 0.11;
    ctx.strokeStyle = i % 2 === 0 ? mix(colors.glow, colors.primary, shade) : mix(colors.deep, colors.primary, 0.25);
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(-1.3 + d, 1);
    ctx.bezierCurveTo(-0.7 + d, 0.6, -0.5 + d * 0.8, -0.42 + d * 0.5, 0.12 + d * 0.3, -0.62 + d * 0.7);
    ctx.stroke();
  }
  ctx.restore();
  // Foam along the lip, breaking into claws.
  const lip = [[-0.36, -0.38], [-0.2, -0.54], [-0.02, -0.68], [0.18, -0.77], [0.38, -0.78], [0.56, -0.71], [0.71, -0.58], [0.81, -0.41], [0.86, -0.22], [0.84, -0.03]];
  for (const [fill, extra] of [[sumi, 0.02], [mix(FOAM, colors.glow, shade * 0.7), 0]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    lip.forEach(([lx, ly], i) => {
      const r = 0.055 + 0.055 * Math.sin((i / (lip.length - 1)) * Math.PI) + (i % 2) * 0.014 + extra;
      ctx.moveTo(lx + r, ly);
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      if (i > 3) {
        const cx = lx + 0.13;
        const cy = ly + 0.1;
        ctx.moveTo(cx + r * 0.5, cy);
        ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
      }
    });
    ctx.fill();
  }
  ctx.restore();
}

/** Rows of old-map waves across the foot of the frame. */
function swell({ ctx, w, h, unit, t, colors }: Stage, top: number) {
  const r = unit * 0.085;
  for (let row = 0; top + row * r * 0.5 < h + r; row++) {
    const y = top + row * r * 0.5 + Math.sin(t * 0.13 + row) * r * 0.12;
    const slide = ((t * (row % 2 === 0 ? 1.6 : -1.6)) % (r * 2)) - r * 2;
    for (let x = slide + (row % 2) * r; x < w + r * 2; x += r * 2) {
      for (const [k, color] of [[1.04, sumi], [1, mix(colors.primary, colors.deep, 0.35 + row * 0.05)], [0.78, FOAM], [0.7, mix(colors.deep, colors.primary, 0.25)], [0.42, colors.glow], [0.34, colors.deep]] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y + r, r * k, Math.PI, 0);
        ctx.fill();
      }
    }
  }
}

export const Water = technique('mist', (stage) => {
  const { ctx, w, h, unit, fx, fy, t, seed, colors } = stage;
  paintGlowSky(stage, 0.72);
  paintRays(stage, 0.3, 16);
  const random = seeded(`water:${seed}`);

  const sea = h - Math.min(h * 0.24, unit * 0.36);
  const swellUp = (1 - ease(t, 0, 14)) * unit * 0.4;
  const roll = (i: number) => Math.sin(t * 0.09 + i * 1.7) * unit * 0.03;
  // Far crests lean in towards the dragon from both sides.
  for (const [i, [dx, size]] of [[-0.95, 0.42], [0.95, 0.44], [-0.55, 0.34], [0.58, 0.32]].entries()) {
    crest(ctx, fx + dx * Math.max(w * 0.5, unit * 0.62) + roll(i), sea - unit * 0.1 + swellUp + roll(i + 3), unit * size, dx < 0 ? 1 : -1, colors, 0.5);
  }

  const points = spine(stage);
  const bends = points.flatMap((point, i) => (i === 0 || point.depth > 0 !== points[i - 1].depth > 0 ? [i] : []));
  const runs = bends.map((from, k) => {
    const to = bends[k + 1] ?? points.length;
    const near = points[from].depth > 0;
    const more = near ? 1 : OVERLAP;
    return { near, points: points.slice(Math.max(0, from - more), to + more) };
  });
  for (const front of [false, true]) {
    for (const run of runs) {
      if (run.near === front && run.points.length > 2) drawRun(ctx, run.points, run.near, unit, colors, t);
    }
    // Water thrown off by the coils, between its far and near sides.
    if (front) continue;
    ctx.strokeStyle = tint(FOAM, 0.55);
    for (let i = 0; i < 5; i++) {
      const p = fraction(random() + t * 0.018);
      ctx.lineWidth = unit * 0.012 * (1 - p);
      ctx.beginPath();
      ctx.ellipse(fx, sea - p * unit * 1.2, unit * (0.3 + 0.35 * p), unit * (0.06 + 0.05 * p), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawHead(ctx, points[points.length - 1], unit, colors, t, 0.35 + 0.65 * ease(t, 14, 10));

  for (let i = 0; i < 120; i++) {
    const life = 24 + random() * 26;
    const p = fraction(random() + t / life);
    const a = -Math.PI / 2 + (random() - 0.5) * 2.4;
    const speed = unit * (0.5 + random() * 1.1);
    const x = fx + Math.cos(a) * speed * p + (random() - 0.5) * unit * 0.5;
    const y = sea + Math.sin(a) * speed * p * 1.35 + p * p * unit * 1.3;
    const r = unit * (0.003 + random() ** 3 * 0.014) * (1 - p * 0.4);
    ctx.fillStyle = i % 4 === 0 ? colors.glow : FOAM;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  crest(ctx, fx - Math.max(w * 0.36, unit * 0.46) + roll(5), sea + unit * 0.13 + swellUp, unit * 0.36, 1, colors, 0.15);
  crest(ctx, fx + Math.max(w * 0.38, unit * 0.48) + roll(6), sea + unit * 0.11 + swellUp, unit * 0.38, -1, colors, 0.12);
  swell(stage, sea + unit * 0.12 + swellUp);
});
