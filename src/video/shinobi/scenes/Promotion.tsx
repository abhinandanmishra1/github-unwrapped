import { useMemo, type CSSProperties } from 'react';
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { rankTitleIn, shinobiProfile } from '../../../lib/shinobi/profile';
import { RANKS } from '../../../lib/shinobi/rank';
import { VILLAGES } from '../../../lib/shinobi/villages';
import { clipLine } from '../../clipLine';
import { fitText, getLayout, type Layout, type Rect } from '../../layout';
import { formatCount, rise, riseIn, sceneFade } from '../../motion';
import { sceneStart } from '../../timeline';
import { displayUrl, finaleStats } from '../../text';
import type { UnwrappedProps } from '../../Unwrapped';
import { Crest } from '../components/Crest';
import { Flash, FocusLines, InkSplash, shake } from '../components/Impact';
import { PaintCanvas } from '../components/PaintCanvas';
import { Petals } from '../components/Petals';
import { RankLadder } from '../components/RankLadder';
import { ScrollPaper } from '../components/ScrollPaper';
import { CUES } from '../cues';
import { tint, type Ctx } from '../ink';
import { ladderRankAt } from '../ladder';
import { brushOn, inkShadow, lineSize, slam } from '../lettering';
import { ink } from '../theme';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const START = sceneStart('promotion');
const TICKS = CUES.rankClimb.map((cue) => cue - START);
const STAMP = CUES.rankStamp - START;

/** The ladder stands beside the scroll, or above it in the one format tall enough for both. */
function areas(layout: Layout, stacked: boolean): { ladder: Rect; scroll: Rect } {
  const { width, height, safe, scale: s, orientation } = layout;
  const top = safe.top + 84 * s;
  const w = width - safe.left - safe.right;
  const h = height - safe.bottom - top - 66 * s;
  if (stacked) {
    const scrollH = Math.min(h * 0.5, 610 * s);
    const ladderH = h - scrollH - 46 * s;
    const ladderW = 780 * s;
    return {
      ladder: { x: Math.round((width - ladderW) / 2), y: Math.round(top), w: ladderW, h: Math.round(ladderH) },
      scroll: { x: safe.left + 26 * s, y: height - safe.bottom - 66 * s - scrollH, w: w - 52 * s, h: scrollH },
    };
  }
  const landscape = orientation === 'landscape';
  const ladderW = Math.round(w * (landscape ? 0.36 : 0.37));
  const gap = (landscape ? 90 : 42) * s;
  return {
    ladder: { x: safe.left, y: Math.round(top), w: ladderW, h: Math.round(h) },
    scroll: { x: safe.left + ladderW + gap, y: top + 24 * s, w: w - ladderW - gap - 20 * s, h: h - (landscape ? 68 : 30) * s },
  };
}

/** Light pouring from the rung that was won. */
function Glory({ x, y, age, colors: accent }: { x: number; y: number; age: number; colors: { primary: string; glow: string } }) {
  const { width: w, height: h } = useVideoConfig();
  if (age < 0) return null;
  const draw = (ctx: Ctx) => {
    const far = Math.hypot(w, h);
    const strength = interpolate(age, [0, 4, 30], [0, 0.75, 0.42], clamp);
    ctx.globalCompositeOperation = 'lighter';
    const wash = ctx.createRadialGradient(x, y, 0, x, y, far * 0.75);
    wash.addColorStop(0, tint(accent.glow, strength));
    wash.addColorStop(0.45, tint(accent.primary, strength * 0.4));
    wash.addColorStop(1, tint(accent.primary, 0));
    ctx.fillStyle = wash;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + age * 0.005;
      const half = 0.05 + 0.045 * Math.sin(i * 2.3 + 1);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a - half) * far, y + Math.sin(a - half) * far);
      ctx.lineTo(x + Math.cos(a + half) * far, y + Math.sin(a + half) * far);
      ctx.fill();
    }
  };
  return <PaintCanvas width={w} height={h} paintKey="glory" prepare={() => null} draw={draw} />;
}

