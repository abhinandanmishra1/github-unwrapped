import { useVideoConfig } from 'remotion';
import { seeded } from '../../random';
import { drawGlow, glowSprite, mix, paintLayer, paperGrain, tint, type Ctx } from '../ink';
import { cedar, pagoda, pine } from '../scenery';
import { ink } from '../theme';
import { PaintCanvas } from './PaintCanvas';

const { colors } = ink;

type Layers = { sky: HTMLCanvasElement; glow: HTMLCanvasElement; far: HTMLCanvasElement[]; near: HTMLCanvasElement[] };

/** Buildings and trees in silhouette, painted once and set down again and again as they rush by. */
function sprites(unit: number, color: string, light: string): HTMLCanvasElement[] {
  const random = seeded(`dash:${color}`);
  const size = Math.ceil(unit * 0.5);
  return [0, 1, 2, 3, 4].map((kind) =>
    paintLayer(size, size, (ctx) => {
      const x = size / 2;
      if (kind === 0) pagoda(ctx, x, size, size * 0.86, 4, color, light);
      else if (kind === 1) pagoda(ctx, x, size, size * 0.6, 2, color, light);
      else if (kind === 2) pine(ctx, x, size, size * 0.7, -0.5, color, random);
      else for (let i = 0; i < 6; i++) cedar(ctx, x + (random() - 0.5) * size * 0.7, size, size * (0.3 + random() * 0.45), color);
    }),
  );
}

type DashWorldProps = {
  seed: string;
  /** How far the runner has come, in px. */
  travelled: number;
  /** Speed now, in px a frame. */
  speed: number;
  /** Lanterns along the wall, in px from the start; those passed are lit. */
  posts: number[];
  runnerX: number;
  /** Top of the wall. */
  ground: number;
  accent: { primary: string; glow: string; deep: string };
};

