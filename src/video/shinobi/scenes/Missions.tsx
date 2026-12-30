import { useMemo } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { missionGrade } from '../../../lib/shinobi/rank';
import { getLayout, type Rect } from '../../layout';
import { rise, riseIn, sceneFade } from '../../motion';
import { sceneStart } from '../../timeline';
import type { UnwrappedProps } from '../../Unwrapped';
import { Flash, FocusLines, InkSplash, shake } from '../components/Impact';
import { drawBoardLantern, paintMissionBoard } from '../components/missionBoard';
import { GRADE_INK, MissionSlip, SlipFrame } from '../components/MissionSlip';
import { PaintCanvas } from '../components/PaintCanvas';
import { Petals } from '../components/Petals';
import { Stamp } from '../components/Stamp';
import { CUES } from '../cues';
import { inkShadow, lineSize, slam } from '../lettering';
import { ink } from '../theme';
import { stampedMissions } from '../timing';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const START = sceneStart('missions');
const STAMPS = CUES.missionStamps.map((cue) => cue - START);
const FIRST_SLIP = 5;
const SLIP_GAP = 4;
/** The board is only as big as its missions need. */
const MAX_SLIP = { w: 350, h: 250 };
const TILTS = [-7, 6, -5, 8, -6];

/** Slots on the board: rows from the top down, or hanging columns from the right to the left. */
function slots(board: Rect, count: number, vertical: boolean, scale: number): Rect[] {
  const pad = 40 * scale;
  const inner = { x: board.x + pad, y: board.y + pad * 1.5, w: board.w - pad * 2, h: board.h - pad * 2.2 };
  if (vertical) {
    const gap = 26 * scale;
    const w = Math.min((inner.w - gap * (count - 1)) / count, MAX_SLIP.w * scale);
    const left = inner.x + (inner.w - (w * count + gap * (count - 1))) / 2;
    return Array.from({ length: count }, (_, i) => ({ x: left + (count - 1 - i) * (w + gap), y: inner.y, w, h: inner.h }));
  }
  const gap = Math.min(34 * scale, inner.h * 0.035);
  const h = Math.min((inner.h - gap * (count - 1)) / count, MAX_SLIP.h * scale);
  const top = inner.y + (inner.h - (h * count + gap * (count - 1))) / 2;
  return Array.from({ length: count }, (_, i) => ({ x: inner.x, y: top + i * (h + gap), w: inner.w, h }));
}

