import type { ReactNode } from 'react';
import { AbsoluteFill } from 'remotion';
import { seeded } from '../../random';
import { ridgeLine } from '../geometry';
import { hazeBand, inkRidge, mix, paintLayer, paperGrain, tint, type Ctx } from '../ink';
import { pine } from '../scenery';
import { ink } from '../theme';
import { PaintCanvas } from './PaintCanvas';

const { colors } = ink;

/** Width of the woven border around the paper, before scaling. */
const BORDER = 26;
const ROD = 46;

function paintPaper(ctx: Ctx, w: number, h: number, seed: string, scale: number) {
  const random = seeded(`paper:${seed}`);
  const border = BORDER * scale;
  // Woven silk mount with a small repeating diamond.
  ctx.fillStyle = '#5a1f1c';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = tint('#e0a765', 0.4);
  ctx.lineWidth = 1.2 * scale;
  const cell = 13 * scale;
  ctx.beginPath();
  for (let d = -h; d < w + h; d += cell) {
    ctx.moveTo(d, 0);
    ctx.lineTo(d + h, h);
    ctx.moveTo(d + h, 0);
    ctx.lineTo(d, h);
  }
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(border, border, w - border * 2, h - border * 2);
  ctx.clip();
  const paper = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h / 2, Math.hypot(w, h) * 0.56);
  paper.addColorStop(0, '#f6ead0');
  paper.addColorStop(0.6, colors.washi);
  paper.addColorStop(1, '#c9ac77');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  // A faint landscape along the foot of the sheet, under the lettering.
  for (let i = 0; i < 3; i++) {
    const line = ridgeLine(`${seed}:paper:${i}`, { base: h * (0.9 + i * 0.05), height: Math.min(h * 0.24, 230 * scale), peakWidth: 230 * scale });
    inkRidge(ctx, w, line, { depth: h * 0.12, color: mix('#54606a', colors.washi, 0.52 - i * 0.14), haze: colors.washi, solid: false, random });
    hazeBand(ctx, w * (random() * 0.5 - 0.1), h * (0.88 + i * 0.05), w * 0.8, 26 * scale, '#f3e6c8', 0.6);
  }
  pine(ctx, w * 0.92, h - border * 0.6, Math.min(h * 0.17, 190 * scale), -0.4, mix('#54606a', colors.washi, 0.4), random);
  paperGrain(ctx, w, h, random, 0.1);
  ctx.restore();
  ctx.strokeStyle = tint('#e8bd78', 0.9);
  ctx.lineWidth = 2.5 * scale;
  ctx.strokeRect(border, border, w - border * 2, h - border * 2);
}

/** A lacquered roller, `length` px long, lying along the x axis with its knobs. */
function Rod({ length, scale }: { length: number; scale: number }) {
  const h = ROD * scale;
  const knob = 30 * scale;
  return (
    <div style={{ position: 'absolute', left: -length / 2, top: -h / 2, width: length, height: h }}>
      <div style={{ position: 'absolute', left: -knob, right: -knob, top: h * 0.2, bottom: h * 0.2, borderRadius: h * 0.16, background: 'linear-gradient(#6b5a3c, #d9b36a 28%, #7a5a26 62%, #2c1f10)' }} />
      <div style={{ position: 'absolute', inset: 0, borderRadius: h * 0.14, background: 'linear-gradient(#5a2a20, #a3452f 24%, #571a14 58%, #1f0b0c)', boxShadow: `0 ${10 * scale}px ${24 * scale}px #05070fcc` }} />
    </div>
  );
}

type ScrollPaperProps = {
  /** Centre of the scroll. */
  cx: number;
  cy: number;
  width: number;
  height: number;
  /** Unrolls downwards and upwards ('y') or to both sides ('x'). */
  axis: 'x' | 'y';
  /** 0 rolled to 1 open; may overshoot slightly. */
  open: number;
  rolled: { visible: boolean; spin: number; scale: number };
  scale: number;
  seed: string;
  children: ReactNode;
};

/** A hanging scroll that opens from its middle between two rollers. */
export function ScrollPaper({ cx, cy, width, height, axis, open, rolled, scale, seed, children }: ScrollPaperProps) {
  if (!rolled.visible) return null;
  const long = axis === 'y' ? height : width;
  const across = axis === 'y' ? width : height;
  const half = Math.max((long * open) / 2, ROD * scale * 0.42);
  const hidden = Math.max(0, long / 2 - half);
  const clip = axis === 'y' ? `inset(${hidden}px 0)` : `inset(0 ${hidden}px)`;
  const closed = open <= 0;
  return (
    <div style={{ position: 'absolute', left: cx, top: cy, transform: closed ? `rotate(${rolled.spin}deg) scale(${rolled.scale})` : undefined }}>
      <div style={{ position: 'absolute', left: -width / 2, top: -height / 2, width, height, clipPath: clip }}>
        <PaintCanvas
          width={Math.round(width)}
          height={Math.round(height)}
          paintKey={`paper:${seed}`}
          prepare={() => paintLayer(width, height, (ctx) => paintPaper(ctx, width, height, seed, scale))}
          draw={(ctx, paper) => ctx.drawImage(paper, 0, 0)}
        />
        <AbsoluteFill>{children}</AbsoluteFill>
      </div>
      {[-1, 1].map((side) => (
        <div
          key={side}
          style={{ position: 'absolute', transform: axis === 'y' ? `translateY(${side * half}px)` : `translateX(${side * half}px) rotate(90deg)` }}
        >
          <Rod length={across + 36 * scale} scale={scale} />
        </div>
      ))}
    </div>
  );
}
