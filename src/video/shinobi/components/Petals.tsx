import { useMemo } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { seeded } from '../../random';
import { drawGlow, glowSprite, tint, type Ctx } from '../ink';
import { ink } from '../theme';
import { PaintCanvas } from './PaintCanvas';

type Petal = {
  /** 0..1 of the frame */
  x: number;
  y: number;
  /** 0 far to 1 beside the camera */
  near: number;
  size: number;
  spin: number;
  phase: number;
  shade: string;
};

const SHADES = ['#f6d3cd', '#f0b3ae', '#fbe6dc', '#e58f8c'];

function drawPetal(ctx: Ctx, petal: Petal, x: number, y: number, frame: number, unit: number) {
  const size = petal.size * unit;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(petal.phase + frame * petal.spin);
  // Turning in the air: the petal narrows to an edge and widens again.
  ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(petal.phase * 3 + frame * petal.spin * 1.7)));
  ctx.fillStyle = tint(petal.shade, 0.6 + 0.4 * (1 - petal.near));
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.bezierCurveTo(-size * 0.5, -size * 0.85, size * 0.7, -size * 0.7, size, -size * 0.16);
  ctx.lineTo(size * 0.76, 0);
  ctx.lineTo(size, size * 0.16);
  ctx.bezierCurveTo(size * 0.7, size * 0.7, -size * 0.5, size * 0.85, -size, 0);
  ctx.fill();
  ctx.restore();
}

type PetalsProps = {
  seed: string;
  count: number;
  /** Rising sparks among the petals. */
  embers?: number;
  /** Extra sideways travel in px, for a gust. */
  gust?: number;
};

/** Blossom on the wind, larger and faster near the camera, with optional embers rising. */
export function Petals({ seed, count, embers = 0, gust = 0 }: PetalsProps) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const unit = Math.min(width, height);
  const { petals, sparks } = useMemo(() => {
    const random = seeded(`petals:${seed}`);
    const petals = Array.from({ length: count }, (): Petal => {
      const near = random() ** 2.4;
      return {
        x: random(),
        y: random(),
        near,
        size: 0.004 + near * 0.017 + random() * 0.002,
        spin: (random() - 0.5) * 0.12,
        phase: random() * Math.PI * 2,
        shade: SHADES[Math.floor(random() * SHADES.length)],
      };
    }).sort((a, b) => a.near - b.near);
    const sparks = Array.from({ length: embers }, () => ({ x: random(), y: random(), speed: 1 + random() * 2.4, phase: random() * 6.3, size: 0.004 + random() * 0.007 }));
    return { petals, sparks };
  }, [seed, count, embers]);

  const draw = (ctx: Ctx, spark: HTMLCanvasElement) => {
    const margin = unit * 0.06;
    const wrap = (value: number, size: number) => (((value + margin) % (size + margin * 2)) + size + margin * 2) % (size + margin * 2) - margin;
    ctx.globalCompositeOperation = 'lighter';
    for (const { x, y, speed, phase, size } of sparks) {
      const sway = Math.sin(frame * 0.05 + phase) * unit * 0.012;
      drawGlow(ctx, spark, wrap(x * width + sway + frame * 0.5, width), wrap(y * height - frame * speed, height), size * unit, 0.45 + 0.4 * Math.sin(frame * 0.21 + phase * 5));
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const petal of petals) {
      const pace = 0.5 + petal.near * 3.2;
      const sway = Math.sin(frame * 0.045 + petal.phase) * unit * 0.02;
      const x = wrap(petal.x * width - (frame * 1.5 + gust) * pace + sway, width);
      const y = wrap(petal.y * height + frame * 1.15 * pace, height);
      drawPetal(ctx, petal, x, y, frame, unit);
    }
  };

  return <PaintCanvas width={width} height={height} paintKey="spark" prepare={() => glowSprite(ink.colors.lantern, '#fff2c8')} draw={draw} />;
}
