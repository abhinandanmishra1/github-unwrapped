// Monolith Wall: slabs of the mountain burst up, rank behind rank, until they fill the sky.
import { seeded } from '../../random';
import { mix, tint, type Ctx } from '../ink';
import { ink } from '../theme';
import { burst, ease, paintGlowSky, paintRays, puff, technique, type Stage } from './shared';

const { sumi } = ink.colors;

type Slab = { x: number; base: number; w: number; h: number; from: number; lean: number; tone: number; cut: number; hero?: boolean };

/** The wall: far slabs small and pale, near ones huge and dark, and one great stone in the middle. */
function slabs({ w, h, unit, fx, fy, seed }: Stage): Slab[] {
  const random = seeded(`slabs:${seed}`);
  const list: Slab[] = [];
  for (const [row, { base, tall, wide, from, tone }] of [
    { base: fy + unit * 0.3, tall: 0.95, wide: 0.17, from: 7, tone: 0.75 },
    { base: fy + unit * 0.4, tall: 0.78, wide: 0.21, from: 4, tone: 0.48 },
    { base: fy + unit * 0.56, tall: 0.5, wide: 0.27, from: 1, tone: 0.2 },
  ].entries()) {
    const step = unit * wide * 0.92;
    const count = Math.ceil(w / step / 2) + 1;
    for (let i = -count; i <= count; i++) {
      const x = fx + (i + (row % 2) * 0.5) * step + (random() - 0.5) * step * 0.2;
      const near = Math.abs(x - fx) / Math.max(w * 0.5, unit * 0.5);
      // Lower towards the middle in the nearest row, so that it frames the great stone.
      const shape = row === 2 ? 0.35 + 0.85 * Math.min(near, 1.1) : 1.12 - 0.35 * near;
      list.push({ x, base, w: step * (0.9 + random() * 0.22), h: unit * tall * shape * (0.82 + random() * 0.36), from: from + Math.abs(i) * 1.1, lean: (random() - 0.5) * 0.05, tone, cut: random() });
    }
    if (row === 1) list.push({ x: fx, base: base + unit * 0.05, w: unit * 0.44, h: Math.min(unit * 1.12, base - h * 0.06), from: 0, lean: 0, tone: 0.05, cut: 0.4, hero: true });
  }
  return list;
}

