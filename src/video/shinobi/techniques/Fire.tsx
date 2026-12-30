// Merge Inferno: two rivers of fire race in from the sides and merge into one tower of flame.
import { seeded } from '../../random';
import { mix, tint, type Ctx } from '../ink';
import { ease, fraction, paintGlowSky, paintRays, paintShock, technique, type Stage } from './shared';

type Tongue = { x: number; y: number; /** Radians; 0 points up. */ angle: number; w: number; h: number; bend: number; /** 1 white-hot to 0 cooling: how much of the inner colours shows. */ heat: number };

/** One tongue of flame: a full belly that whips over to a hooked tip. */
function tongue(ctx: Ctx, { x, y, angle, w, h, bend }: Tongue, grow: number): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const W = w * grow;
  const H = h * (0.25 + 0.75 * grow);
  const p = (px: number, py: number): [number, number] => [x + px * cos - py * sin, y + px * sin + py * cos];
  const b = bend * W;
  ctx.moveTo(...p(-W * 0.42, H * 0.1));
  ctx.bezierCurveTo(...p(-W * 0.72, -H * 0.3), ...p(-W * 0.1 - b * 0.35, -H * 0.5), ...p(b, -H));
  ctx.bezierCurveTo(...p(b * 0.55 + W * 0.06, -H * 0.68), ...p(W * 0.74 - b * 0.1, -H * 0.42), ...p(W * 0.42, H * 0.1));
  ctx.quadraticCurveTo(...p(0, H * 0.24), ...p(-W * 0.42, H * 0.1));
}

function tongues({ w, h, unit, fx, fy, t, seed }: Stage): Tongue[] {
  const random = seeded(`fire:${seed}`);
  const list: Tongue[] = [];
  const base = fy + unit * 0.42;

  // The two rivers, each a curve from the frame's edge into the foot of the tower.
  for (const side of [-1, 1]) {
    const from = { x: side < 0 ? -unit * 0.15 : w + unit * 0.15, y: base - unit * 0.5 };
    const bend = { x: fx + (from.x - fx) * 0.45, y: base + unit * 0.34 };
    const arrive = 0.35 + 0.65 * ease(t, 0, 9);
    for (let i = 0; i < 46; i++) {
      const speed = 0.028 + random() * 0.012;
      const s = fraction(random() + t * speed) * arrive;
      const jitter = (random() - 0.5) * unit * 0.13;
      const size = unit * (0.09 + random() * 0.13) * (0.7 + 0.5 * s);
      const x = (1 - s) ** 2 * from.x + 2 * (1 - s) * s * bend.x + s * s * fx;
      const y = (1 - s) ** 2 * from.y + 2 * (1 - s) * s * bend.y + s * s * base;
      const dx = 2 * (1 - s) * (bend.x - from.x) + 2 * s * (fx - bend.x);
      const dy = 2 * (1 - s) * (bend.y - from.y) + 2 * s * (base - bend.y);
      // Flames lick up as they are swept along.
      const heading = Math.atan2(dy, dx) + Math.PI / 2;
      const lick = heading * 0.62 + side * 0.1;
      list.push({ x, y: y + jitter, angle: lick, w: size, h: size * (1.7 + random() * 0.9), bend: 0.5 * Math.sin(t * 0.35 + i * 1.7) * -side + side * 0.35, heat: 0.35 + 0.65 * s });
    }
  }

  // The tower: tongues climb, swell above the foot and tear off near the top.
  const rise = ease(t, 4, 15);
  const tall = base + unit * 0.05;
  for (let i = 0; i < 120; i++) {
    const speed = 0.016 + random() * 0.016;
    const s = fraction(random() + t * speed);
    if (s > rise) {
      random();
      random();
      random();
      continue;
    }
    const lane = random() * 2 - 1;
    const half = unit * (0.07 + 0.36 * Math.sin(Math.min(s * 1.7, 1) * Math.PI * 0.5) * (1 - s * 0.6));
    const size = unit * (0.13 + random() * 0.15) * (1.15 - 0.65 * s) * Math.min(1, s * 9 + 0.25);
    const sway = Math.sin(s * 7 - t * 0.19) * unit * 0.13 * s;
    list.push({
      x: fx + lane * half + sway,
      y: base - s * tall * 1.04,
      angle: lane * 0.32 * (1 - s) + Math.cos(s * 7 - t * 0.19) * -0.42 * s,
      w: size,
      h: size * (1.9 + random() * 1.3),
      bend: 0.75 * Math.sin(t * 0.3 + i * 2.1) + lane * 0.4,
      heat: Math.max(0, 1.15 - s * 1.2) * (1 - 0.5 * Math.abs(lane)),
    });
  }

  // A hedge of fire along the bottom of the frame.
  const hedge = ease(t, 2, 12);
  for (let i = 0; i < 34; i++) {
    const x = ((i + random()) / 34) * w * 1.1 - w * 0.05;
    const size = unit * (0.12 + random() * 0.12) * hedge;
    list.push({ x, y: h + unit * 0.05, angle: (random() - 0.5) * 0.3, w: size, h: size * (1.5 + random() + 0.4 * Math.sin(t * 0.33 + i * 1.3)), bend: 0.6 * Math.sin(t * 0.24 + i * 1.9), heat: 0.6 });
  }
  return list;
}

export const Fire = technique('leaf', (stage) => {
  const { ctx, w, h, unit, fx, t, seed, colors } = stage;
  paintGlowSky(stage, 0.8);
  paintRays(stage, 0.34);

  // Smoke rolls off the top, darker than the sky.
  const random = seeded(`smoke:${seed}`);
  for (let i = 0; i < 46; i++) {
    const s = fraction(random() + t * 0.007);
    const x = fx + (random() - 0.5) * w * 1.3 * (0.4 + s);
    const r = unit * (0.06 + random() * 0.13) * ease(t, 3, 20);
    ctx.fillStyle = tint(mix('#1a0b12', colors.deep, random() * 0.5), 0.75);
    ctx.beginPath();
    ctx.arc(x, h * 0.16 - s * h * 0.12 + (random() - 0.5) * h * 0.14, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Each colour covers every tongue before the next goes on, so the fire keeps one clean outline.
  const flames = tongues(stage);
  for (const [grow, color] of [
    [1.2, colors.deep],
    [1, '#d8330f'],
    [0.8, colors.primary],
    [0.58, '#ffa02e'],
    [0.38, colors.glow],
    [0.2, '#fff3c4'],
  ] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const flame of flames) {
      // Cooler flames lose their pale heart first.
      const inner = grow >= 1 ? grow : grow - (1 - grow) * (1 - flame.heat) * 0.75;
      if (inner > 0.04) tongue(ctx, flame, inner);
    }
    ctx.fill();
  }
  paintShock(stage, stage.fy + unit * 0.42);

  // Sparks: short strokes flung up and out, then drifting.
  const sparks = seeded(`sparks:${seed}`);
  ctx.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const life = 26 + sparks() * 40;
    const s = fraction(sparks() + t / life);
    const lane = sparks() * 2 - 1;
    const y = h * (1.02 - s * (0.8 + sparks() * 0.4));
    const x = fx + lane * w * (0.1 + 0.62 * s) + Math.sin(t * 0.12 + i) * unit * 0.02;
    const size = unit * (0.0016 + sparks() * 0.004) * (1 - s * 0.6);
    ctx.strokeStyle = i % 3 === 0 ? '#fff3c4' : colors.glow;
    ctx.lineWidth = size * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - lane * size * 5, y + size * 9);
    ctx.stroke();
  }
});
