import { useMemo, type CSSProperties } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { duel, scoreLine, type Side } from '../../../lib/battle/duel';
import { FIGHTERS } from '../../../lib/battle/fighters';
import { VILLAGES } from '../../../lib/shinobi/villages';
import { getLayout } from '../../layout';
import { formatCount } from '../../motion';
import { seeded } from '../../random';
import { Flash, FocusLines, shake } from '../../shinobi/components/Impact';
import { PaintCanvas } from '../../shinobi/components/PaintCanvas';
import { drawGlow, glowSprite, mix, tint, type Ctx } from '../../shinobi/ink';
import { inkShadow, lineSize, slam } from '../../shinobi/lettering';
import { TECHNIQUE_FRAMES, TECHNIQUES } from '../../shinobi/techniques';
import { ink } from '../../shinobi/theme';
import { Figure } from '../components/Figure';
import { shortNames } from '../names';
import { POSES, blend } from '../poses';
import { BEAT, FINALE } from '../timing';
import type { BattleProps } from '../types';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const SIDES = ['a', 'b'] as const;
const BREATH = FINALE.breath - FINALE.from;
const RELEASE = FINALE.release - FINALE.from;
const NAME = FINALE.name - FINALE.from;
/** Frames the two powers push against each other: the closer the year, the longer. */
const STRUGGLE = { even: 999, close: 40, clear: 26, crushing: 12 } as const;

/** Light and dust drawn in towards one fighter. */
function Aura({ x, y, power, color, seed }: { x: number; y: number; power: number; color: { cloth: string; glow: string }; seed: string }) {
  const { width: w, height: h } = useVideoConfig();
  const frame = useCurrentFrame();
  const unit = Math.min(w, h);
  const draw = (ctx: Ctx, glow: HTMLCanvasElement) => {
    ctx.globalCompositeOperation = 'lighter';
    drawGlow(ctx, glow, x, y, unit * (0.34 + 0.26 * power), 0.55 + 0.4 * power);
    const random = seeded(seed);
    ctx.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const p = (random() + frame * (0.02 + random() * 0.03)) % 1;
      const a = random() * Math.PI * 2;
      const d = unit * (0.08 + 0.46 * (1 - p));
      ctx.strokeStyle = tint(i % 3 === 0 ? '#ffffff' : color.glow, p * (0.4 + 0.6 * power));
      ctx.lineWidth = unit * 0.004;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      ctx.lineTo(x + Math.cos(a) * (d + unit * 0.05), y + Math.sin(a) * (d + unit * 0.05));
      ctx.stroke();
    }
  };
  return <PaintCanvas width={w} height={h} paintKey={`aura:${color.glow}`} prepare={() => glowSprite(color.cloth, color.glow)} draw={draw} />;
}

