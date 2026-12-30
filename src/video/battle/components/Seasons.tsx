import { useMemo } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { seeded } from '../../random';
import { PaintCanvas } from '../../shinobi/components/PaintCanvas';
import { drawGlow, glowSprite, tint, type Ctx } from '../../shinobi/ink';

type Season = 'snow' | 'petals' | 'fireflies' | 'leaves';
const SEASON_OF: readonly Season[] = ['snow', 'snow', 'petals', 'petals', 'petals', 'fireflies', 'fireflies', 'fireflies', 'leaves', 'leaves', 'leaves', 'snow'];
const TINTS: Record<Season, readonly string[]> = {
  snow: ['#ffffff', '#e4eef8', '#cfe0f0'],
  petals: ['#f6d3cd', '#f0b3ae', '#fbe6dc'],
  fireflies: ['#d8ff8a', '#ffe68a', '#b8ffb0'],
  leaves: ['#d9481f', '#ec8a24', '#b32a1c'],
};
const COUNT = 70;

function shape(ctx: Ctx, season: Season, size: number) {
  ctx.beginPath();
  if (season === 'snow') ctx.arc(0, 0, size * 0.55, 0, Math.PI * 2);
  else if (season === 'petals') {
    ctx.moveTo(-size, 0);
    ctx.bezierCurveTo(-size * 0.5, -size * 0.85, size * 0.7, -size * 0.7, size, -size * 0.16);
    ctx.lineTo(size * 0.76, 0);
    ctx.lineTo(size, size * 0.16);
    ctx.bezierCurveTo(size * 0.7, size * 0.7, -size * 0.5, size * 0.85, -size, 0);
  } else {
    // A maple leaf: five points round a short stalk.
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 + ((i - 5) / 5) * 2.3;
      const r = size * (i % 2 === 0 ? 0.55 : 1.35 - Math.abs(i - 5) * 0.09);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.lineTo(0, size * 0.9);
  }
  ctx.fill();
}

/** What falls through the fight in each month: snow, blossom, fireflies, then maple leaves. */
export function Seasons({ month, seed, gust = 0 }: { month: number; seed: string; /** Sideways push in px. */ gust?: number }) {
  const frame = useCurrentFrame();
  const { width: w, height: h } = useVideoConfig();
  const unit = Math.min(w, h);
  const season = SEASON_OF[month];
  const motes = useMemo(() => {
    const random = seeded(`seasons:${seed}`);
    return Array.from({ length: COUNT }, () => ({ x: random(), y: random(), near: random() ** 2, phase: random() * 6.3, tint: random() }));
  }, [seed]);

  const draw = (ctx: Ctx, glow: HTMLCanvasElement) => {
    const margin = unit * 0.05;
    const wrap = (value: number, size: number) => ((((value + margin) % (size + margin * 2)) + size + margin * 2) % (size + margin * 2)) - margin;
    for (const { x, y, near, phase, tint: pick } of motes) {
      const color = TINTS[season][Math.floor(pick * TINTS[season].length)];
      if (season === 'fireflies') {
        const px = x * w + Math.sin(frame * 0.03 + phase) * unit * 0.06;
        const py = y * h * 0.9 + Math.cos(frame * 0.041 + phase * 2) * unit * 0.04;
        ctx.globalCompositeOperation = 'lighter';
        drawGlow(ctx, glow, px, py, unit * (0.014 + near * 0.026), 0.35 + 0.6 * Math.max(0, Math.sin(frame * 0.09 + phase * 3)));
        ctx.globalCompositeOperation = 'source-over';
        continue;
      }
      const pace = (season === 'snow' ? 0.6 : 1) * (0.7 + near * 3);
      const size = unit * ((season === 'snow' ? 0.004 : 0.007) + near * 0.013);
      ctx.save();
      ctx.translate(wrap(x * w - (frame * 1.6 + gust) * pace + Math.sin(frame * 0.05 + phase) * unit * 0.015, w), wrap(y * h + frame * 1.5 * pace, h));
      ctx.rotate(phase + frame * 0.05 * (pick - 0.5) * 2);
      if (season !== 'snow') ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(phase + frame * 0.07)));
      ctx.fillStyle = tint(color, 0.92 - near * 0.25);
      shape(ctx, season, size);
      ctx.restore();
    }
  };
  return <PaintCanvas width={w} height={h} paintKey="firefly" prepare={() => glowSprite('#c8f06a', '#fbffd8')} draw={draw} />;
}
