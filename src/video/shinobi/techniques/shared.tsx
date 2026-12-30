// What the five techniques have in common: a full-screen canvas in the flat colours of a print.
import type { ReactElement } from 'react';
import { interpolate } from 'remotion';
import { VILLAGES, type VillageId } from '../../../lib/shinobi/villages';
import { PaintCanvas } from '../components/PaintCanvas';
import { mix, tint, type Ctx } from '../ink';
import { ink } from '../theme';

const { sumi } = ink.colors;

export type TechniqueProps = {
  /** 0 at the release to 1 when the scene has gone; TECHNIQUE_FRAMES long. */
  progress: number;
  width: number;
  height: number;
  seed: string;
  /** Where the power rises, as fractions of the frame. */
  focus?: { x: number; y: number };
};

/** Frames from the release to the end of the cross-fade. */
export const TECHNIQUE_FRAMES = 85;

export type Stage = {
  ctx: Ctx;
  w: number;
  h: number;
  /** min(w, h): sizes scale with it. */
  unit: number;
  /** The caster's place, in px. */
  fx: number;
  fy: number;
  /** Frames since the release, with fractions. */
  t: number;
  seed: string;
  colors: { primary: string; glow: string; deep: string };
};

/** Eased 0..1 between two frames, overshooting slightly: things that burst out. */
export function burst(t: number, from: number, length: number): number {
  const p = Math.min(Math.max((t - from) / length, 0), 1);
  const c = 1.4;
  return p <= 0 ? 0 : 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2;
}

export function ease(t: number, from: number, length: number): number {
  const p = Math.min(Math.max((t - from) / length, 0), 1);
  return 1 - (1 - p) ** 3;
}

export const fraction = (value: number): number => value - Math.floor(value);

/** The element's own sky: night above, colour at the horizon, light behind the caster. */
export function paintGlowSky({ ctx, w, h, fx, fy, unit, colors, t }: Stage, horizon = 0.7): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, mix(colors.deep, sumi, 0.8));
  sky.addColorStop(horizon * 0.55, mix(colors.deep, sumi, 0.35));
  sky.addColorStop(horizon, mix(colors.deep, colors.primary, 0.45));
  sky.addColorStop(1, mix(colors.deep, sumi, 0.55));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const reach = unit * (1 + 0.04 * Math.sin(t * 0.4)) * (0.7 + 0.5 * ease(t, 0, 16));
  const light = ctx.createRadialGradient(fx, fy, 0, fx, fy, reach);
  light.addColorStop(0, tint(colors.glow, 0.95));
  light.addColorStop(0.3, tint(colors.primary, 0.6));
  light.addColorStop(1, tint(colors.primary, 0));
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
}

/** Slowly turning wedges of light from the caster, as behind home on the village map. */
export function paintRays({ ctx, w, h, fx, fy, t, colors }: Stage, alpha: number, count = 18): void {
  const far = Math.hypot(w, h);
  const wash = ctx.createRadialGradient(fx, fy, 0, fx, fy, far * 0.8);
  wash.addColorStop(0, tint(colors.glow, alpha));
  wash.addColorStop(1, tint(colors.primary, 0));
  ctx.fillStyle = wash;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + t * 0.006;
    const half = 0.05 + 0.04 * Math.sin(i * 2.3 + 1);
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.cos(a - half) * far, fy + Math.sin(a - half) * far);
    ctx.lineTo(fx + Math.cos(a + half) * far, fy + Math.sin(a + half) * far);
    ctx.fill();
  }
}

/** Flat rings of shock racing out along the ground from the release. */
export function paintShock({ ctx, w, h, fx, t, unit, colors }: Stage, ground: number): void {
  for (let i = 0; i < 3; i++) {
    const p = ease(t, i * 4, 22);
    if (p <= 0 || p >= 1) continue;
    ctx.strokeStyle = tint(i % 2 === 0 ? colors.glow : '#ffffff', 1 - p);
    ctx.lineWidth = unit * 0.03 * (1 - p) + 1;
    ctx.beginPath();
    ctx.ellipse(fx, ground, Math.hypot(w, h) * 0.8 * p, Math.hypot(w, h) * 0.8 * p * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** A billowing bank of cloud: flat discs with a brush-line on the lit side. */
export function puff(ctx: Ctx, x: number, y: number, r: number, fill: string, line: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1, r * 0.055);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.95, Math.PI * 1.02, Math.PI * 1.85);
  ctx.stroke();
}

/** Turns a drawing into a technique for one village. */
export function technique(village: VillageId, draw: (stage: Stage) => void): (props: TechniqueProps) => ReactElement {
  const { colors } = VILLAGES[village];
  return function Technique({ progress, width, height, seed, focus = { x: 0.5, y: 0.5 } }: TechniqueProps) {
    const t = interpolate(progress, [0, 1], [0, TECHNIQUE_FRAMES], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <PaintCanvas
        width={width}
        height={height}
        paintKey="technique"
        prepare={() => null}
        draw={(ctx) => draw({ ctx, w: width, h: height, unit: Math.min(width, height), fx: focus.x * width, fy: focus.y * height, t, seed, colors })}
      />
    );
  };
}