function drawSlab({ ctx, unit, h, t, colors }: Stage, slab: Slab) {
  const up = burst(t, slab.from, 11);
  if (up <= 0) return;
  const tall = slab.h * up;
  const half = slab.w / 2;
  const side = half * 0.42;
  const face = mix(mix(colors.deep, sumi, 0.15), mix(colors.primary, colors.deep, 0.35), slab.tone);
  const light = mix(face, colors.glow, slab.hero ? 0.32 : 0.22);
  const dark = mix(face, sumi, 0.55);
  const top = -tall;
  const slant = half * (0.18 + slab.cut * 0.3);
  const deep = h - slab.base + unit * 0.1;
  ctx.save();
  ctx.translate(slab.x, slab.base);
  ctx.rotate(slab.lean);
  const front = () => {
    ctx.beginPath();
    ctx.moveTo(-half, deep);
    ctx.lineTo(-half * 0.93, top + slant);
    ctx.lineTo(-half * 0.7, top + slant * 0.4);
    ctx.lineTo(half * 0.55, top + slant * 0.72);
    ctx.lineTo(half * 0.9, top + slant * 1.4);
    ctx.lineTo(half, deep);
    ctx.closePath();
  };
  // Side and top faces first: the slab is a block, lit from the upper left.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(half * 0.5, top + slant * 0.72);
  ctx.lineTo(half * 0.5 + side * 0.8, top + slant * 0.1);
  ctx.lineTo(half + side * 0.8, top + slant * 1.1);
  ctx.lineTo(half + side, deep);
  ctx.lineTo(half * 0.9, deep);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = mix(light, colors.glow, 0.5);
  ctx.beginPath();
  ctx.moveTo(-half * 0.7, top + slant * 0.42);
  ctx.lineTo(-half * 0.7 + side * 0.9, top - slant * 0.22);
  ctx.lineTo(half * 0.52 + side * 0.8, top + slant * 0.1);
  ctx.lineTo(half * 0.55, top + slant * 0.74);
  ctx.closePath();
  ctx.fill();
  front();
  const wash = ctx.createLinearGradient(0, top, 0, 0);
  wash.addColorStop(0, light);
  wash.addColorStop(0.35, face);
  wash.addColorStop(1, dark);
  ctx.fillStyle = wash;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Courses of cut stone with a few broken joints.
  const random = seeded(`courses:${Math.round(slab.cut * 1e6)}`);
  const course = unit * (slab.hero ? 0.085 : 0.066);
  ctx.strokeStyle = tint(sumi, 0.5);
  ctx.lineWidth = unit * 0.0035;
  ctx.beginPath();
  for (let y = top + slant * 1.5, row = 0; y < deep; y += course, row++) {
    ctx.moveTo(-half, y);
    ctx.lineTo(half, y + course * 0.04);
    for (let x = -half + ((row % 2) * 0.5 + random() * 0.2) * course * 1.6; x < half; x += course * (1.5 + random() * 0.5)) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * course * 0.06, y + course);
    }
  }
  ctx.stroke();
  // Light from the left edge.
  const rim = ctx.createLinearGradient(-half, 0, -half * 0.55, 0);
  rim.addColorStop(0, tint(colors.glow, 0.5));
  rim.addColorStop(1, tint(colors.glow, 0));
  ctx.fillStyle = rim;
  ctx.fillRect(-half, top, half, tall);
  // Cracks glow where the power runs through.
  ctx.lineCap = 'round';
  for (let i = 0; i < (slab.hero ? 6 : 2); i++) {
    let x = (random() - 0.5) * half * 1.6;
    let y = 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const reach = tall * (0.3 + random() * 0.45);
    while (y > -reach) {
      x += (random() - 0.5) * unit * 0.07;
      y -= unit * (0.03 + random() * 0.05);
      ctx.lineTo(x, y);
    }
    const heat = 0.55 + 0.45 * Math.sin(t * 0.25 + i * 2 + slab.cut * 9);
    ctx.strokeStyle = tint(colors.primary, 0.4 * heat);
    ctx.lineWidth = unit * 0.016;
    ctx.stroke();
    ctx.strokeStyle = tint(colors.glow, 0.9 * heat);
    ctx.lineWidth = unit * 0.0045;
    ctx.stroke();
  }
  ctx.restore();
  front();
  ctx.strokeStyle = tint(sumi, 0.85);
  ctx.lineWidth = unit * 0.005;
  ctx.stroke();
  if (slab.hero) carve(ctx, top + slant + slab.w * 0.62, slab.w * 0.62, unit, ease(t, 13, 12), colors);
  ctx.restore();
}

/** The element's kanji, 土, as three strokes of a broad brush in a -0.5..0.5 box. */
function kanji(ctx: Ctx, size: number, dx: number, dy: number) {
  const stroke = (points: number[][]) => {
    ctx.moveTo(dx + points[0][0] * size, dy + points[0][1] * size);
    for (const [ax, ay, x, y] of points.slice(1)) ctx.quadraticCurveTo(dx + ax * size, dy + ay * size, dx + x * size, dy + y * size);
    ctx.closePath();
  };
  ctx.beginPath();
  stroke([[-0.33, -0.13], [-0.27, -0.2, -0.2, -0.16], [0.05, -0.17, 0.24, -0.23], [0.34, -0.22, 0.31, -0.12], [0.05, -0.08, -0.24, -0.03], [-0.33, -0.04, -0.33, -0.13]]);
  stroke([[-0.1, -0.5], [0.02, -0.55, 0.08, -0.44], [0.05, -0.05, 0.07, 0.38], [0, 0.42, -0.07, 0.38], [-0.04, 0, -0.1, -0.5]]);
  stroke([[-0.5, 0.36], [-0.44, 0.27, -0.34, 0.32], [0.05, 0.31, 0.36, 0.25], [0.53, 0.28, 0.5, 0.41], [0.05, 0.4, -0.36, 0.47], [-0.5, 0.48, -0.5, 0.36]]);
}

