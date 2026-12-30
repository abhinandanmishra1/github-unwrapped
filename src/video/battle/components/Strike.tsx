import { interpolate, useVideoConfig } from 'remotion';
import { seeded } from '../../random';
import { PaintCanvas } from '../../shinobi/components/PaintCanvas';
import { tint, type Ctx } from '../../shinobi/ink';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

type StrikeProps = {
  age: number;
  x: number;
  y: number;
  size: number;
  /** 1 strikes to the right, -1 to the left. */
  facing: 1 | -1;
  color: string;
  kind: 'clash' | 'hit' | 'ultimate';
  seed: string;
};

/** The mark a blow leaves in the air: sparks where blades meet, a crescent where one cuts through. */
export function Strike({ age, x, y, size, facing, color, kind, seed }: StrikeProps) {
  const { width, height } = useVideoConfig();
  if (age < 0 || age > 12) return null;
  const draw = (ctx: Ctx) => {
    const random = seeded(`strike:${seed}`);
    const left = interpolate(age, [0, 2, 12], [0.6, 1, 0], clamp);
    ctx.translate(x, y);
    if (kind !== 'clash') {
      const big = kind === 'ultimate';
      const reach = size * (big ? 1.25 : 0.62) * interpolate(age, [0, 4], [0.8, 1.05], clamp);
      ctx.save();
      ctx.scale(facing, 1);
      ctx.rotate(big ? -0.3 : -0.15);
      for (const [grow, fill] of [[1, tint(color, 0.95)], [0.94, '#ffffff']] as const) {
        const thick = reach * (big ? 0.34 : 0.24) * left * (grow === 1 ? 1 : 0.55);
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.ellipse(-reach * 0.35, 0, reach * grow, reach * 1.05 * grow, 0, -1.35, 1.2);
        ctx.ellipse(-reach * 0.35 - thick * 0.4, 0, Math.max(reach * grow - thick, 1), reach * 1.05 * grow, 0, 1.2, -1.35, true);
        ctx.fill();
      }
      ctx.restore();
    }
    // A star of light and flying sparks at the point of contact.
    const star = size * (kind === 'clash' ? 0.34 : 0.26) * left;
    ctx.fillStyle = '#fffbe6';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const r = i % 2 === 0 ? star * (i % 4 === 0 ? 1.5 : 0.85) : star * 0.2;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.fill();
    ctx.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const a = random() * Math.PI * 2;
      const far = size * (0.25 + random() * 0.75) * (1 - (1 - age / 12) ** 3);
      const length = size * 0.08 * (1 - age / 12);
      ctx.strokeStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffd76a' : color;
      ctx.lineWidth = size * (0.006 + random() * 0.008) * left;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * far, Math.sin(a) * far + age * age * size * 0.0016);
      ctx.lineTo(Math.cos(a) * (far + length), Math.sin(a) * (far + length) + age * age * size * 0.0016);
      ctx.stroke();
    }
  };
  return <PaintCanvas width={width} height={height} paintKey="strike" prepare={() => null} draw={draw} />;
}
