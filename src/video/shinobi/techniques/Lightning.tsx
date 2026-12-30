// Thousand Pushes: one great bolt splits the sky, then spears of lightning rain down around it.
import { seeded } from '../../random';
import { mix, tint, type Ctx, type Point } from '../ink';
import { ink } from '../theme';
import { ease, paintGlowSky, paintRays, paintShock, puff, technique, type Stage } from './shared';

const { sumi } = ink.colors;

/** A jagged line between two points, broken at uneven steps. */
function jag(from: Point, to: Point, steps: number, rough: number, random: () => number): Point[] {
  const nx = -(to.y - from.y);
  const ny = to.x - from.x;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const s = i / steps;
    const off = i === 0 || i === steps ? 0 : (random() - 0.5) * rough * (i % 2 === 0 ? 1 : 1.5);
    const along = i === 0 || i === steps ? s : s + (random() - 0.5) * (0.6 / steps);
    return { x: from.x + (to.x - from.x) * along + nx * off, y: from.y + (to.y - from.y) * along + ny * off };
  });
}

/** Fills a jagged line as a blade: `width` at its root, a point at its tip. */
function blade(ctx: Ctx, points: Point[], width: number, tip = 0) {
  const side = (sign: number) =>
    points.map((point, i) => {
      const before = points[Math.max(i - 1, 0)];
      const after = points[Math.min(i + 1, points.length - 1)];
      const angle = Math.atan2(after.y - before.y, after.x - before.x) + Math.PI / 2;
      const s = i / (points.length - 1);
      const half = (width * (1 - s) + tip * s) / 2;
      return [point.x + Math.cos(angle) * half * sign, point.y + Math.sin(angle) * half * sign] as const;
    });
  ctx.beginPath();
  side(1).forEach((point) => ctx.lineTo(...point));
  side(-1).reverse().forEach((point) => ctx.lineTo(...point));
  ctx.closePath();
  ctx.fill();
}

/** Forks included, laid down colour by colour so the whole bolt has one outline. */
function bolt(ctx: Ctx, trunk: Point[], width: number, forks: number, colors: Stage['colors'], random: () => number, alpha = 1) {
  const limbs: { points: Point[]; width: number; tip: number }[] = [{ points: trunk, width, tip: width * 0.35 }];
  const length = Math.hypot(trunk[trunk.length - 1].x - trunk[0].x, trunk[trunk.length - 1].y - trunk[0].y);
  const heading = Math.atan2(trunk[trunk.length - 1].y - trunk[0].y, trunk[trunk.length - 1].x - trunk[0].x);
  for (let i = 0; i < forks; i++) {
    const start = trunk[1 + Math.floor(random() * (trunk.length - 2))];
    const a = heading + (random() < 0.5 ? -1 : 1) * (0.4 + random() * 0.6);
    const reach = length * (0.14 + random() * 0.26);
    const end = { x: start.x + Math.cos(a) * reach, y: start.y + Math.sin(a) * reach };
    const points = jag(start, end, 6, 0.22, random);
    limbs.push({ points, width: width * 0.5, tip: 0 });
    if (random() < 0.6) {
      const twig = points[3];
      const b = a + (random() - 0.5) * 1.6;
      limbs.push({ points: jag(twig, { x: twig.x + Math.cos(b) * reach * 0.5, y: twig.y + Math.sin(b) * reach * 0.5 }, 4, 0.25, random), width: width * 0.28, tip: 0 });
    }
  }
  for (const [grow, color] of [[3.4, tint(colors.primary, 0.28 * alpha)], [2, tint(colors.primary, 0.85 * alpha)], [1.35, tint(colors.glow, alpha)], [0.72, tint('#ffffff', alpha)]] as const) {
    ctx.fillStyle = color;
    for (const limb of limbs) blade(ctx, limb.points, limb.width * grow, limb.tip * grow);
  }
}

/** Pillars of stone above the clouds, the lands of the Hidden Cloud. */
function pillars({ ctx, w, h, unit, fx, seed, colors }: Stage, ground: number): Point[] {
  const random = seeded(`pillars:${seed}`);
  const tops: Point[] = [];
  const count = Math.ceil(w / (unit * 0.2)) + 1;
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.2 + random() * 0.6) / count) * w;
      const near = Math.abs(x - fx) < unit * 0.24;
      const top = ground - unit * (layer === 0 ? 0.26 + random() * 0.24 : 0.02 + random() * 0.16) + (near ? unit * 0.22 : 0);
      const half = unit * (0.045 + random() * 0.05) * (1 + layer * 0.5);
      ctx.fillStyle = layer === 0 ? mix(colors.deep, colors.primary, 0.12) : mix(colors.deep, sumi, 0.72);
      ctx.beginPath();
      ctx.moveTo(x - half, top + half * 0.2);
      ctx.lineTo(x - half * 0.4, top);
      ctx.lineTo(x + half * 0.7, top + half * 0.1);
      ctx.lineTo(x + half, top + half * 0.5);
      for (let k = 1; k <= 5; k++) ctx.lineTo(x + half * (1 + k * 0.07 + random() * 0.14), top + ((h - top) * k) / 5);
      for (let k = 5; k >= 1; k--) ctx.lineTo(x - half * (1 + k * 0.07 + random() * 0.14), top + ((h - top) * k) / 5);
      ctx.fill();
      ctx.strokeStyle = tint(colors.glow, layer === 0 ? 0.35 : 0.6);
      ctx.lineWidth = unit * 0.004;
      ctx.beginPath();
      ctx.moveTo(x - half, top + half * 0.2);
      ctx.lineTo(x - half * 0.4, top);
      ctx.lineTo(x + half * 0.7, top + half * 0.1);
      ctx.stroke();
      if (!near) tops.push({ x, y: top });
    }
  }
  return tops;
}

