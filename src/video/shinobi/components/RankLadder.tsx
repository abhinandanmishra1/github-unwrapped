import type { CSSProperties } from 'react';
import { interpolate } from 'remotion';
import { RANKS } from '../../../lib/shinobi/rank';
import type { Rect } from '../../layout';
import { seeded } from '../../random';
import { drawGlow, glowSprite, mix, paintLayer, paperGrain, tint, type Ctx } from '../ink';
import { inkShadow, lineSize, slam } from '../lettering';
import { ink } from '../theme';
import { Ninja } from './Ninja';
import { PaintCanvas } from './PaintCanvas';
import { Stamp } from './Stamp';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const RUNGS = RANKS.length;

type RankLadderProps = {
  rect: Rect;
  /** Top rung last, in the words of the home village. */
  titles: string[];
  /** Index of the rank earned. */
  final: number;
  frame: number;
  /** Frame each rung is reached by the climbing light. */
  ticks: number[];
  stamp: number;
  accent: { primary: string; glow: string; deep: string };
  scale: number;
};

/** One plank, worn at its ends, `w` by `h`. */
function paintPlank(ctx: Ctx, w: number, h: number, color: string, seed: string) {
  const random = seeded(`plank:${seed}`);
  const ragged = (x: number, side: number) => {
    for (let i = 0; i <= 5; i++) {
      const y = side > 0 ? (h * i) / 5 : h - (h * i) / 5;
      ctx.lineTo(x + (random() - 0.5) * h * 0.09, y);
    }
  };
  ctx.beginPath();
  ragged(w - h * 0.06, 1);
  ragged(h * 0.06, -1);
  ctx.closePath();
  const wood = ctx.createLinearGradient(0, 0, 0, h);
  wood.addColorStop(0, mix(color, '#ffffff', 0.16));
  wood.addColorStop(0.12, color);
  wood.addColorStop(1, mix(color, colors.sumi, 0.35));
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = tint(colors.sumi, 0.28);
  ctx.lineWidth = Math.max(1, h * 0.02);
  for (let i = 0; i < 7; i++) {
    const y = random() * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + (random() - 0.5) * h * 0.2, w * 0.6, y + (random() - 0.5) * h * 0.2, w, y);
    ctx.stroke();
  }
  paperGrain(ctx, w, h, random, 0.1);
  ctx.restore();
}

/** A small padlock for ranks still to come. */
function Lock({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block', flexShrink: 0 }}>
      <path d="M7 11V7.5a5 5 0 0 1 10 0V11" fill="none" stroke="#8695ab" strokeWidth={2.6} />
      <rect x={4.5} y={10.5} width={15} height={11} rx={2} fill="#8695ab" />
    </svg>
  );
}

