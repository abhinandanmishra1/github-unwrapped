import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Side } from '../../../lib/battle/duel';
import { FIGHTERS } from '../../../lib/battle/fighters';
import { clipLine } from '../../clipLine';
import { fitText, getLayout } from '../../layout';
import { seeded } from '../../random';
import { Flash, FocusLines, InkSplash, shake } from '../../shinobi/components/Impact';
import { PaintCanvas } from '../../shinobi/components/PaintCanvas';
import { hazeBand, mix, paintLayer, paperGrain, tint } from '../../shinobi/ink';
import { brushOn, inkShadow, lineSize, slam } from '../../shinobi/lettering';
import { ink } from '../../shinobi/theme';
import { Figure } from '../components/Figure';
import { POSES, blend } from '../poses';
import { INTRO } from '../timing';
import type { BattleProps } from '../types';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
/** How far the cut between the two halves leans, as a share of the frame. */
const SLANT = 0.09;

/** Two halves slam together, each with its fighter, then the challenge between them. */
export function Versus({ a, b, fighters, format }: BattleProps) {
  const frame = useCurrentFrame();
  const { width: w, height: h } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const stacked = layout.orientation === 'portrait';
  const people = { a, b };
  const lands: Record<Side, number> = { a: INTRO.landA, b: INTRO.landB };
  const since = frame - INTRO.versus;
  const jolt = shake([
    { age: frame - INTRO.landA, strength: 20 * s, length: 10 },
    { age: frame - INTRO.landB, strength: 20 * s, length: 10 },
    { age: since, strength: 36 * s, length: 16 },
  ]);

  const half = (side: Side) => {
    const fighter = FIGHTERS[fighters[side]];
    const { cloth, glow, trim } = fighter.colors;
    const land = lands[side];
    const first = side === 'a';
    const slide = interpolate(frame, [land - 12, land], [1, 0], { ...clamp, easing: Easing.in(Easing.quad) });
    const clip = stacked
      ? first
        ? `polygon(0 0, 100% 0, 100% ${50 - SLANT * 50}%, 0 ${50 + SLANT * 50}%)`
        : `polygon(0 ${50 + SLANT * 50}%, 100% ${50 - SLANT * 50}%, 100% 100%, 0 100%)`
      : first
        ? `polygon(0 0, ${50 + SLANT * 50}% 0, ${50 - SLANT * 50}% 100%, 0 100%)`
        : `polygon(${50 + SLANT * 50}% 0, 100% 0, 100% 100%, ${50 - SLANT * 50}% 100%)`;
    const from = first ? -1 : 1;
    const size = stacked ? Math.min(h * 0.4, w * 0.72) : Math.min(h * 0.66, w * 0.46);
    // In tall formats the figure and its words sit side by side, mirrored between the halves.
    const x = stacked ? (first ? w * 0.29 : w * 0.71) : first ? w * 0.25 : w * 0.75;
    const feet = stacked ? (first ? h * 0.465 : h * 0.93) : h * 0.7;
    const pose = blend(POSES.leap, POSES.stance, interpolate(frame, [land - 3, land + 6], [0, 1], clamp));
    const name = fitText(people[side].name || people[side].login, 24);
    const wordsW = stacked ? w * 0.46 : w * 0.4;
    const words = {
      left: stacked ? (first ? w * 0.5 : w * 0.06) : first ? w * 0.05 : w * 0.55,
      top: stacked ? (first ? h * 0.275 : h * 0.765) : h * 0.7,
    };
    return (
      <AbsoluteFill key={side} style={{ clipPath: clip, transform: stacked ? `translateX(${from * slide * w}px)` : `translateY(${from * slide * h}px)` }}>
        <PaintCanvas
          width={w}
          height={h}
          paintKey={`versus:${fighter.id}:${side}`}
          prepare={() =>
            paintLayer(w, h, (ctx) => {
              const random = seeded(`versus:${fighter.id}`);
              const cy = stacked ? (first ? h * 0.27 : h * 0.73) : h * 0.4;
              const wash = ctx.createRadialGradient(x, cy, 0, x, cy, Math.max(w, h) * 0.62);
              wash.addColorStop(0, glow);
              wash.addColorStop(0.34, mix(cloth, glow, 0.28));
              wash.addColorStop(1, mix(cloth, colors.sumi, 0.7));
              ctx.fillStyle = wash;
              ctx.fillRect(0, 0, w, h);
              const far = Math.hypot(w, h);
              for (let i = 0; i < 26; i++) {
                const angle = (i / 26) * Math.PI * 2;
                ctx.fillStyle = tint(i % 2 === 0 ? trim : cloth, 0.2);
                ctx.beginPath();
                ctx.moveTo(x, cy);
                ctx.lineTo(x + Math.cos(angle - 0.055) * far, cy + Math.sin(angle - 0.055) * far);
                ctx.lineTo(x + Math.cos(angle + 0.055) * far, cy + Math.sin(angle + 0.055) * far);
                ctx.fill();
              }
              for (let i = 0; i < 26; i++) hazeBand(ctx, (random() - 0.3) * w, random() * h, w * (0.3 + random() * 0.6), 5 + random() * h * 0.022, random() < 0.5 ? colors.sumi : trim, 0.1 + random() * 0.12);
              paperGrain(ctx, w, h, random, 0.11);
            })
          }
          draw={(ctx, layer) => ctx.drawImage(layer, 0, 0)}
        />
        <div style={{ position: 'absolute', left: x - size / 2, top: feet - size * 0.94, transform: `scaleX(${first ? 1 : -1}) scale(${1 + interpolate(frame, [land, 120], [0, 0.05], clamp)})`, transformOrigin: '50% 94%', filter: `drop-shadow(${8 * s}px ${8 * s}px 0 ${colors.sumi}66)` }}>
          <Figure fighter={fighter} pose={pose} size={size} time={frame * 0.32} />
        </div>
        {!stacked && <AbsoluteFill style={{ background: `linear-gradient(180deg, transparent 58%, ${colors.sumi}d9 78%, ${colors.sumi} 100%)` }} />}
        <div style={{ position: 'absolute', ...words, width: wordsW, textAlign: stacked ? (first ? 'right' : 'left') : 'center', color: colors.cream, textShadow: inkShadow(s) }}>
          <div style={{ ...clipLine(20 * s), ...brushOn(frame, land + 2, 10), fontFamily: fonts.display, fontSize: lineSize(name, wordsW, (stacked ? 84 : 88) * s), lineHeight: 1.15 }}>{name}</div>
          <div style={{ ...brushOn(frame, land + 8, 10), fontFamily: fonts.body, fontWeight: 700, fontSize: 36 * s, lineHeight: 1.3 }}>
            fights as <span style={{ color: glow }}>{fighter.name}</span>
            <br />
            {fighter.title}
          </div>
          <div style={{ ...brushOn(frame, land + 14, 10), fontFamily: fonts.body, fontWeight: 700, fontSize: 32 * s, lineHeight: 1.35, color: trim }}>{fighter.weaponName}</div>
        </div>
      </AbsoluteFill>
    );
  };

  const seam = stacked ? { x1: 0, y1: h * (0.5 + SLANT / 2), x2: w, y2: h * (0.5 - SLANT / 2) } : { x1: w * (0.5 + SLANT / 2), y1: 0, x2: w * (0.5 - SLANT / 2), y2: h };
  const badge = (stacked ? 300 : 280) * s;
  const cy = stacked ? h / 2 : h * 0.4;
  return (
    <AbsoluteFill style={{ backgroundColor: colors.sumi, overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: jolt }}>
        {half('a')}
        {half('b')}
        {frame >= INTRO.landB && (
          <svg width={w} height={h} style={{ position: 'absolute', inset: 0 }}>
            <line {...seam} stroke={colors.sumi} strokeWidth={26 * s} />
            <line {...seam} stroke="#fff6d8" strokeWidth={(7 + Math.max(0, 8 - (frame - INTRO.landB)) * 2) * s} />
          </svg>
        )}
        <InkSplash age={since} x={w / 2} y={cy} size={720 * s} color={colors.vermilion} seed="versus" />
        <div style={{ position: 'absolute', left: w / 2 - badge, top: cy - badge * 0.5, width: badge * 2, textAlign: 'center', ...slam(frame, INTRO.versus, 3.4) }}>
          <div style={{ fontFamily: fonts.display, fontSize: badge * 0.86, lineHeight: 1, letterSpacing: -badge * 0.03, color: '#fff3d0', WebkitTextStroke: `${10 * s}px ${colors.vermilion}`, paintOrder: 'stroke', filter: `drop-shadow(0 ${10 * s}px 0 ${colors.sumi})`, rotate: '-6deg' }}>VS</div>
          <div style={{ display: 'inline-block', marginTop: 6 * s, padding: `${4 * s}px ${26 * s}px`, backgroundColor: colors.sumi, fontFamily: fonts.body, fontWeight: 700, fontSize: 38 * s, lineHeight: 1.35, color: colors.cream, opacity: interpolate(since, [6, 12], [0, 1], clamp) }}>
            {a.year}, day by day
          </div>
        </div>
      </AbsoluteFill>
      <FocusLines age={since} x={0.5} y={cy / h} clear={Math.min(w, h) * 0.32} seed="versus" length={16} />
      <Flash age={frame - INTRO.landA} color="#ffffff77" />
      <Flash age={frame - INTRO.landB} color="#ffffff77" />
      <Flash age={since} />
    </AbsoluteFill>
  );
}