/** Cut deep into the great stone, then filling with light. */
function carve(ctx: Ctx, y: number, size: number, unit: number, lit: number, colors: Stage['colors']) {
  kanji(ctx, size, unit * 0.005, y + unit * 0.006);
  ctx.fillStyle = tint(colors.glow, 0.5);
  ctx.fill('nonzero');
  kanji(ctx, size, 0, y);
  ctx.fillStyle = mix(colors.deep, sumi, 0.6);
  ctx.fill('nonzero');
  if (lit <= 0) return;
  ctx.save();
  ctx.shadowColor = colors.primary;
  ctx.shadowBlur = unit * 0.07 * lit;
  ctx.fillStyle = tint('#fff4cf', lit);
  ctx.fill('nonzero');
  ctx.restore();
}

/** Lumps of rock thrown up by the slabs, tumbling. */
function rocks({ ctx, w, h, unit, fx, fy, t, seed, colors }: Stage, near: boolean) {
  const random = seeded(`rocks:${seed}:${near}`);
  for (let i = 0; i < (near ? 26 : 44); i++) {
    const from = random() * 14;
    const side = random() * 2 - 1;
    const lift = unit * (1.1 + random() * 1.5);
    const size = unit * (near ? 0.022 + random() * 0.05 : 0.008 + random() * 0.02);
    const spin = random() * 6 + t * (random() - 0.5) * 0.3;
    const corners = Array.from({ length: 7 }, () => 0.7 + random() * 0.45);
    const s = (t - from) / 30;
    if (s < 0) continue;
    const x = fx + side * w * (0.12 + 0.55 * s);
    const y = fy + unit * 0.45 - lift * s + unit * 1.35 * s * s;
    if (y > h + size) continue;
    const path = () => {
      ctx.beginPath();
      corners.forEach((r, k) => {
        const a = spin + (k / corners.length) * Math.PI * 2;
        ctx.lineTo(x + Math.cos(a) * size * r, y + Math.sin(a) * size * r);
      });
      ctx.closePath();
    };
    path();
    ctx.fillStyle = near ? mix(colors.deep, sumi, 0.35) : mix(colors.deep, colors.primary, 0.3);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.translate(-size * 0.4, -size * 0.45);
    path();
    ctx.fillStyle = mix(colors.primary, colors.deep, near ? 0.25 : 0.1);
    ctx.fill();
    ctx.restore();
    path();
    ctx.strokeStyle = tint(sumi, 0.8);
    ctx.lineWidth = Math.max(1, unit * 0.003);
    ctx.stroke();
  }
}

export const Earth = technique('stone', (stage) => {
  const { ctx, w, h, unit, fy, t, seed, colors } = stage;
  paintGlowSky(stage, 0.72);
  paintRays(stage, 0.4, 18);
  rocks(stage, false);
  const wall = slabs(stage);
  for (const slab of wall) drawSlab(stage, slab);
  rocks(stage, true);

  // Dust rolls out along the ground and settles.
  const random = seeded(`dust:${seed}`);
  for (let row = 0; row < 3; row++) {
    const count = Math.ceil((w / unit) * 9);
    for (let i = 0; i < count; i++) {
      const x = ((i + random()) / count) * w * 1.1 - w * 0.05 + Math.sin(t * 0.05 + i * 2) * unit * 0.02;
      const swell = 0.55 + 0.6 * ease(t, random() * 5, 16) - 0.25 * ease(t, 24, 50);
      const base = Math.max(fy + unit * 0.62, h - unit * 0.26);
      puff(ctx, x, base + row * unit * 0.09, unit * (0.09 + random() * 0.075) * swell, mix(mix(colors.primary, colors.deep, 0.35 + row * 0.25), sumi, row * 0.2), tint(colors.glow, 0.5));
    }
  }
});
