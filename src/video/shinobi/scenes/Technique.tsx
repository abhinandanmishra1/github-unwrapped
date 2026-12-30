import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { shinobiProfile } from '../../../lib/shinobi/profile';
import { VILLAGES } from '../../../lib/shinobi/villages';
import { clipLine } from '../../clipLine';
import { getLayout, type Layout } from '../../layout';
import { formatCount, riseIn, sceneFade } from '../../motion';
import { seeded } from '../../random';
import { sceneStart } from '../../timeline';
import { dateRange, shortDate } from '../../text';
import type { UnwrappedProps } from '../../Unwrapped';
import { DashWorld } from '../components/DashWorld';
import { Flash, FocusLines, shake } from '../components/Impact';
import { Ninja } from '../components/Ninja';
import { PaintCanvas } from '../components/PaintCanvas';
import { CUES } from '../cues';
import { drawGlow, glowSprite, mix, tint, type Ctx } from '../ink';
import { inkShadow, lineSize, slam } from '../lettering';
import { TECHNIQUE_FRAMES, TECHNIQUES } from '../techniques';
import { ink } from '../theme';
import { DASH_COUNTED, DASH_LEAP, DASH_POWER, dashLanterns, NAMED } from '../timing';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const START = sceneStart('technique');
const GATHER = CUES.gather - START;
const RELEASE = CUES.techniqueRelease - START;
/** Frames over which the run gives way to the gathering: he is still in the air as the dark closes in. */
const LANDING = 12;
/** The technique is named on the next beats, once the flash has cleared. */
const NAME = RELEASE + NAMED.move;
const BEST = RELEASE + NAMED.best;
const GHOSTS = 5;

