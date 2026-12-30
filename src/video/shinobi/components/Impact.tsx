import { useMemo } from 'react';
import { AbsoluteFill, interpolate, useVideoConfig } from 'remotion';
import { seeded } from '../../random';
import { brushStroke, type Ctx } from '../ink';
import { ink } from '../theme';
import { PaintCanvas } from './PaintCanvas';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/**
 * CSS transform for a camera shake that starts `strength` px hard on a hit and dies away over
 * `length` frames. It pushes in as it shakes, so the moving picture never uncovers an edge.
 */
export function shake(hits: { age: number; strength: number; length: number }[], damping = 1): string {
  let x = 0;
  let y = 0;
  let zoom = 1;
  for (const { age, strength, length } of hits) {
    if (age < 0 || age >= length) continue;
    const force = strength * damping * (1 - age / length) ** 2;
    x += Math.sin(age * 2.6 + 1) * force;
    y += Math.cos(age * 3.4) * force;
    zoom += force / 480;
  }
  return `translate(${x}px, ${y}px) scale(${zoom})`;
}

type FocusLinesProps = {
  /** Frames since the hit; negative builds up to it. */
  age: number;
  /** Centre as fractions of the frame, and the clear radius around it in px. */
  x: number;
  y: number;
  clear: number;
  seed: string;
  color?: string;
  length?: number;
};

/** Manga focus lines: wedges of ink racing in from the frame's edge, redrawn every other frame. */
export function FocusLines({ age, x, y, clear, seed, color = ink.colors.sumi, length = 16 }: FocusLinesProps) {
  const { width, height } = useVideoConfig();
  const strength = interpolate(age, [-6, 0, length], [0, 1, 0], clamp);
  const paths = useMemo(
    () =>
      [0, 1, 2].map((variant) => {
        const random = seeded(`focus:${seed}:${variant}`);
        const far = Math.hypot(width, height);
        let d = '';
        for (let i = 0; i < 110; i++) {
          const a = random() * Math.PI * 2;
          const half = (0.002 + random() ** 2 * 0.016) * Math.PI;
          const near = clear * (1 + random() * 0.9);
          d += `M${(Math.cos(a) * near).toFixed(0)} ${(Math.sin(a) * near).toFixed(0)}`;
          d += `L${(Math.cos(a - half) * far).toFixed(0)} ${(Math.sin(a - half) * far).toFixed(0)}`;
          d += `L${(Math.cos(a + half) * far).toFixed(0)} ${(Math.sin(a + half) * far).toFixed(0)}Z`;
        }
        return d;
      }),
    [seed, clear, width, height],
  );
  if (strength <= 0) return null;
  return (
    <svg width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: strength * 0.85 }}>
      <path
        d={paths[Math.abs(Math.floor(age / 2)) % paths.length]}
        fill={color}
        transform={`translate(${x * width} ${y * height}) scale(${1 + (1 - strength) * 0.7})`}
      />
    </svg>
  );
}

/** One or two frames of light on a hit. */
export function Flash({ age, color = '#fff8e2' }: { age: number; color?: string }) {
  const opacity = interpolate(age, [-1, 0, 2, 6], [0, 0.92, 0.4, 0], clamp);
  return opacity > 0 ? <AbsoluteFill style={{ backgroundColor: color, opacity }} /> : null;
}

type SplashProps = { age: number; x: number; y: number; size: number; color: string; seed: string };

/** Ink thrown outward by a hit: long streaks that break into drops and fall. */
export function InkSplash({ age, x, y, size, color, seed }: SplashProps) {
  const { width, height } = useVideoConfig();
  const drops = useMemo(() => {
    const random = seeded(`splash:${seed}`);
    return Array.from({ length: 90 }, () => ({ angle: random() * Math.PI * 2, reach: 0.4 + random() ** 1.5 * 0.9, r: 0.003 + random() ** 4 * 0.02, late: random() * 2 }));
  }, [seed]);
  if (age < 0 || age > 22) return null;
  const draw = (ctx: Ctx) => {
    ctx.fillStyle = color;
    // Drops dry up rather than fade: ink is never see-through.
    const left = interpolate(age, [8, 22], [1, 0], clamp);
    for (const { angle, reach, r, late } of drops) {
      const t = Math.max(0, age - late) / 26;
      const out = (1 - (1 - t) ** 4) * reach * size;
      const speed = (1 - t) ** 3;
      ctx.save();
      ctx.translate(x + Math.cos(angle) * out, y + Math.sin(angle) * out + t * t * size * 0.35);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * size * left * (1 + speed * 8), r * size * left, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };
  return <PaintCanvas width={width} height={height} paintKey="splash" prepare={() => null} draw={draw} />;
}

type EnsoProps = { size: number; progress: number; color: string; seed: string };

/** An open circle painted in one breath, revealed as a sweep from its start. */
export function Enso({ size, progress, color, seed }: EnsoProps) {
  const pad = size * 1.3;
  const paint = (ctx: Ctx) => {
    const random = seeded(`enso:${seed}`);
    const path = Array.from({ length: 160 }, (_, i) => {
      const a = -2.2 + (i / 159) * Math.PI * 1.93;
      const r = size * (0.5 + 0.012 * Math.sin(a * 2));
      return { x: pad / 2 + Math.cos(a) * r, y: pad / 2 + Math.sin(a) * r };
    });
    brushStroke(ctx, path, { width: (t) => size * (0.1 - 0.05 * t), color, bristles: 22, dryness: 0.5, random });
  };
  const sweep = Math.min(Math.max(progress, 0), 1) * 360;
  return (
    <PaintCanvas
      width={Math.round(pad)}
      height={Math.round(pad)}
      paintKey={`enso:${seed}:${color}`}
      prepare={() => null}
      draw={paint}
      style={{ maskImage: `conic-gradient(from -40deg, #000 ${sweep}deg, transparent ${Math.min(sweep + 12, 361)}deg)` }}
    />
  );
}