/** Both gather their power, hold their breath, and let it all go at once. */
export function FinalBlow({ a, b, fighters, format }: BattleProps) {
  const frame = useCurrentFrame();
  const { width: w, height: h } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const unit = Math.min(w, h);
  const landscape = layout.orientation === 'landscape';
  const story = format === 'story';
  const people = { a, b };
  const names = shortNames(a, b);
  const fight = useMemo(() => duel(a, b), [a, b]);
  const { winner, margin } = fight;
  const champion: Side = winner ?? 'a';
  const crushing = margin === 'crushing';
  const since = frame - RELEASE;

  // The line between the two powers, as a share of the width: it gives way towards the loser.
  const struggle = STRUGGLE[margin];
  const push = winner ? interpolate(since, [Math.max(struggle - 12, 0), struggle], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) }) : 0;
  const tremble = winner && push >= 1 ? 0 : Math.sin(since * 1.7) * 0.018 + Math.sin(since * 0.61) * 0.03;
  const line = 0.5 + tremble + (champion === 'a' ? 1 : -1) * push * 0.75;
  const slant = 0.07;

  const size = Math.min(w * (landscape ? 0.3 : 0.5), h * 0.42);
  const ground = h * { story: 0.66, portrait: 0.67, square: 0.7, landscape: 0.8 }[format];
  const spots = { a: w * (landscape ? 0.2 : 0.23), b: w * (landscape ? 0.8 : 0.77) };
  const jolt = shake([
    { age: since, strength: 46 * s, length: 24 },
    { age: since - struggle, strength: 40 * s, length: 18 },
    { age: frame - NAME, strength: 12 * s, length: 8 },
  ]);
  const label: CSSProperties = { fontFamily: fonts.body, fontWeight: 700, lineHeight: 1.28, whiteSpace: 'nowrap' };

  if (frame < RELEASE) {
    const power = interpolate(frame, [0, BREATH], [0.1, 1], clamp);
    const held = frame >= BREATH;
    const stats = [
      { title: 'Best day', of: (side: Side) => people[side].derived.bestDay?.count ?? 0 },
      { title: 'Longest streak', of: (side: Side) => people[side].derived.longestStreak.length },
    ];
    const shown = stats[frame < BREATH / 2 ? 0 : 1];
    return (
      <AbsoluteFill style={{ backgroundColor: '#04050b', overflow: 'hidden' }}>
        <AbsoluteFill style={{ transform: `translate(${Math.sin(frame * 2.9) * power * 5 * s}px, ${Math.cos(frame * 3.7) * power * 4 * s}px) scale(${1 + (frame / RELEASE) * 0.08})` }}>
          <AbsoluteFill style={{ background: `linear-gradient(100deg, ${mix(FIGHTERS[fighters.a].colors.cloth, colors.sumi, 0.45)} 0%, ${colors.sumi} 49.700%, #fff6d8 49.800%, #fff6d8 50.200%, ${colors.sumi} 50.300%, ${mix(FIGHTERS[fighters.b].colors.cloth, colors.sumi, 0.45)} 100%)`, opacity: held ? 0.25 : 1 }} />
          {SIDES.map((side) => (
            <div key={side}>
              <Aura x={spots[side]} y={ground - size * 0.5} power={held ? 0.4 : power} color={FIGHTERS[fighters[side]].colors} seed={`aura:${side}`} />
              <div style={{ position: 'absolute', left: spots[side] - size / 2, top: ground - size * 0.94, transform: `scaleX(${side === 'a' ? 1 : -1})` }}>
                <Figure fighter={FIGHTERS[fighters[side]]} pose={POSES.focus} size={size} time={frame * (held ? 0.1 : 0.7)} />
              </div>
            </div>
          ))}
        </AbsoluteFill>
        {!held && (
          <div style={{ position: 'absolute', left: 0, right: 0, top: h * (story ? 0.2 : 0.13), textAlign: 'center', color: colors.cream, textShadow: inkShadow(s) }}>
            <div style={{ ...label, fontSize: 42 * s }}>{shown.title}</div>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 46 * s, fontFamily: fonts.display, fontSize: 150 * s, lineHeight: 1.1 }}>
              <span style={{ width: 420 * s, textAlign: 'right', color: FIGHTERS[fighters.a].colors.glow }}>{formatCount(shown.of('a'))}</span>
              <span style={{ width: 420 * s, textAlign: 'left', color: FIGHTERS[fighters.b].colors.glow }}>{formatCount(shown.of('b'))}</span>
            </div>
          </div>
        )}
      </AbsoluteFill>
    );
  }

  const focusY = { story: 0.42, portrait: 0.31, square: 0.19, landscape: 0.5 }[format];
  const settled = winner !== null && push >= 1;
  const focusOf = (side: Side) => ({ x: settled ? (landscape ? 0.68 : 0.5) : side === 'a' ? (landscape ? 0.26 : 0.24) : landscape ? 0.74 : 0.76, y: focusY });
  const clipOf = (side: Side) => {
    const top = (line + slant) * 100;
    const bottom = (line - slant) * 100;
    return side === 'a' ? `polygon(0 0, ${top}% 0, ${bottom}% 100%, 0 100%)` : `polygon(${top}% 0, 100% 0, 100% 100%, ${bottom}% 100%)`;
  };
  const caster = Math.min(330 * s, h * 0.3);
  const visible = SIDES.filter((side) => !settled || side === champion);
  // The champion strides to the middle as the other power gives way.
  const castX = (side: Side) => (settled ? interpolate(since, [struggle, struggle + 6], [focusOf(side).x + (side === 'a' ? -0.2 : 0.2), focusOf(side).x], clamp) : focusOf(side).x) * w;
  const feet = focusY * h + unit * 0.46;
  const hero = FIGHTERS[fighters[champion]];
  const move = crushing ? hero.ultimate : VILLAGES[hero.village].technique.split(': ')[1];
  const wordsW = landscape ? w * 0.41 : w * 0.86;
  const wordsAt = winner ? Math.max(NAME, RELEASE + struggle - 2) : NAME;
  const start = h - layout.safe.bottom - (story ? 430 : 350) * s;

  return (
    <AbsoluteFill style={{ backgroundColor: colors.sumi, overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: jolt }}>
        {visible.map((side) => {
          const fighter = FIGHTERS[fighters[side]];
          const Power = TECHNIQUES[fighter.village];
          return (
            <AbsoluteFill key={side} style={{ clipPath: settled ? undefined : clipOf(side) }}>
              <Power progress={since / TECHNIQUE_FRAMES} width={w} height={h} seed={people[side].login} focus={focusOf(side)} />
              <div style={{ position: 'absolute', left: castX(side) - caster / 2, top: feet - caster * 0.94, transform: `scaleX(${side === 'a' ? 1 : -1})` }}>
                <Figure fighter={fighter} pose={blend(POSES.focus, POSES.release, interpolate(since, [0, 3], [0, 1], clamp))} size={caster} time={frame * 0.6} weaponScale={crushing && side === champion ? interpolate(since, [struggle, struggle + 8], [1, 2.3], clamp) : 1} />
              </div>
            </AbsoluteFill>
          );
        })}
        {!settled && (
          <svg width={w} height={h} style={{ position: 'absolute', inset: 0 }}>
            {[44, 20, 8].map((thick, i) => (
              <line key={thick} x1={(line + slant) * w} y1={0} x2={(line - slant) * w} y2={h} stroke={i === 0 ? hero.colors.glow : '#ffffff'} strokeOpacity={[0.45, 0.6, 1][i]} strokeWidth={thick * s * (1 + 0.25 * Math.sin(since * 2.3 + i))} />
            ))}
          </svg>
        )}
      </AbsoluteFill>
      <FocusLines age={since} x={0.5} y={focusY} clear={unit * 0.4} seed="final" length={18} />

      <AbsoluteFill
        style={{
          opacity: interpolate(frame, [wordsAt - 5, wordsAt + 4], [0, 1], clamp),
          background:
            landscape && settled
              ? `linear-gradient(90deg, ${colors.sumi}f2 0%, ${colors.sumi}d9 26%, ${colors.sumi}66 42%, transparent 56%)`
              : `linear-gradient(180deg, transparent ${start - 80 * s}px, ${colors.sumi}b0 ${start + 30 * s}px, ${colors.sumi}ee ${start + 150 * s}px, ${colors.sumi}f5 100%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: layout.safe.left,
          width: landscape && settled ? wordsW : w - layout.safe.left - layout.safe.right,
          ...(landscape && settled ? { top: 0, height: h } : { bottom: layout.safe.bottom }),
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: landscape && settled ? 'flex-start' : 'center',
          textAlign: landscape && settled ? 'left' : 'center',
          color: colors.cream,
          textShadow: inkShadow(s),
        }}
      >
        <div style={{ ...label, fontSize: 44 * s, color: hero.colors.glow, opacity: interpolate(frame, [wordsAt - 3, wordsAt + 3], [0, 1], clamp) }}>
          {winner ? `${names[champion]} unleashes` : 'Neither gives way'}
        </div>
        <div style={{ ...slam(frame, wordsAt, 1.9), fontFamily: fonts.display, fontSize: lineSize(winner ? move : 'An honourable draw', wordsW, 120 * s), lineHeight: 1.14, whiteSpace: 'nowrap' }}>{winner ? move : 'An honourable draw'}</div>
        <div style={{ ...label, marginTop: 14 * s, fontSize: 46 * s, opacity: interpolate(frame, [wordsAt + BEAT, wordsAt + BEAT + 8], [0, 1], clamp) }}>
          {scoreLine(fight)}
        </div>
      </div>
      <Flash age={since} color="#ffffff" />
      {winner && <Flash age={since - struggle} color={hero.colors.glow} />}
    </AbsoluteFill>
  );
}
