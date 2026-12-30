import { useMemo, type CSSProperties } from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { duel, leader, type Side } from '../../../lib/battle/duel';
import { FIGHTERS } from '../../../lib/battle/fighters';
import { clipLine } from '../../clipLine';
import { getLayout } from '../../layout';
import { formatCount, riseIn } from '../../motion';
import { displayUrl } from '../../text';
import { Backdrop } from '../../shinobi/components/Backdrop';
import { Flash, InkSplash, shake } from '../../shinobi/components/Impact';
import { Petals } from '../../shinobi/components/Petals';
import { ScrollPaper } from '../../shinobi/components/ScrollPaper';
import { mix } from '../../shinobi/ink';
import { brushOn, inkShadow, lineSize, slam } from '../../shinobi/lettering';
import { ink } from '../../shinobi/theme';
import { Figure } from '../components/Figure';
import { shortNames } from '../names';
import { POSES } from '../poses';
import { RESULT } from '../timing';
import type { BattleProps } from '../types';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const SIDES = ['a', 'b'] as const;
const WINNER = RESULT.winner - RESULT.from;
const ROWS = RESULT.rows - RESULT.from;

const VERDICTS = { even: 'Nothing between them', close: "By a blade's width", clear: 'A clear victory', crushing: 'No contest' } as const;

