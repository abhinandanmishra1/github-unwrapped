import { useMemo } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { clipLine } from '../../clipLine';
import { getLayout, splitStage, type Rect } from '../../layout';
import { countLabel, MONTHS } from '../../text';
import { formatCount, rise, riseIn, sceneFade } from '../../motion';
import type { UnwrappedProps } from '../../Unwrapped';
import { FocusLines, shake } from '../components/Impact';
import { Ninja } from '../components/Ninja';
import { PaintCanvas } from '../components/PaintCanvas';
import { Petals } from '../components/Petals';
import { drawLanterns, paintMountain, type Mountain } from '../components/mountain';
import { lanternPath, trailPoints } from '../geometry';
import { inkShadow, lineSize } from '../lettering';
import { CLIMB } from '../timing';
import { ink } from '../theme';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** The scene starts on a beat; the climb takes ten beats of 15 frames and lands on another. */
const { start: CLIMB_START, end: SUMMIT } = CLIMB;
/** Trail samples: enough for a smooth runner. */
const STEPS = 600;

/** The part of the visual the trail winds through; the shrine stands above it. */
function trailRect(visual: Rect): Rect {
  const crown = visual.h * 0.2;
  return { x: visual.x + visual.w * 0.03, y: visual.y + crown, w: visual.w * 0.94, h: visual.h - crown };
}

export function TrainingPath({ stats, format }: UnwrappedProps) {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const landscape = layout.orientation === 'landscape';
  const { visual, text } = splitStage(layout);

  const { rect, lanterns, trail, signs } = useMemo(() => {
    const rect = trailRect(visual);
    const lanterns = lanternPath(stats.days, rect, stats.login);
    const trail = trailPoints(rect, stats.login, STEPS);
    // A signpost for the first day of each quarter, on whichever side has room.
    const signs = [0, 3, 6, 9].map((month) => {
      const { x, y } = lanterns[lanterns.findIndex((lantern) => lantern.month === month)];
      return { month, x, y, left: x > rect.x + rect.w / 2 };
    });
    return { rect, lanterns, trail, signs };
    // `visual` follows from the format.
  }, [stats.days, stats.login, format]);

  const progress = interpolate(frame, [CLIMB_START, SUMMIT], [0, 1], { ...clamp, easing: Easing.inOut(Easing.sin) });
  const total = stats.totals.contributions;
  const quiet = total === 0;
  const totalText = formatCount(total);
  const counterSize = Math.min(lineSize(totalText, text.w, 210 * s), (text.h - 130 * s) / 1.16);
  const arrived = frame - SUMMIT;
  const jolt = shake([{ age: arrived, strength: quiet ? 0 : 14 * s, length: 10 }]);
  const landed = interpolate(arrived, [-3, 0, 8], [1, 1.1, 1], clamp);

  const runner = trail[Math.min(STEPS - 1, Math.round(progress * (STEPS - 1)))];
  const runnerSize = (landscape ? 150 : 165) * s * (1 - 0.35 * progress);
  const facing = Math.cos(runner.angle) >= 0 ? 1 : -1;
  const line = (index: number) => riseIn(frame, 8 + index * 5, 18, 26 * s);

  return (
    <AbsoluteFill style={{ opacity: sceneFade(frame, durationInFrames) }}>
      <AbsoluteFill style={{ transform: `translateY(${(1 - rise(frame, 0, 40)) * 90 * s}px) ${jolt}` }}>
        <PaintCanvas<Mountain>
          width={width}
          height={height}
          paintKey={`mountain:${stats.login}:${format}`}
          prepare={() => paintMountain(width, height, { rect, trail, clearFrom: height - layout.safe.bottom, seed: stats.login })}
          draw={(ctx, mountain) => {
            ctx.drawImage(mountain.canvas, 0, -mountain.bleed);
            drawLanterns(ctx, mountain, lanterns, { progress, frame, summit: quiet ? 0 : interpolate(arrived, [-2, 6], [0, 1], clamp) });
          }}
        />
        {signs.map(({ month, x, y, left }) => (
          <div
            key={month}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              fontFamily: fonts.body,
              fontWeight: 700,
              fontSize: 32 * s,
              lineHeight: 1,
              color: colors.cream,
              textShadow: inkShadow(s),
              opacity: interpolate(progress * 365, [month * 30.4 - 2, month * 30.4 + 8], [0, 1], clamp),
              transform: `translate(${left ? `calc(-100% - ${24 * s}px)` : `${(month === 0 ? 76 : 24) * s}px`}, ${-74 * s}px)`,
            }}
          >
            {MONTHS[month]}
          </div>
        ))}
        <div
          style={{
            position: 'absolute',
            left: runner.x - runnerSize / 2,
            top: runner.y - runnerSize * 0.93,
            transform: `scaleX(${facing})`,
            opacity: interpolate(arrived, [2, 8], [1, 0], clamp),
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: -runnerSize * 0.35,
              background: `radial-gradient(circle, ${colors.lantern}77 0%, ${colors.lantern}2b 38%, transparent 68%)`,
            }}
          />
          <div style={{ position: 'relative' }}>
            <Ninja pose="run" size={runnerSize} time={frame * 0.62} rim={colors.cream} />
          </div>
        </div>
      </AbsoluteFill>
      <Petals seed={`${stats.login}:path`} count={30} embers={quiet ? 0 : 26} />
      {!quiet && (
        <FocusLines age={arrived} x={(rect.x + rect.w / 2) / width} y={visual.y / height} clear={Math.min(width, height) * 0.6} seed={stats.login} color={`${colors.moon}66`} length={9} />
      )}

      {landscape && (
        <AbsoluteFill
          style={{ background: `radial-gradient(ellipse ${text.w * 0.9}px ${text.h * 0.5}px at ${text.x + text.w * 0.4}px ${text.y + text.h / 2}px, ${colors.sumi}d9 0%, ${colors.sumi}99 45%, transparent 100%)` }}
        />
      )}
      <div
        style={{
          position: 'absolute',
          left: text.x,
          top: text.y,
          width: text.w,
          height: text.h,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: landscape ? 'flex-start' : 'center',
          textAlign: landscape ? 'left' : 'center',
        }}
      >
        <div
          style={{
            ...line(0),
            ...clipLine(30 * s),
            transform: `scale(${quiet ? 1 : landed})`,
            transformOrigin: landscape ? '0% 60%' : '50% 60%',
            fontFamily: fonts.display,
            fontSize: counterSize,
            lineHeight: 1.16,
            color: colors.cream,
            textShadow: inkShadow(s),
          }}
        >
          {formatCount(total * progress)}
        </div>
        <div style={{ ...line(1), fontFamily: fonts.display, fontSize: 48 * s, lineHeight: 1.2, color: colors.cream, textShadow: inkShadow(s) }}>
          {countLabel(total, 'contribution').replace(/^\S+ /, '')} in {stats.year}
        </div>
        <div style={{ ...line(2), fontFamily: fonts.body, fontWeight: 700, fontSize: 34 * s, lineHeight: 1.3, marginTop: 12 * s, color: colors.creamSoft, textShadow: inkShadow(s) }}>
          {quiet ? 'The path is ready and the lanterns are waiting' : 'A lantern for every day, brighter when you did more'}
        </div>
      </div>
    </AbsoluteFill>
  );
}