export function Missions({ stats, format }: UnwrappedProps) {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const vertical = layout.orientation === 'landscape';

  const { board, missions } = useMemo(() => {
    const top = layout.safe.top + 262 * s;
    // Top repo first: it hangs highest (or furthest right) and is stamped last.
    const stamped = stampedMissions(stats.repos);
    const held = Math.max(stamped.length, 1);
    const room = { w: width - layout.safe.left - layout.safe.right, h: height - layout.safe.bottom - top };
    const w = vertical ? Math.min(room.w, (held * (MAX_SLIP.w + 26) + 230) * s) : room.w;
    const h = vertical ? room.h : Math.min(room.h, (held * (MAX_SLIP.h + 34) + 90) * s);
    const board: Rect = { x: (width - w) / 2, y: top + (vertical ? 0 : (room.h - h) * 0.3), w, h };
    const rects = slots(board, held, vertical, s);
    const missions = stamped.map(({ repo, stamp }, i) => ({ repo, rect: rects[i], stamp: stamp - START, enter: FIRST_SLIP + (stamped.length - 1 - i) * SLIP_GAP }));
    return { board, missions };
    // The layout follows from the format.
  }, [stats.repos, format]);

  const empty = missions.length === 0;
  const blank = slots(board, 1, vertical, s)[0];
  // Every drum hit moves the picture, whether or not a mission is stamped on it.
  const jolt = shake(
    STAMPS.map((stamp, i) => {
      const mission = missions.find((candidate) => candidate.stamp === stamp);
      const big = mission && missionGrade(mission.repo.contributions) === 'S';
      return { age: frame - stamp, strength: (mission || (empty && i === 1) ? (big ? 24 : 12) : 4) * s, length: big ? 13 : 8 };
    }),
  );
  const title = empty ? 'The mission board' : missions.length === 1 ? 'Your mission, complete' : 'Your missions, complete';
  const settle = rise(frame, 0, 18);
  const sealOf = ({ rect }: { rect: Rect }) =>
    vertical ? { x: rect.x + rect.w / 2, y: rect.y + rect.h * 0.76 } : { x: rect.x + rect.w - 26 * s - rect.h * 0.46, y: rect.y + rect.h / 2 };
  const secret = empty && stats.totals.contributions > 0;

  return (
    <AbsoluteFill style={{ opacity: sceneFade(frame, durationInFrames) }}>
      <AbsoluteFill style={{ backgroundColor: colors.sumi, opacity: 0.38 }} />
      <AbsoluteFill style={{ transform: `${jolt} scale(${1.045 - 0.045 * settle + frame * 0.00006})` }}>
        <PaintCanvas
          width={width}
          height={height}
          paintKey={`mission-board:${stats.login}`}
          prepare={() => paintMissionBoard(width, height, board, s, stats.login)}
          draw={(ctx, { canvas, glow }) => {
            ctx.drawImage(canvas, 0, 0);
            const size = 74 * s;
            for (const x of [board.x - 12 * s, board.x + board.w + 12 * s]) drawBoardLantern(ctx, glow, x, board.y + 8 * s, size, frame);
          }}
        />
        {missions.map(({ repo, rect, stamp, enter }, i) => (
          <MissionSlip key={repo.nameWithOwner} repo={repo} login={stats.login} rect={rect} vertical={vertical} frame={frame} enter={enter} stamp={stamp} tilt={TILTS[i]} scale={s} />
        ))}
        {empty && (
          <SlipFrame rect={blank} vertical={vertical} open={rise(frame, FIRST_SLIP, 14)} pinned={interpolate(frame, [0, FIRST_SLIP], [0, 1], clamp)} scale={s}>
            <div style={{ position: 'absolute', inset: `0 ${30 * s}px 0 ${44 * s}px`, display: 'flex', flexDirection: vertical ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: 28 * s, color: colors.sumi, textAlign: vertical ? 'center' : 'left' }}>
              <div style={{ flex: vertical ? undefined : 1 }}>
                <div style={{ fontFamily: fonts.display, fontSize: (vertical ? 50 : 54) * s, lineHeight: 1.12 }}>{secret ? 'Secret missions' : 'First mission'}</div>
                <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 32 * s, lineHeight: 1.3, marginTop: 10 * s }}>
                  {secret ? 'No public commits to show' : 'Waiting for you'}
                </div>
              </div>
              <div style={{ ...slam(frame, STAMPS[1], 3), rotate: '-6deg' }}>
                <Stamp mark="忍" brush square size={(vertical ? 210 : 170) * s} color={colors.vermilion} seed="open-mission" />
              </div>
            </div>
          </SlipFrame>
        )}
        {missions.map((mission) => {
          const grade = missionGrade(mission.repo.contributions);
          const { x, y } = sealOf(mission);
          const top = grade === 'S';
          return <InkSplash key={mission.repo.nameWithOwner} age={frame - mission.stamp} x={x} y={y} size={(top ? 460 : 260) * s} color={top ? '#ffc247' : GRADE_INK[grade].color} seed={mission.repo.nameWithOwner} />;
        })}
      </AbsoluteFill>
      <Petals seed={`${stats.login}:board`} count={20} embers={22} />
      {missions
        .filter(({ repo }) => missionGrade(repo.contributions) === 'S')
        .map((mission) => {
          const { x, y } = sealOf(mission);
          return (
            <div key={mission.repo.nameWithOwner}>
              <FocusLines age={frame - mission.stamp} x={x / width} y={y / height} clear={170 * s} seed={mission.repo.nameWithOwner} color="#ffcf6b" length={12} />
              <Flash age={(frame - mission.stamp) * 1.4} color="#ffe2a088" />
            </div>
          );
        })}
      <div
        style={{
          ...riseIn(frame, 2, 16, 24 * s),
          position: 'absolute',
          left: layout.safe.left,
          right: layout.safe.right,
          top: layout.safe.top + 66 * s,
          textAlign: 'center',
          whiteSpace: 'nowrap',
          color: colors.cream,
          textShadow: inkShadow(s),
        }}
      >
        <div style={{ fontFamily: fonts.display, fontSize: lineSize(title, width * 0.86, 62 * s), lineHeight: 1.2 }}>{title}</div>
        <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 32 * s, lineHeight: 1.3, color: colors.creamSoft }}>
          {empty ? 'Every legend starts at grade D' : 'Graded D to S by your commits'}
        </div>
      </div>
    </AbsoluteFill>
  );
}
