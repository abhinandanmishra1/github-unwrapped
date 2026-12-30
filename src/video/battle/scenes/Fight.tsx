import { useMemo, type CSSProperties } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { duel, type Side } from '../../../lib/battle/duel';
import { FIGHTERS } from '../../../lib/battle/fighters';
import { getLayout } from '../../layout';
import { countLabel, MONTHS } from '../../text';
import { Backdrop } from '../../shinobi/components/Backdrop';
import { Flash, FocusLines, shake } from '../../shinobi/components/Impact';
import { inkShadow, lineSize, slam } from '../../shinobi/lettering';
import { ink } from '../../shinobi/theme';
import { Figure } from '../components/Figure';
import { HealthBar } from '../components/HealthBar';
import { Seasons } from '../components/Seasons';
import { Strike } from '../components/Strike';
import { choreograph, moveAt } from '../moves';
import { shortNames } from '../names';
import { blows, isStandoff, ROUNDS } from '../timing';
import type { BattleProps } from '../types';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const SIDES = ['a', 'b'] as const;
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const GHOSTS = 3;

/** The ground line as a fraction of the height, leaving room for the score beneath. */
const GROUND = { story: 0.63, portrait: 0.67, square: 0.69, landscape: 0.73 } as const;

/** Twelve rounds, one for each month: every blow is a month of days won and lost. */
export function Fight({ a, b, fighters, format }: BattleProps) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const people = { a, b };
  const names = shortNames(a, b);
  const { rounds, parts } = useMemo(() => {
    const { rounds } = duel(a, b);
    return { rounds, parts: rounds.map((round) => ({ a: choreograph(round, 'a'), b: choreograph(round, 'b') })) };
  }, [a, b]);

  const index = Math.min(Math.floor(frame / ROUNDS.length), rounds.length - 1);
  const f = frame - index * ROUNDS.length;
  const round = rounds[index];
  const standoff = isStandoff(round);
  const hits = standoff ? [] : blows(round);
  const decisive = hits[hits.length - 1];
  const latest = [...hits].reverse().find(({ at }) => f >= at);

  const ground = height * GROUND[format];
  const top = layout.safe.top + 68 * s;
  const hudH = 104 * s;
  const size = Math.min(width * 0.56, (ground - top - hudH) * 0.86, 640 * s);
  const mark = Math.min(width * 0.27, 520 * s);
  const contact = size * 0.36;
  const middle = width / 2;

  // Health falls with the blow that decides the month; the pale trail follows.
  const before = index === 0 ? { a: 1, b: 1 } : rounds[index - 1].health;
  const fallAt = decisive?.at ?? 20;
  const healthOf = (side: Side, delay: number, length: number) => interpolate(f, [fallAt + delay, fallAt + delay + length], [before[side], round.health[side]], clamp);

  const jolt = shake(
    hits.map(({ at, kind }) => ({ age: f - at, strength: { clash: 9, hit: 18, ultimate: 40 }[kind] * s, length: kind === 'ultimate' ? 16 : 9 })),
  );
  // The camera leans in on every exchange.
  const close = interpolate(f, [0, 8, 28, ROUNDS.length], [0, 1, 1, 0], clamp);
  const ultimate = decisive?.kind === 'ultimate' && round.winner ? round.winner : null;
  const hush = ultimate ? interpolate(f, [4, 12, 20, 24], [0, 0.55, 0.55, 0], clamp) : 0;

  const figures = SIDES.map((side) => {
    const move = moveAt(parts[index][side], f);
    const toward = side === 'a' ? 1 : -1;
    const at = (x: number) => middle - toward * (mark + (contact - mark) * x);
    return { side, move, toward, at, x: at(move.x), y: ground - move.y * size * 0.85 };
  });
  const strikeX = latest?.kind === 'clash' ? middle : latest && round.winner ? figures.find(({ side }) => side !== round.winner)!.at(0.55) : middle;
  const strikeY = ground - size * 0.52;
  const striker = round.winner ?? 'a';

  const month = LONG_MONTHS[index];
  const score = (side: Side) => Math.round(interpolate(f, [4, Math.max(fallAt, 8)], [0, round.days[side]], clamp));
  const label: CSSProperties = { fontFamily: fonts.body, fontWeight: 700, lineHeight: 1.25, whiteSpace: 'nowrap', textShadow: inkShadow(s) };
  const verdict = standoff ? 'No contributions: they circle each other' : !round.winner ? 'Dead even' : round.days.a === round.days.b ? `Level on days, ${names[round.winner]} on contributions` : round.margin === 'crushing' ? `${names[round.winner]} dominates` : round.margin === 'close' ? `${names[round.winner]}, by a blade's width` : `${names[round.winner]} takes it`;
  const story = format === 'story';
  const numberSize = (format === 'landscape' ? 120 : story ? 190 : 128) * s;

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: colors.sumi }}>
      <AbsoluteFill style={{ transform: `${jolt} scale(${1.03 + close * 0.045})`, transformOrigin: `50% ${GROUND[format] * 88}%` }}>
        <Backdrop seed={`${a.login}:${b.login}`} />
        {/* Each side of the sky takes its fighter's colour */}
        <AbsoluteFill style={{ background: `linear-gradient(90deg, ${FIGHTERS[fighters.a].colors.cloth}99, transparent 42%, transparent 58%, ${FIGHTERS[fighters.b].colors.cloth}99)` }} />
        <Seasons month={index} seed={a.login} gust={frame * 2 * s} />
        <div style={{ position: 'absolute', left: -60 * s, right: -60 * s, top: ground, bottom: -60 * s, background: `linear-gradient(180deg, #2b2432 0, ${colors.sumi} ${90 * s}px)`, borderTop: `${5 * s}px solid ${colors.moon}` }} />
        {hush > 0 && <AbsoluteFill style={{ backgroundColor: '#04050b', opacity: hush }} />}

        {figures.map(({ side, move, toward, at, x, y }) => (
          <div key={side}>
            {Math.abs(move.speed) > 0.05 &&
              Array.from({ length: GHOSTS }, (_, i) => GHOSTS - i).map((ghost) => (
                <div key={ghost} style={{ position: 'absolute', left: at(move.x - move.speed * ghost * 0.55) - size / 2, top: y - size * 0.94, opacity: 0.3 / ghost, transform: `scaleX(${toward})` }}>
                  <Figure fighter={FIGHTERS[fighters[side]]} pose={move.pose} size={size} time={frame * 0.42} weaponScale={move.weapon} flat="brightness(1.7) saturate(1.5)" />
                </div>
              ))}
            <div style={{ position: 'absolute', left: x - size / 2, top: y - size * 0.94, transform: `scaleX(${toward}) rotate(${-move.turn}deg)`, transformOrigin: '47% 62%', filter: `drop-shadow(0 0 ${3 * s}px ${FIGHTERS[fighters[side]].colors.glow})` }}>
              <Figure fighter={FIGHTERS[fighters[side]]} pose={move.pose} size={size} time={frame * 0.42 + (side === 'a' ? 0 : 2)} weaponScale={move.weapon} />
            </div>
          </div>
        ))}
        {latest && <Strike age={f - latest.at} x={strikeX} y={strikeY} size={size} facing={striker === 'a' ? 1 : -1} color={FIGHTERS[fighters[striker]].colors.glow} kind={latest.kind} seed={`${index}:${latest.at}`} />}
      </AbsoluteFill>
      {ultimate && <FocusLines age={f - decisive!.at} x={0.5} y={GROUND[format] - 0.12} clear={Math.min(width, height) * 0.3} seed={`round:${index}`} length={12} />}
      <Flash age={(f - (latest?.at ?? 99)) * (latest?.kind === 'ultimate' ? 1 : 2.2)} color={latest?.kind === 'ultimate' ? '#ffffff' : '#ffffff55'} />

      {/* Along the top: who is fighting, and what they have left */}
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${colors.sumi}cc, transparent ${top + hudH * 1.5}px)` }} />
      <div style={{ position: 'absolute', left: layout.safe.left, right: layout.safe.right, top, display: 'flex', justifyContent: 'space-between' }}>
        {SIDES.map((side) => (
          <HealthBar key={side} stats={people[side]} fighter={FIGHTERS[fighters[side]]} health={healthOf(side, 0, 4)} trail={healthOf(side, 6, 10)} mirrored={side === 'b'} width={(width - layout.safe.left - layout.safe.right) / 2 - 16 * s} scale={s} />
        ))}
      </div>
      {ultimate && f >= decisive!.at - 4 && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: top + hudH + 26 * s, textAlign: 'center', ...slam(f, decisive!.at, 2.4) }}>
          <span style={{ fontFamily: fonts.display, fontSize: lineSize(`${FIGHTERS[fighters[ultimate]].ultimate}!`, width * 0.84, 92 * s), lineHeight: 1.1, color: FIGHTERS[fighters[ultimate]].colors.glow, textShadow: inkShadow(s * 1.4) }}>
            {FIGHTERS[fighters[ultimate]].ultimate}!
          </span>
        </div>
      )}

      {/* Beneath: the month, and the days each side won in it */}
      <div style={{ position: 'absolute', left: layout.safe.left, right: layout.safe.right, top: ground + 14 * s, bottom: layout.safe.bottom, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: colors.cream }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 34 * s }}>
          <div style={{ width: numberSize * 1.35, textAlign: 'right', fontFamily: fonts.display, fontSize: numberSize, lineHeight: 1, color: FIGHTERS[fighters.a].colors.glow, textShadow: inkShadow(s) }}>{score('a')}</div>
          <div style={{ width: (story ? 330 : 300) * s, textAlign: 'center', transform: `scale(${interpolate(f, [0, 3, 8], [1.22, 1.05, 1], clamp)})` }}>
            <div style={{ fontFamily: fonts.display, fontSize: lineSize(month, (story ? 330 : 300) * s, 76 * s), lineHeight: 1.15, textShadow: inkShadow(s) }}>{month}</div>
            <div style={{ ...label, fontSize: 32 * s, color: colors.creamSoft }}>days won</div>
          </div>
          <div style={{ width: numberSize * 1.35, textAlign: 'left', fontFamily: fonts.display, fontSize: numberSize, lineHeight: 1, color: FIGHTERS[fighters.b].colors.glow, textShadow: inkShadow(s) }}>{score('b')}</div>
        </div>
        <div style={{ ...label, marginTop: 8 * s, fontSize: 40 * s, opacity: standoff ? 1 : interpolate(f, [fallAt, fallAt + 4], [0, 1], clamp) }}>{verdict}</div>
        {story && (
          <div style={{ ...label, fontSize: 32 * s, color: colors.creamSoft }}>
            {countLabel(round.contributions.a, 'contribution')} against {round.contributions.b.toLocaleString('en-US')}
          </div>
        )}
        <div style={{ display: 'flex', gap: 9 * s, marginTop: (story ? 26 : 12) * s }}>
          {rounds.map(({ winner }, i) => {
            const past = i < index || (i === index && f >= fallAt);
            const color = !past ? '#4b566b' : winner ? FIGHTERS[fighters[winner]].colors.glow : colors.creamSoft;
            return <div key={MONTHS[i]} style={{ width: 24 * s, height: 11 * s, borderRadius: 2 * s, backgroundColor: color, transform: i === index ? 'scaleY(1.6)' : undefined }} />;
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
}
