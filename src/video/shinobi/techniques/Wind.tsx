// Spiral Refactor: loose gusts wind themselves into one great cyclone that carries everything off.
import { seeded } from '../../random';
import { ridgeLine } from '../geometry';
import { mix, tint, type Ctx } from '../ink';
import { ink } from '../theme';
import { ease, fraction, paintGlowSky, paintRays, technique, type Stage } from './shared';

const { sumi } = ink.colors;
const TILT = 0.27;

/** The funnel at height v (0 the foot, 1 the top): centre and radius. */
function funnel({ fx, fy, unit, h, t }: Stage, v: number) {
  const foot = fy + unit * 0.46;
  const open = ease(t, 0, 15);
  return {
    x: fx + Math.sin(v * 3.6 - t * 0.09) * unit * 0.075 * v + Math.sin(t * 0.05) * unit * 0.03,
    y: foot - v * (foot + unit * 0.05) * open - (1 - open) * v * unit * 0.3,
    r: unit * (0.05 + 0.66 * v ** 1.55) * (0.3 + 0.7 * open),
  };
}

/**
 * A ribbon of wind round the funnel, drawn as a filled band that swells in the middle and tapers to
 * points. `from` and `to` are angles; the near side of the funnel is sin(angle) > 0.
 */
function ribbon(ctx: Ctx, at: { x: number; y: number; r: number }, from: number, to: number, thick: number, climb: number, color: string, line?: string) {
  const steps = 26;
  const upper: [number, number][] = [];
  const lower: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const a = from + (to - from) * s;
    const half = thick * Math.sin(Math.PI * s) ** 0.7;
    const x = at.x + Math.cos(a) * at.r;
    const y = at.y + Math.sin(a) * at.r * TILT - climb * s;
    upper.push([x, y - half]);
    lower.push([x + Math.cos(a) * half * 0.3, y + half * 0.7]);
  }
  ctx.beginPath();
  upper.forEach((point) => ctx.lineTo(...point));
  lower.reverse().forEach((point) => ctx.lineTo(...point));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (!line) return;
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1, thick * 0.1);
  ctx.beginPath();
  upper.forEach((point) => ctx.lineTo(...point));
  ctx.stroke();
}

/** A gust that ends in a curl, as on the Hidden Sand's print. */
function gust(ctx: Ctx, x: number, y: number, length: number, curl: number, flip: number) {
  ctx.beginPath();
  ctx.moveTo(x - (length * flip), y);
  ctx.bezierCurveTo(x - length * 0.6 * flip, y - curl, x - length * 0.3 * flip, y + curl * 0.7, x, y);
  ctx.arc(x, y - curl, curl, Math.PI / 2, flip > 0 ? -Math.PI * 0.85 : Math.PI * 1.85, flip > 0);
  ctx.stroke();
}

/** Leaves, slips of paper and broken twigs circling the funnel. */
function debris(stage: Stage, near: boolean) {
  const { ctx, unit, t, seed, colors } = stage;
  const random = seeded(`debris:${seed}`);
  for (let i = 0; i < 110; i++) {
    const v = fraction(random() + t * (0.004 + random() * 0.006));
    const at = funnel(stage, v);
    const a = random() * Math.PI * 2 + t * (0.2 - 0.1 * v + random() * 0.05);
    const out = 1.04 + random() * 0.42;
    const kind = random();
    const size = unit * (0.006 + random() * 0.016) * (0.6 + v);
    const spin = random() * 6 + t * (0.15 + random() * 0.2);
    if (Math.sin(a) > 0 !== near) continue;
    ctx.save();
    ctx.translate(at.x + Math.cos(a) * at.r * out, at.y + Math.sin(a) * at.r * out * TILT);
    ctx.rotate(spin);
    ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(spin * 1.3)));
    if (kind < 0.3) {
      ctx.fillStyle = near ? ink.colors.washi : '#7f9a7a';
      ctx.fillRect(-size * 1.3, -size * 0.8, size * 2.6, size * 1.6);
      ctx.fillStyle = tint(sumi, 0.6);
      for (let k = 0; k < 3; k++) ctx.fillRect(-size * 0.9, -size * 0.5 + k * size * 0.42, size * (1.7 - k * 0.4), size * 0.12);
    } else {
      ctx.fillStyle = kind < 0.75 ? mix(colors.primary, sumi, near ? 0.15 : 0.5) : sumi;
      ctx.beginPath();
      ctx.moveTo(-size * 1.5, 0);
      ctx.quadraticCurveTo(0, -size, size * 1.5, 0);
      ctx.quadraticCurveTo(0, size, -size * 1.5, 0);
      ctx.fill();
    }
    ctx.restore();
  }
}