/** Words low in the frame, over a pool of ink that keeps them readable on any technique. */
function Words({ layout, tall, children, pool = 1, style }: { layout: Layout; /** Height of the pool in px. */ tall: number; children: ReactNode; pool?: number; style?: CSSProperties }) {
  const { height, safe } = layout;
  const landscape = layout.orientation === 'landscape';
  const start = height - safe.bottom - tall;
  return (
    <AbsoluteFill style={style}>
      <AbsoluteFill
        style={{
          opacity: pool,
          background: landscape
            ? `linear-gradient(90deg, ${colors.sumi}f2 0%, ${colors.sumi}d9 26%, ${colors.sumi}66 42%, transparent 56%)`
            : `linear-gradient(180deg, transparent ${start - tall * 0.24}px, ${colors.sumi}a6 ${start + tall * 0.1}px, ${colors.sumi}ea ${start + tall * 0.4}px, ${colors.sumi}f5 100%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: safe.left,
          width: landscape ? layout.width * 0.41 : layout.width - safe.left - safe.right,
          bottom: landscape ? undefined : safe.bottom,
          top: landscape ? 0 : undefined,
          height: landscape ? height : undefined,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: landscape ? 'flex-start' : 'center',
          textAlign: landscape ? 'left' : 'center',
          color: colors.cream,
          textShadow: inkShadow(layout.scale),
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
}

/** Power gathering: light streams in from all sides to one point, and rings close on it with every beat. */
function Gathering({ x, y, frame, seed, accent }: { x: number; y: number; frame: number; seed: string; accent: { primary: string; glow: string; deep: string } }) {
  const { width: w, height: h } = useVideoConfig();
  const unit = Math.min(w, h);
  const held = interpolate(frame, [0, RELEASE - GATHER], [0, 1], clamp);
  const draw = (ctx: Ctx, glow: HTMLCanvasElement) => {
    ctx.fillStyle = mix(colors.sumi, '#000000', 0.45);
    ctx.fillRect(0, 0, w, h);
    const aura = ctx.createRadialGradient(x, y, 0, x, y, unit * (0.6 + 0.55 * held));
    aura.addColorStop(0, tint(mix(accent.deep, accent.primary, 0.6 * held), 0.95));
    aura.addColorStop(1, tint(accent.deep, 0));
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);
    const random = seeded(`gathering:${seed}`);
    ctx.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const a = random() * Math.PI * 2;
      // Each streak falls in again and again, faster as the power grows.
      const p = (random() + (0.6 + random() * 0.7) * (held + held * held)) % 1;
      const d = unit * (0.06 + 1.05 * (1 - p) ** 1.4);
      const length = unit * (0.02 + 0.09 * p * (0.5 + held));
      ctx.strokeStyle = tint(random() < 0.35 ? '#ffffff' : accent.glow, Math.min(1, p * 1.5) * (0.4 + 0.5 * held));
      ctx.lineWidth = unit * (0.0015 + random() * 0.0035);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      ctx.lineTo(x + Math.cos(a) * (d + length), y + Math.sin(a) * (d + length));
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let beat = 0; beat < 4; beat++) {
      const p = (frame - beat * 10) / 16;
      if (p <= 0 || p >= 1) continue;
      ctx.strokeStyle = tint(accent.glow, 0.7 * Math.sin(Math.PI * p));
      ctx.lineWidth = unit * 0.012 * (1 - p) + unit * 0.002;
      ctx.beginPath();
      ctx.arc(x, y, unit * (0.12 + 0.62 * (1 - p) ** 2), 0, Math.PI * 2);
      ctx.stroke();
    }
    drawGlow(ctx, glow, x, y, unit * (0.26 + 0.34 * held ** 2), 0.6 + 0.4 * held);
    ctx.globalCompositeOperation = 'source-over';
  };
  return <PaintCanvas width={w} height={h} paintKey={`gathering:${accent.primary}`} prepare={() => glowSprite(accent.primary, accent.glow)} draw={draw} />;
}

export function Technique({ stats, format }: UnwrappedProps) {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const landscape = layout.orientation === 'landscape';
  const { longestStreak, bestDay } = stats.derived;
  const streak = longestStreak.length;
  const village = VILLAGES[useMemo(() => shinobiProfile(stats).home, [stats])];
  const accent = village.colors;
  const Power = TECHNIQUES[village.id];

  // The dash gathers speed up to the leap, then glides on while the night fades.
  const total = width * 0.35 + Math.min(width, height) * 5.4;
  const at = (f: number) => total * interpolate(f, [0, GATHER], [0, 1], { ...clamp, easing: Easing.in(Easing.poly(DASH_POWER)) });
  const speed = at(Math.min(frame + 1, GATHER)) - at(Math.min(frame, GATHER - 1));
  const gliding = Math.max(frame - GATHER, 0);
  const travelled = at(frame) + speed * gliding * (1 - gliding / (3 * LANDING));
  const posts = useMemo(() => dashLanterns(streak).map((share) => share * total), [streak, total]);
  const counted = Math.min(streak, Math.floor(streak * Math.min(travelled / (total * DASH_COUNTED), 1) + 1e-6));

  const story = format === 'story';
  const ground = height * (landscape ? 0.72 : story ? 0.6 : 0.62);
  const runnerX = width * (landscape ? 0.66 : 0.5);
  const runnerSize = 400 * s;
  const leap = interpolate(frame, [GATHER - DASH_LEAP, GATHER + LANDING], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });

  // High enough that the caster stands clear of the words.
  const focus = { x: landscape ? 0.68 : 0.5, y: { landscape: 0.5, story: 0.42, portrait: 0.31, square: 0.19 }[format] };
  const casterSize = (format === 'square' ? 270 : 330) * s;
  const caster = { x: focus.x * width, y: focus.y * height + Math.min(width, height) * 0.46 };
  // From the top of the leap he comes down on the very spot where he gathers his power.
  const landing = Math.min(gliding / LANDING, 1) ** 2;
  const flight = { x: runnerX + (caster.x - runnerX) * landing, y: ground - runnerSize * 0.93 - leap * 210 * s, size: runnerSize + (casterSize - runnerSize) * landing };
  flight.y += (caster.y - casterSize * 0.95 - flight.y) * landing;
  const hits = [
    { age: frame - RELEASE, strength: 46 * s, length: 26 },
    { age: frame - NAME, strength: 14 * s, length: 9 },
  ];
  const held = interpolate(frame, [GATHER, RELEASE], [0, 1], clamp);
  const push = interpolate(frame, [RELEASE, durationInFrames], [1.06, 1.0], clamp);
  const [style, move] = village.technique.split(': ');
  const wordsW = landscape ? width * 0.41 : width * 0.86;
  const label: CSSProperties = { ...clipLine(20 * s), fontFamily: fonts.body, fontWeight: 700, lineHeight: 1.3 };
  const headline: CSSProperties = { ...clipLine(30 * s), fontFamily: fonts.display, lineHeight: 1.14 };
  const streakText = streak === 0 ? 'No streak yet' : `${formatCount(counted)} ${counted === 1 ? 'day' : 'days'}`;
  const streakFinal = streak === 0 ? streakText : `${formatCount(streak)} days`;

  return (
    <AbsoluteFill style={{ opacity: sceneFade(frame, durationInFrames), overflow: 'hidden' }}>
      {frame < GATHER + LANDING && (
        <>
          <AbsoluteFill style={{ transform: `translateY(${Math.sin(frame * 1.24) * Math.min(speed / 20, 5) * s}px) scale(${1 + Math.min(frame / GATHER, 1.2) * 0.07})`, transformOrigin: `${runnerX}px ${ground}px` }}>
            <DashWorld seed={stats.login} travelled={travelled} speed={speed} posts={posts} runnerX={runnerX} ground={ground} accent={accent} />
            {Array.from({ length: GHOSTS + 1 }, (_, i) => GHOSTS - i).map((ghost) => (
              <div
                key={ghost}
                style={{
                  position: 'absolute',
                  left: flight.x - flight.size / 2 - ghost * speed * 0.62,
                  top: flight.y + ghost * leap * 26 * s,
                  opacity: ghost === 0 ? 1 : 0.34 * (1 - ghost / (GHOSTS + 1)),
                  transform: `rotate(${leap * -12 * (1 - landing)}deg)`,
                }}
              >
                <Ninja
                  pose={leap > 0 ? 'leap' : 'run'}
                  size={flight.size}
                  time={(frame - ghost * 1.2) * 0.72}
                  color={ghost === 0 ? colors.sumi : accent.primary}
                  scarf={ghost === 0 ? colors.vermilion : accent.primary}
                  rim={ghost === 0 ? colors.moon : undefined}
                />
              </div>
            ))}
          </AbsoluteFill>
          <Words layout={layout} tall={360 * s} style={{ opacity: interpolate(frame, [GATHER - 2, GATHER + 5], [1, 0], clamp) }}>
            <div style={{ ...riseIn(frame, 4, 14, 24 * s), ...label, fontSize: 40 * s, color: accent.glow }}>{streak === 0 ? 'Every streak starts somewhere' : 'Your longest streak'}</div>
            <div style={{ ...riseIn(frame, 6, 14, 24 * s), ...headline, fontSize: lineSize(streakFinal, wordsW, 190 * s) }}>{streakText}</div>
            <div style={{ ...riseIn(frame, 10, 14, 24 * s), ...label, fontSize: 38 * s, color: colors.creamSoft }}>
              {streak === 0 ? 'The next one begins with a single day' : streak === 1 ? shortDate(longestStreak.start!) : `without a break, ${dateRange(longestStreak.start, longestStreak.end)}`}
            </div>
          </Words>
        </>
      )}

      {frame >= GATHER && frame < RELEASE && (
        <AbsoluteFill style={{ opacity: interpolate(frame, [GATHER, GATHER + LANDING], [0, 1], clamp) }}>
          <AbsoluteFill style={{ transform: `translate(${Math.sin(frame * 2.9) * 4 * s * held}px, ${Math.cos(frame * 3.7) * 3 * s * held}px) scale(${1 + 0.16 * held * held})`, transformOrigin: `${caster.x}px ${caster.y - casterSize * 0.55}px` }}>
            <Gathering x={caster.x} y={caster.y - casterSize * 0.55} frame={frame - GATHER} seed={stats.login} accent={accent} />
            <div style={{ position: 'absolute', left: caster.x - casterSize / 2, top: caster.y - casterSize * 0.95 }}>
              <Ninja pose="focus" size={casterSize} time={frame * 0.35} rim={accent.glow} />
            </div>
          </AbsoluteFill>
          {bestDay && (
            <Words layout={layout} tall={(story ? 430 : 350) * s} pool={0.5}>
              <div style={{ ...riseIn(frame, GATHER + 8, 10, 22 * s), ...headline, fontSize: lineSize(`Then came ${shortDate(bestDay.date)}`, wordsW, 96 * s) }}>Then came {shortDate(bestDay.date)}</div>
            </Words>
          )}
        </AbsoluteFill>
      )}

      {frame >= RELEASE && (
        <>
          <AbsoluteFill style={{ transform: `${shake(hits)} scale(${push})`, transformOrigin: `${focus.x * 100}% ${focus.y * 100}%` }}>
            <Power progress={(frame - RELEASE) / TECHNIQUE_FRAMES} width={width} height={height} seed={stats.login} focus={focus} />
            <div style={{ position: 'absolute', left: caster.x - casterSize / 2, top: caster.y - casterSize * 0.95 }}>
              <Ninja pose="release" size={casterSize} time={frame * 0.6} rim={accent.glow} />
            </div>
          </AbsoluteFill>
          <FocusLines age={frame - RELEASE} x={focus.x} y={focus.y} clear={Math.min(width, height) * 0.4} seed={`${stats.login}:release`} length={18} />
          <Words layout={layout} tall={(story ? 430 : 350) * s} pool={interpolate(frame, [NAME - 6, NAME + 4], [0, 1], clamp)}>
            <div style={{ ...riseIn(frame, NAME - 3, 8, 12 * s), ...label, fontSize: 44 * s, color: accent.glow }}>{style}</div>
            <div style={{ ...slam(frame, NAME, 1.9), ...headline, maxWidth: undefined, fontSize: lineSize(move, wordsW, 124 * s) }}>{move}</div>
            <div style={{ ...riseIn(frame, BEST - 4, 10, 22 * s), marginTop: 18 * s, maxWidth: '100%' }}>
              {bestDay ? (
                <>
                  <div style={{ ...headline, fontSize: 60 * s, color: accent.glow }}>
                    {formatCount(bestDay.count)} {bestDay.count === 1 ? 'contribution' : 'contributions'}
                  </div>
                  <div style={{ ...label, fontSize: 38 * s }}>on {shortDate(bestDay.date)}, your strongest day</div>
                </>
              ) : (
                <div style={{ ...label, whiteSpace: 'normal', fontSize: 40 * s }}>Your power is at rest, and ready</div>
              )}
            </div>
          </Words>
          <Flash age={frame - RELEASE} color="#ffffff" />
        </>
      )}
    </AbsoluteFill>
  );
}