/** Seven planks on two ropes, one for each rank. The ninja climbs a rung a note and is stamped on the last. */
export function RankLadder({ rect, titles, final, frame, ticks, stamp, accent, scale: s }: RankLadderProps) {
  // Room above the top rung for the ninja to stand.
  const crown = rect.h * 0.13;
  const pitch = (rect.h - crown) / RUNGS;
  const plankH = pitch * 0.62;
  const y = (i: number) => rect.y + rect.h - plankH - i * pitch;
  const pad = plankH * 0.6;
  const figure = Math.min(pitch * 2.1, 260 * s);

  // Where the ninja stands: hopping from one side to the other, then settled in the middle.
  const reached = Math.min(ticks.filter((tick) => frame >= tick).length - 1, final);
  const footing = (i: number) => ({ x: rect.x + rect.w * (i === final ? 0.76 : i % 2 === 0 ? 0.56 : 0.8), y: i < 0 ? rect.y + rect.h + pitch : y(i) });
  const from = footing(Math.max(reached - 1, -1));
  const to = footing(Math.max(reached, 0));
  const hop = reached < 0 ? 0 : interpolate(frame, [ticks[reached], ticks[reached] + 6], [0, 1], clamp);
  const settled = hop >= 1;
  const spot = { x: from.x + (to.x - from.x) * hop, y: from.y + (to.y - from.y) * hop - Math.sin(hop * Math.PI) * pitch * 0.5 };
  const facing = to.x >= from.x ? 1 : -1;

  const draw = (ctx: Ctx, glow: HTMLCanvasElement) => {
    // Ropes run up out of sight.
    ctx.lineCap = 'butt';
    for (const x of [rect.x + rect.w * 0.09, rect.x + rect.w * 0.91]) {
      ctx.strokeStyle = colors.sumi;
      ctx.lineWidth = 13 * s;
      ctx.beginPath();
      ctx.moveTo(x, rect.y - pitch * 6);
      ctx.lineTo(x, rect.y + rect.h);
      ctx.stroke();
      ctx.strokeStyle = '#a98a5a';
      ctx.lineWidth = 7 * s;
      ctx.setLineDash([9 * s, 5 * s]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i <= final; i++) {
      const age = frame - ticks[i];
      if (age < 0) continue;
      const flare = interpolate(age, [0, 3, 14], [0.4, 1, 0.34], clamp) * (i === final && frame >= stamp ? 1.8 : 1);
      ctx.save();
      ctx.translate(rect.x + rect.w / 2, y(i) + plankH / 2);
      ctx.scale(1, 0.3);
      drawGlow(ctx, glow, 0, 0, rect.w * 0.68, flare);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  return (
    <>
      <PaintCanvas width={rect.x + rect.w + Math.round(pad)} height={Math.round(rect.y + rect.h + pad)} paintKey={`ladder-glow:${accent.primary}`} prepare={() => glowSprite(accent.primary, accent.glow)} draw={draw} />
      {titles.map((title, i) => {
        const open = i <= final;
        const age = frame - ticks[i];
        const lit = open ? interpolate(age, [-1, 2], [0, 1], clamp) : 0;
        const isFinal = i === final;
        const won = isFinal && frame >= stamp;
        const drop = interpolate(frame, [-10 + i, i], [-40 * s, 0], clamp);
        // The light brushes past the locked rungs on its way up and leaves them dark.
        const glance = open ? 0 : interpolate(age, [-1, 1, 7], [0, 0.35, 0], clamp);
        const kick = open ? 1 + 0.05 * interpolate(age, [0, 2, 8], [0, 1, 0], clamp) : 1;
        const h = Math.round(plankH);
        const w = Math.round(rect.w);
        const box: CSSProperties = { position: 'absolute', left: 0, top: 0, width: w, height: h };
        const side = plankH * 0.4;
        const label = lineSize(title, w * (isFinal ? 0.62 : 0.8) - (open ? 0 : plankH * 0.6), Math.min(plankH * 0.62, 62 * s));
        return (
          <div key={title} style={{ position: 'absolute', left: rect.x, top: y(i) + drop, width: w, height: h, transform: `scale(${kick})` }}>
            {lit < 1 && (
              <div style={{ ...box, opacity: open ? 1 : 0.82 }}>
                <PaintCanvas width={w} height={h} paintKey="rung:dark" prepare={() => paintLayer(w, h, (ctx) => paintPlank(ctx, w, h, '#28344a', 'dark'))} draw={(ctx, plank) => ctx.drawImage(plank, 0, 0)} />
              </div>
            )}
            {lit > 0 && (
              <div style={{ ...box, opacity: lit }}>
                <PaintCanvas
                  width={w}
                  height={h}
                  paintKey={`rung:${won ? 'won' : 'lit'}:${accent.primary}`}
                  prepare={() => paintLayer(w, h, (ctx) => paintPlank(ctx, w, h, won ? accent.glow : mix(accent.primary, accent.deep, 0.42), 'lit'))}
                  draw={(ctx, plank) => ctx.drawImage(plank, 0, 0)}
                />
              </div>
            )}
            {glance > 0 && <div style={{ ...box, background: accent.glow, opacity: glance, borderRadius: h * 0.1 }} />}
            <div
              style={{
                ...box,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                gap: plankH * 0.22,
                padding: `0 ${side}px`,
                boxSizing: 'border-box',
                fontFamily: fonts.display,
                fontSize: label,
                lineHeight: 1,
                whiteSpace: 'nowrap',
                color: won ? colors.sumi : open && lit > 0.5 ? colors.cream : '#94a2b8',
                textShadow: won ? undefined : inkShadow(s * 0.6),
              }}
            >
              {!open && <Lock size={plankH * 0.4} />}
              {title}
            </div>
          </div>
        );
      })}
      {reached >= 0 && (
        <div style={{ position: 'absolute', left: spot.x - figure / 2, top: spot.y - figure * 0.94, transform: `scaleX(${facing})` }}>
          <div style={{ transform: settled ? undefined : `rotate(${-10 + hop * 14}deg)`, transformOrigin: '50% 80%' }}>
            <Ninja pose={settled ? (reached === final ? 'stand' : 'crouch') : 'leap'} size={figure} time={frame * 0.4} rim={accent.glow} />
          </div>
        </div>
      )}
      {frame >= stamp - 5 && (
        <div style={{ position: 'absolute', left: rect.x + rect.w - plankH * 1.42, top: y(final) + plankH / 2 - plankH * 0.72, ...slam(frame, stamp, 4) }}>
          <div style={{ rotate: '-9deg' }}>
            <Stamp mark="忍" brush square size={plankH * 1.44} color={colors.vermilion} seed="promoted" />
          </div>
        </div>
      )}
    </>
  );
}