export const Lightning = technique('cloud', (stage) => {
  const { ctx, w, h, unit, fx, fy, t, seed, colors } = stage;
  paintGlowSky(stage, 0.78);
  paintRays(stage, 0.26, 20);
  const ground = fy + unit * 0.46;
  const tops = pillars(stage, ground + unit * 0.12);

  // A thousand spears: each falls, holds for a few frames and is gone; more and more of them.
  const spears = 34;
  for (let i = 0; i < spears; i++) {
    const own = seeded(`spear:${seed}:${i}`);
    const first = 3 + (i / spears) * 38;
    const cycle = 17 + own() * 12;
    const turn = Math.floor((t - first) / cycle);
    if (turn < 0) continue;
    const age = t - first - turn * cycle;
    if (age > 9) continue;
    const random = seeded(`spear:${seed}:${i}:${turn}`);
    const target = tops[Math.floor(random() * tops.length)];
    const hit = random() < 0.5 && target ? target : { x: random() * w, y: ground + unit * (0.05 + random() * 0.4) };
    const from = { x: hit.x + (random() - 0.5) * unit * 0.34, y: -unit * 0.05 };
    const fallen = Math.min(1, (age + 1) / 2);
    const to = { x: from.x + (hit.x - from.x) * fallen, y: from.y + (hit.y - from.y) * fallen };
    const fade = age < 4 ? 1 : 1 - (age - 4) / 5;
    bolt(ctx, jag(from, to, 9, 0.08, random), unit * (0.01 + random() * 0.014) * (0.5 + 0.5 * fade), 1, colors, random, fade);
    if (age >= 1) {
      ctx.fillStyle = tint(colors.glow, fade * 0.8);
      ctx.beginPath();
      ctx.ellipse(hit.x, hit.y, unit * 0.06 * fade, unit * 0.022 * fade, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The great bolt holds a shape for a few frames at a time, then leaps to the next.
  const shape = Math.floor(t / 4) % 5;
  const main = seeded(`main:${seed}:${shape}`);
  const width = unit * (0.06 + 0.055 * (1 - ease(t, 0, 20)) + 0.006 * Math.sin(t * 1.3));
  const crown = -unit * 0.1;
  bolt(ctx, jag({ x: fx + unit * 0.14, y: crown }, { x: fx, y: ground }, 12, 0.14, main), width, 9, colors, main);

  // Arcs leap from the caster in every direction.
  for (let i = 0; i < 15; i++) {
    const own = seeded(`arc:${seed}:${i}:${Math.floor((t + i * 1.7) / 3)}`);
    const a = (i / 15) * Math.PI * 2 + own() * 0.3;
    const reach = unit * (0.16 + own() * 0.32) * ease(t, 0, 8);
    const from = { x: fx, y: ground - unit * 0.12 };
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : colors.glow;
    blade(ctx, jag(from, { x: from.x + Math.cos(a) * reach, y: from.y + Math.sin(a) * reach * 0.8 }, 6, 0.3, own), unit * 0.011);
  }
  paintShock(stage, ground);

  // Storm clouds boil along the top and close in on the bolt.
  const clouds = seeded(`clouds:${seed}`);
  const bank = Math.max(h * 0.2, unit * 0.24);
  for (let row = 3; row >= 0; row--) {
    const count = Math.ceil((w / unit) * 8);
    for (let i = 0; i < count; i++) {
      const drift = Math.sin(t * 0.04 + clouds() * 6) * unit * 0.025;
      const x = ((i + clouds()) / count) * w * 1.1 - w * 0.05 + drift;
      const r = unit * (0.075 + clouds() * 0.075);
      const open = Math.exp(-(((x - fx) / (unit * 0.32)) ** 2)) * bank * 0.45;
      const y = bank * (0.86 - row * 0.27) - open + clouds() * unit * 0.04;
      const lit = Math.exp(-(((x - fx) / (unit * 0.5)) ** 2));
      puff(ctx, x, y, r, mix(mix(colors.deep, sumi, 0.25 + row * 0.14), colors.primary, lit * 0.42), tint(colors.glow, 0.3 + lit * 0.5));
    }
  }
  // And a sea of cloud below, between the pillars.
  for (let row = 0; row < 3; row++) {
    const count = Math.ceil((w / unit) * 9);
    for (let i = 0; i < count; i++) {
      const x = ((i + clouds()) / count) * w * 1.1 - w * 0.05 + Math.sin(t * 0.05 + i) * unit * 0.015;
      const y = Math.max(ground + unit * 0.32, h - unit * 0.24) + row * unit * 0.08 + clouds() * unit * 0.03;
      puff(ctx, x, y, unit * (0.08 + clouds() * 0.07), mix(mix(colors.primary, colors.deep, 0.5 + row * 0.2), sumi, row * 0.18), tint(colors.glow, 0.45));
    }
  }
});