/** The night rushing past a wall-top at a dead run. */
export function DashWorld({ seed, travelled, speed, posts, runnerX, ground, accent }: DashWorldProps) {
  const { width: w, height: h } = useVideoConfig();
  const unit = Math.min(w, h);

  const prepare = (): Layers => ({
    sky: paintLayer(w, h, (ctx) => {
      const random = seeded(`dash-sky:${seed}`);
      const sky = ctx.createLinearGradient(0, 0, 0, ground);
      sky.addColorStop(0, mix(accent.deep, colors.sumi, 0.72));
      sky.addColorStop(0.55, mix(accent.deep, colors.sumi, 0.2));
      sky.addColorStop(1, mix(accent.primary, accent.deep, 0.35));
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      const r = unit * 0.47;
      const mx = runnerX + unit * 0.06;
      const my = ground - unit * 0.46;
      const halo = ctx.createRadialGradient(mx, my, r * 0.8, mx, my, r * 2);
      halo.addColorStop(0, tint(accent.glow, 0.5));
      halo.addColorStop(1, tint(accent.glow, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);
      const face = ctx.createRadialGradient(mx - r * 0.25, my - r * 0.3, 0, mx, my, r);
      face.addColorStop(0, '#fffbe9');
      face.addColorStop(0.6, colors.moon);
      face.addColorStop(1, mix('#f1d79f', accent.glow, 0.45));
      ctx.fillStyle = face;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
      paperGrain(ctx, w, h, random, 0.1);
    }),
    glow: glowSprite('#ff7a24', '#ffc873'),
    far: sprites(unit, mix(colors.sumi, accent.deep, 0.75), accent.glow),
    near: sprites(unit, mix(colors.sumi, accent.deep, 0.25), colors.lantern),
  });

  /** A row of silhouettes that never ends: each slot picks its own from its number. */
  const row = (ctx: Ctx, images: HTMLCanvasElement[], name: string, pace: number, gap: number, size: number, base: number) => {
    const offset = travelled * pace;
    for (let i = Math.floor((offset - size) / gap); i * gap - offset < w + size; i++) {
      const random = seeded(`${name}:${i}`);
      const image = images[Math.floor(random() * images.length)];
      const scale = size * (0.75 + random() * 0.6);
      ctx.drawImage(image, i * gap + random() * gap * 0.5 - offset - scale / 2, base - scale, scale, scale);
    }
  };

  const draw = (ctx: Ctx, layers: Layers) => {
    ctx.drawImage(layers.sky, 0, 0);
    ctx.lineCap = 'round';
    const rush = Math.min(speed / (unit * 0.09), 1);
    // Streaks of wind, longer the faster it goes.
    const streaks = seeded(`streaks:${seed}`);
    for (let i = 0; i < 46; i++) {
      const pace = 1.1 + streaks() * 1.6;
      const span = w * 1.6;
      const x = span - ((streaks() * span + travelled * pace) % span) - w * 0.3;
      const y = streaks() * ground;
      const length = unit * (0.08 + streaks() * 0.5) * rush;
      ctx.strokeStyle = tint(i % 3 === 0 ? '#ffffff' : accent.glow, (0.16 + streaks() * 0.4) * rush);
      ctx.lineWidth = unit * (0.0015 + streaks() * 0.005);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + length, y);
      ctx.stroke();
    }
    row(ctx, layers.far, 'far', 0.16, unit * 0.24, unit * 0.36, ground + unit * 0.02);
    row(ctx, layers.near, 'near', 0.42, unit * 0.42, unit * 0.44, ground + unit * 0.05);

    // The wall: tiled cap, then plaster falling away into the dark.
    const cap = unit * 0.05;
    ctx.fillStyle = colors.sumi;
    ctx.fillRect(0, ground, w, h - ground);
    const lit = ctx.createLinearGradient(0, ground + cap, 0, ground + unit * 0.42);
    lit.addColorStop(0, tint(accent.primary, 0.34));
    lit.addColorStop(1, tint(accent.primary, 0));
    ctx.fillStyle = lit;
    ctx.fillRect(0, ground + cap, w, unit * 0.42);
    const tile = unit * 0.05;
    for (let x = -(travelled % tile); x < w + tile; x += tile) {
      ctx.fillStyle = mix(colors.sumi, accent.deep, 0.55);
      ctx.beginPath();
      ctx.arc(x, ground + cap * 0.95, tile * 0.42, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = tint(accent.glow, 0.4 * (1 - rush * 0.6));
      ctx.lineWidth = unit * 0.002;
      ctx.beginPath();
      ctx.moveTo(x, ground);
      ctx.lineTo(x, ground + cap);
      ctx.stroke();
    }
    ctx.fillStyle = tint(accent.glow, 0.9);
    ctx.fillRect(0, ground - unit * 0.002, w, unit * 0.005);

    // One lantern for each day of the streak, lit as it is passed.
    for (const post of posts) {
      const x = runnerX + post - travelled;
      if (x < -unit * 0.4 || x > w + unit * 0.2) continue;
      const passed = post <= travelled;
      const y = ground - unit * 0.13;
      const size = unit * 0.027;
      ctx.strokeStyle = colors.sumi;
      ctx.lineWidth = unit * 0.008;
      ctx.beginPath();
      ctx.moveTo(x, ground);
      ctx.lineTo(x, y - size);
      ctx.stroke();
      if (passed) {
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, layers.glow, x, y, unit * 0.13, 0.85);
        ctx.globalCompositeOperation = 'source-over';
        // Its light smears behind the runner.
        ctx.strokeStyle = tint(colors.lantern, 0.5 * rush);
        ctx.lineWidth = size * 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + speed * 0.8, y);
        ctx.stroke();
      }
      ctx.fillStyle = passed ? '#ffd88a' : '#3c4a60';
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.8, size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = colors.sumi;
      ctx.fillRect(x - size * 0.4, y - size * 1.12, size * 0.8, size * 0.22);
      ctx.fillRect(x - size * 0.4, y + size * 0.9, size * 0.8, size * 0.22);
    }
  };

  return <PaintCanvas<Layers> width={w} height={h} paintKey={`dash:${seed}:${accent.primary}`} prepare={prepare} draw={draw} />;
}