export const Wind = technique('sand', (stage) => {
  const { ctx, w, h, unit, fx, fy, t, seed, colors } = stage;
  paintGlowSky(stage, 0.75);
  paintRays(stage, 0.24, 14);
  const random = seeded(`wind:${seed}`);

  // Loose gusts are drawn into the funnel from both sides.
  ctx.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const flip = random() < 0.5 ? 1 : -1;
    const s = fraction(random() + t * (0.013 + random() * 0.012));
    const reach = w * 0.95 * (1 - s);
    const y = h * (0.03 + random() * 0.85);
    ctx.strokeStyle = tint(random() < 0.3 ? '#ffffff' : colors.glow, 0.5 * Math.sin(Math.PI * s));
    ctx.lineWidth = unit * (0.003 + random() * 0.006);
    gust(ctx, fx - reach * flip, y, unit * (0.35 + random() * 0.5), unit * (0.03 + random() * 0.05), flip);
  }

  // Dunes torn up along the ground.
  for (let i = 0; i < 2; i++) {
    const line = ridgeLine(`dunes:${i}`, { base: fy + unit * (0.5 + i * 0.13), height: unit * 0.16, peakWidth: unit * 0.6 });
    ctx.fillStyle = mix(colors.deep, sumi, 0.25 + i * 0.4);
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, line(x + t * 2 * (i + 1)));
    ctx.lineTo(w, h);
    ctx.fill();
    ctx.strokeStyle = tint(colors.glow, 0.45);
    ctx.lineWidth = unit * 0.004;
    ctx.beginPath();
    for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, line(x + t * 2 * (i + 1)));
    ctx.stroke();
  }

  const bands = Array.from({ length: 46 }, () => ({
    v: random(),
    phase: random() * Math.PI * 2,
    span: 1.7 + random() * 1.5,
    thick: 0.35 + random() * 0.8,
    speed: 0.21 + random() * 0.08,
    shade: random(),
  })).sort((a, b) => a.v - b.v);

  // The hollow of the funnel, then its far side, what it carries, and its near side.
  const steps = 40;
  ctx.fillStyle = tint(mix(colors.deep, sumi, 0.35), 0.82);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const at = funnel(stage, i / steps);
    ctx.lineTo(at.x - at.r * 0.97, at.y);
  }
  for (let i = steps; i >= 0; i--) {
    const at = funnel(stage, i / steps);
    ctx.lineTo(at.x + at.r * 0.97, at.y);
  }
  ctx.fill();
  const turn = (band: (typeof bands)[number]) => band.phase + t * band.speed * (1.25 - 0.45 * band.v);
  for (const near of [false, true]) {
    if (near) debris(stage, false);
    for (const band of bands) {
      const at = funnel(stage, band.v);
      const thick = unit * (0.012 + 0.052 * band.v) * band.thick;
      const start = turn(band);
      // Cut the ribbon where it passes behind, half a turn at a time.
      const turns = Math.floor(start / Math.PI);
      for (let k = turns; k <= turns + Math.ceil(band.span / Math.PI) + 1; k++) {
        const isNear = ((k % 2) + 2) % 2 === 0;
        if (isNear !== near) continue;
        const from = Math.max(start, k * Math.PI);
        const to = Math.min(start + band.span, (k + 1) * Math.PI);
        if (to - from < 0.12) continue;
        const color = near
          ? band.shade < 0.3 ? '#f2fff8' : band.shade < 0.62 ? colors.glow : band.shade < 0.88 ? colors.primary : mix(colors.primary, colors.deep, 0.5)
          : mix(colors.deep, colors.primary, 0.15 + band.shade * 0.3);
        ribbon(ctx, at, from, to, thick, unit * 0.03, color, near ? tint(sumi, 0.35) : undefined);
      }
    }
  }
  debris(stage, true);

  // Blades of wind fly off towards the viewer.
  for (let i = 0; i < 9; i++) {
    const s = fraction(random() + t * 0.021);
    const a = random() * Math.PI * 2;
    const bow = random() * 0.8 + 0.5;
    const d = unit * (0.12 + 1.25 * s * s);
    const r = unit * (0.05 + 0.3 * s);
    ctx.save();
    ctx.translate(fx + Math.cos(a) * d, fy + Math.sin(a) * d * 0.9);
    ctx.rotate(a);
    ctx.globalAlpha = Math.sin(Math.PI * s) * ease(t, 6, 14);
    ctx.fillStyle = '#f2fff8';
    ctx.beginPath();
    ctx.arc(0, 0, r, -bow, bow);
    ctx.quadraticCurveTo(r * 0.82, 0, Math.cos(-bow) * r, Math.sin(-bow) * r);
    ctx.fill();
    ctx.restore();
  }

  // Sand boils at the foot.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + t * 0.12;
    const s = fraction(random() + t * 0.03);
    ctx.fillStyle = tint(i % 2 === 0 ? colors.glow : colors.primary, 0.5 * (1 - s));
    ctx.beginPath();
    ctx.arc(fx + Math.cos(a) * unit * (0.08 + 0.4 * s), fy + unit * 0.47 + Math.sin(a) * unit * 0.07, unit * (0.02 + 0.07 * s), 0, Math.PI * 2);
    ctx.fill();
  }
});