export function Promotion({ stats, format, siteUrl }: UnwrappedProps) {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const stacked = format === 'story';
  /** A tall sheet beside the ladder, with its stats two by two. */
  const narrow = format === 'square' || format === 'portrait';
  const profile = useMemo(() => shinobiProfile(stats), [stats]);
  const { ladder, scroll } = areas(layout, stacked);
  const village = VILLAGES[profile.home];
  const accent = village.colors;
  const final = RANKS.findIndex(({ id }) => id === profile.rank);
  const titles = RANKS.map((rank) => rankTitleIn(profile.home, rank));
  const held = RANKS.findIndex(({ id }) => id === ladderRankAt(frame, profile.rank, STAMP));

  const age = frame - STAMP;
  // The higher the rank, the harder it lands.
  const weight = 0.6 + 0.4 * (final / (RANKS.length - 1));
  const jolt = shake([
    ...TICKS.map((tick) => ({ age: frame - tick, strength: 4 * s, length: 5 })),
    { age, strength: 40 * weight * s, length: 20 },
  ]);
  const pitch = (ladder.h * 0.87) / RANKS.length;
  const seal = { x: ladder.x + ladder.w - pitch * 0.44, y: ladder.y + ladder.h - pitch * (final + 0.31) };

  const open = spring({ frame: frame - STAMP - 3, fps, config: { damping: 15, mass: 0.55, stiffness: 190 } });
  const wordsW = scroll.w * 0.84;
  const counting = interpolate(frame, [TICKS[0], STAMP - 2], [0, 1], { ...clamp, easing: Easing.in(Easing.quad) });
  const items = finaleStats(stats).slice(0, 4);
  const filled = profile.next ? profile.next.progress * rise(frame, STAMP + 18, 22) : rise(frame, STAMP + 18, 22);
  const line: CSSProperties = { ...clipLine(8 * s), fontFamily: fonts.body, fontWeight: 700, lineHeight: 1.25 };
  const appear = (delay: number) => brushOn(frame, STAMP + delay, 12);
  const crest = (narrow ? 84 : 104) * s;
  const titleSize = lineSize(profile.rankTitle, wordsW, (stacked ? 128 : narrow ? 112 : 150) * s);
  const name = fitText(stats.name || stats.login, 30);
  const intro = narrow ? `Your rank in ${stats.year}` : `${name}, your rank in ${stats.year}`;
  const url = displayUrl(siteUrl);

  return (
    <AbsoluteFill style={{ opacity: sceneFade(frame, durationInFrames, { fadeOut: false }) }}>
      <AbsoluteFill style={{ backgroundColor: colors.sumi, opacity: 0.45 }} />
      <AbsoluteFill style={{ transform: jolt }}>
        <Glory x={ladder.x + ladder.w / 2} y={seal.y} age={age} colors={accent} />
        <RankLadder rect={ladder} titles={titles} final={final} frame={frame} ticks={TICKS} stamp={STAMP} accent={accent} scale={s} />

        {age < 6 && (
          <div
            style={{
              position: 'absolute',
              left: scroll.x,
              top: scroll.y,
              width: scroll.w,
              height: scroll.h,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              color: colors.cream,
              textShadow: inkShadow(s),
              opacity: interpolate(age, [0, 4], [1, 0], clamp),
            }}
          >
            <div style={{ ...riseIn(frame, 0, 10, 20 * s), ...line, fontSize: 44 * s, color: accent.glow }}>Power score</div>
            <div style={{ fontFamily: fonts.display, fontSize: lineSize(formatCount(profile.score), wordsW, 200 * s), lineHeight: 1.1 }}>{formatCount(profile.score * counting)}</div>
            <div style={{ ...line, fontSize: 44 * s, color: colors.creamSoft }}>{titles[held]}</div>
          </div>
        )}

        <ScrollPaper
          cx={scroll.x + scroll.w / 2}
          cy={scroll.y + scroll.h / 2}
          width={scroll.w}
          height={scroll.h}
          axis={stacked || narrow ? 'y' : 'x'}
          open={age < 3 ? 0 : open}
          rolled={{ visible: age >= 3, spin: 0, scale: 1 }}
          scale={s}
          seed={`${stats.login}:promotion`}
        >
          <div style={{ position: 'absolute', inset: `${34 * s}px ${scroll.w * 0.08}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', color: colors.sumi }}>
            {narrow && <div style={{ ...line, ...appear(4), fontSize: lineSize(name, wordsW, 42 * s) }}>{name}</div>}
            <div style={{ ...line, ...appear(6), fontSize: lineSize(intro, wordsW, 36 * s) }}>{intro}</div>
            <div style={{ ...slam(frame, STAMP + 8, 1.8), fontFamily: fonts.display, fontSize: titleSize, lineHeight: 1.12, whiteSpace: 'nowrap' }}>{profile.rankTitle}</div>
            <div style={{ ...appear(12), display: 'flex', alignItems: 'center', gap: 16 * s, marginTop: (narrow ? 10 : 6) * s }}>
              <Crest village={profile.home} size={crest * 0.74} tone="seal" />
              <div style={{ ...line, fontFamily: fonts.display, fontWeight: 400, fontSize: 42 * s }}>{profile.mainLanguage ?? `${village.element} style`}</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: narrow ? '1fr 1fr' : '1fr 1fr 1fr 1fr', gap: `${14 * s}px ${10 * s}px`, width: '100%', marginTop: (narrow ? 26 : 24) * s }}>
              {items.map(({ value, label }, i) => (
                <div key={label} style={{ ...appear(14 + i * 3), minWidth: 0 }}>
                  <div style={{ fontFamily: fonts.display, fontSize: lineSize(value, (wordsW / (narrow ? 2 : 4)) * 0.9, 62 * s), lineHeight: 1.1 }}>{value}</div>
                  <div style={{ ...line, fontSize: (stacked ? 25 : 28) * s }}>{label}</div>
                </div>
              ))}
            </div>
            <div style={{ ...appear(20), width: '100%', marginTop: (narrow ? 30 : 26) * s }}>
              <div style={{ position: 'relative', height: 22 * s, borderRadius: 5 * s, backgroundColor: `${colors.sumi}30`, border: `${2.5 * s}px solid ${colors.sumi}`, overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: 0, width: `${filled * 100}%`, background: `linear-gradient(90deg, #8e1410, ${colors.vermilion})` }} />
              </div>
              <div style={{ ...line, whiteSpace: narrow ? 'normal' : 'nowrap', fontSize: 32 * s, marginTop: 10 * s }}>
                Power {formatCount(profile.score)}
                {profile.next ? ` · ${formatCount(profile.next.remaining)} more to ${profile.next.title}` : ' · the highest rank there is'}
              </div>
            </div>
          </div>
        </ScrollPaper>
        <InkSplash age={age} x={seal.x} y={seal.y} size={620 * weight * s} color={colors.vermilion} seed={`${stats.login}:promotion`} />
      </AbsoluteFill>
      <Petals seed={`${stats.login}:promotion`} count={46} embers={40} gust={interpolate(age, [0, 40], [0, 500 * s], { ...clamp, easing: Easing.out(Easing.cubic) })} />
      <FocusLines age={age} x={(ladder.x + ladder.w / 2) / width} y={seal.y / height} clear={Math.min(width, height) * 0.34} seed={`${stats.login}:rank`} length={16} />
      <div
        style={{
          ...riseIn(frame, STAMP + 24, 14, 16 * s),
          position: 'absolute',
          left: layout.safe.left,
          right: layout.safe.right,
          bottom: layout.safe.bottom,
          textAlign: 'center',
          whiteSpace: 'nowrap',
          fontFamily: fonts.display,
          fontSize: lineSize(url, width * 0.8, 40 * s),
          lineHeight: 1.1,
          color: accent.glow,
          textShadow: inkShadow(s),
        }}
      >
        {url}
      </div>
      <Flash age={age} color={accent.glow} />
    </AbsoluteFill>
  );
}