/** Who won the year, and by what. */
export function Outcome({ a, b, fighters, format, siteUrl }: BattleProps) {
  const frame = useCurrentFrame();
  const { fps, width: w, height: h } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const landscape = layout.orientation === 'landscape';
  const people = { a, b };
  const names = shortNames(a, b);
  const { winner, margin, days } = useMemo(() => duel(a, b), [a, b]);
  const rows = [
    { label: 'Days won', a: days.a, b: days.b },
    { label: 'Contributions', a: a.totals.contributions, b: b.totals.contributions },
    { label: 'Active days', a: a.derived.activeDays, b: b.derived.activeDays },
    { label: 'Longest streak', a: a.derived.longestStreak.length, b: b.derived.longestStreak.length },
    { label: 'Best day', a: a.derived.bestDay?.count ?? 0, b: b.derived.bestDay?.count ?? 0 },
  ];

  const top = layout.safe.top + 78 * s;
  const urlH = 64 * s;
  const room = h - layout.safe.bottom - urlH - top;
  // The fighters stand above the scroll, or either side of it in landscape.
  const paper = landscape
    ? { w: 960 * s, h: room - 60 * s, cx: w / 2, cy: top + room / 2 }
    : { w: w - layout.safe.left - layout.safe.right - 50 * s, h: room * (format === 'square' ? 0.66 : 0.6), cx: w / 2, cy: h - layout.safe.bottom - urlH - (room * (format === 'square' ? 0.66 : 0.6)) / 2 - 16 * s };
  const paperTop = paper.cy - paper.h / 2;
  const size = landscape ? 430 * s : Math.min((paperTop - top) * 0.98, 480 * s);
  const ground = landscape ? h * 0.82 : paperTop - 16 * s;
  const spots: Record<Side, number> = landscape ? { a: w * 0.135, b: w * 0.865 } : { a: w * 0.27, b: w * 0.73 };
  const open = spring({ frame: frame - 2, fps, config: { damping: 15, mass: 0.55, stiffness: 190 } });
  const jolt = shake([{ age: frame - WINNER, strength: 22 * s, length: 12 }]);
  const headline = winner ? `${names[winner]} wins` : 'A draw';
  const inner = paper.w * 0.84;
  const hero = winner ? FIGHTERS[fighters[winner]] : null;
  const cell: CSSProperties = { fontFamily: fonts.display, lineHeight: 1.05 };
  const rowSize = Math.min(62 * s, (paper.h * 0.54) / rows.length / 1.5);
  const url = displayUrl(siteUrl);

  return (
    <AbsoluteFill style={{ backgroundColor: colors.sumi, overflow: 'hidden' }}>
      <AbsoluteFill style={{ transform: jolt }}>
        <Backdrop seed={`${a.login}:${b.login}`} />
        <AbsoluteFill style={{ background: hero ? `radial-gradient(circle at ${(spots[winner!] / w) * 100}% ${((ground - size * 0.5) / h) * 100}%, ${hero.colors.glow}aa 0%, ${hero.colors.cloth}55 32%, ${colors.sumi}99 72%)` : `${colors.sumi}66` }} />
        {SIDES.map((side) => (
          <div key={side} style={{ position: 'absolute', left: spots[side] - size / 2, top: ground - size * 0.94, transform: `scaleX(${side === 'a' ? 1 : -1})`, filter: winner && side !== winner ? 'saturate(0.45) brightness(0.72)' : `drop-shadow(0 0 ${8 * s}px ${FIGHTERS[fighters[side]].colors.glow})` }}>
            <Figure fighter={FIGHTERS[fighters[side]]} pose={!winner ? POSES.stance : side === winner ? POSES.victory : POSES.kneel} size={size} time={frame * 0.3} />
          </div>
        ))}
        <ScrollPaper cx={paper.cx} cy={paper.cy} width={paper.w} height={paper.h} axis="y" open={frame < 2 ? 0 : open} rolled={{ visible: true, spin: 0, scale: 1 }} scale={s} seed={`${a.login}:${b.login}:outcome`}>
          <div style={{ position: 'absolute', inset: `${36 * s}px ${paper.w * 0.08}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: colors.sumi, textAlign: 'center' }}>
            <div style={{ ...slam(frame, WINNER, 2), ...cell, fontSize: Math.min(lineSize(headline, inner, 124 * s), paper.h * 0.19), whiteSpace: 'nowrap', color: hero ? mix(hero.colors.cloth, colors.sumi, 0.2) : colors.sumi }}>{headline}</div>
            <div style={{ ...brushOn(frame, WINNER + 5, 10), fontFamily: fonts.body, fontWeight: 700, fontSize: Math.min(38 * s, paper.h * 0.058), lineHeight: 1.3 }}>
              {VERDICTS[margin]} in {a.year}
            </div>
            <div style={{ width: '100%', marginTop: paper.h * 0.03 }}>
              <div style={{ ...brushOn(frame, 8, 10), display: 'grid', gridTemplateColumns: '1fr 1.25fr 1fr', fontFamily: fonts.body, fontWeight: 700, fontSize: Math.min(34 * s, rowSize * 0.62), borderBottom: `${3 * s}px solid ${colors.sumi}` }}>
                <div style={clipLine(0)}>{names.a}</div>
                <div />
                <div style={clipLine(0)}>{names.b}</div>
              </div>
              {rows.map((row, i) => {
                const ahead = leader(row.a, row.b);
                const at = ROWS + i * RESULT.rowGap;
                const value = (side: Side) => (
                  <div style={{ ...cell, fontSize: rowSize, transform: `scale(${interpolate(frame, [at, at + 3, at + 9], [0.6, ahead === side ? 1.18 : 1, 1], clamp)})` }}>
                    <span style={{ display: 'inline-block', lineHeight: 1, padding: `0 ${14 * s}px`, borderRadius: 4 * s, backgroundColor: ahead === side ? FIGHTERS[fighters[side]].colors.cloth : 'transparent', color: ahead === side ? '#fff3d6' : `${colors.sumi}cc` }}>{formatCount(row[side])}</span>
                  </div>
                );
                return (
                  <div key={row.label} style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr 1fr', alignItems: 'center', padding: `${rowSize * 0.16}px 0`, opacity: interpolate(frame, [at - 2, at + 2], [0, 1], clamp) }}>
                    {value('a')}
                    <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: Math.min(36 * s, rowSize * 0.64), lineHeight: 1.2 }}>{row.label}</div>
                    {value('b')}
                  </div>
                );
              })}
            </div>
          </div>
        </ScrollPaper>
        {hero && <InkSplash age={frame - WINNER} x={paper.cx} y={paperTop + paper.h * 0.2} size={560 * s} color={hero.colors.cloth} seed="outcome" />}
      </AbsoluteFill>
      <Petals seed={`${a.login}:outcome`} count={44} embers={34} gust={frame * 3 * s} />
      <div style={{ ...riseIn(frame, ROWS + 55, 12, 16 * s), position: 'absolute', left: layout.safe.left, right: layout.safe.right, bottom: layout.safe.bottom, textAlign: 'center', whiteSpace: 'nowrap', fontFamily: fonts.display, fontSize: lineSize(url, w * 0.8, 40 * s), lineHeight: 1.1, color: colors.lantern, textShadow: inkShadow(s) }}>{url}</div>
      <Flash age={frame} color="#ffffff" />
      <Flash age={frame - WINNER} color="#fff3cf88" />
    </AbsoluteFill>
  );
}
