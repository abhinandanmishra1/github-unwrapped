import type { ReactElement } from 'react';
import { ink } from '../theme';

export type NinjaPose = 'crouch' | 'run' | 'leap' | 'focus' | 'release' | 'stand';

export type Joint = [x: number, y: number];
type Skeleton = {
  head: Joint;
  neck: Joint;
  hip: Joint;
  /** Shoulder to elbow to hand, back arm first. */
  arms: [Joint, Joint][];
  /** Hip to knee to ankle to toe, back leg first. */
  legs: [Joint, Joint, Joint][];
};

const deg = Math.PI / 180;
export const reach = ([x, y]: Joint, angle: number, length: number): Joint => [x + Math.sin(angle * deg) * length, y + Math.cos(angle * deg) * length];

/** Angles are from straight down, positive forward (to the right). `stride` is the run cycle in radians. */
function skeleton(pose: NinjaPose, stride: number): Skeleton {
  const build = (hip: Joint, lean: number, arms: [number, number][], legs: [number, number][]): Skeleton => {
    const neck = reach(hip, 180 - lean, 46);
    return {
      hip,
      neck,
      head: reach(neck, 180 - lean * 1.15, 17),
      arms: arms.map(([upper, fore]) => {
        const elbow = reach([neck[0], neck[1] + 6], upper, 25);
        return [elbow, reach(elbow, fore, 24)];
      }),
      legs: legs.map(([thigh, shin]) => {
        const knee = reach(hip, thigh, 36);
        const ankle = reach(knee, shin, 36);
        return [knee, ankle, reach(ankle, shin + 78, 11)];
      }),
    };
  };
  if (pose === 'crouch') return build([88, 150], 38, [[-20, 75], [30, 8]], [[118, -38], [66, -62]]);
  if (pose === 'leap') return build([92, 112], 34, [[-62, -98], [112, 128]], [[-52, -92], [96, 8]]);
  // Hands together at the chest, gathering; then flung wide as the power goes.
  if (pose === 'focus') return build([98, 124], 3, [[34, 142], [48, 150]], [[-30, -16], [34, 6]]);
  if (pose === 'release') return build([98, 126], -7, [[-112, -138], [112, 128]], [[-38, -20], [42, 8]]);
  if (pose === 'stand') return build([98, 117], 2, [[-16, 6], [18, 34]], [[-13, -9], [13, 3]]);
  const leg = (phase: number): [number, number] => {
    const thigh = 16 + 46 * Math.sin(phase);
    return [thigh, thigh - 18 - 62 * Math.max(0, Math.cos(phase + 0.5))];
  };
  const swing = Math.sin(stride);
  return build([92, 118 - 3 * Math.abs(Math.cos(stride))], 24, [
    [34 * swing - 6, 34 * swing + 74],
    [-34 * swing - 6, -34 * swing + 74],
  ], [leg(stride + Math.PI), leg(stride)]);
}

/** A tapered limb between two joints. */
export function Limb({ from, to, start, end }: { from: Joint; to: Joint; start: number; end: number }) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]) + Math.PI / 2;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return (
    <>
      <path
        d={`M${from[0] + c * start} ${from[1] + s * start}L${to[0] + c * end} ${to[1] + s * end}L${to[0] - c * end} ${to[1] - s * end}L${from[0] - c * start} ${from[1] - s * start}Z`}
      />
      <circle cx={from[0]} cy={from[1]} r={start} />
      <circle cx={to[0]} cy={to[1]} r={end} />
    </>
  );
}

/** Scarf tail: a ribbon streaming back from the neck, waving with the frame. */
function scarfPath([x, y]: Joint, wind: number, time: number, length: number): string {
  const steps = 14;
  const upper: string[] = [];
  const lower: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x - t * length;
    const py = y + wind * t * length + Math.sin(t * 7 - time) * 9 * t;
    const half = 5.5 * (1 - t * 0.35);
    upper.push(`${px.toFixed(1)} ${(py - half).toFixed(1)}`);
    lower.unshift(`${(px - (i === steps ? 7 : 0)).toFixed(1)} ${(py + half).toFixed(1)}`);
  }
  return `M${upper.join('L')}L${lower.join('L')}Z`;
}

type NinjaProps = {
  pose: NinjaPose;
  /** Height and width of the box in px; the feet of a standing pose are near its bottom. */
  size: number;
  color?: string;
  scarf?: string;
  /** Thin light along the edge facing the moon. */
  rim?: string;
  /** Radians, advancing with the frame: drives the scarf and the run cycle. */
  time?: number;
};

/** A generic hooded figure in silhouette with a scarf and a straight sword, facing right. */
export function Ninja({ pose, size, color = ink.colors.sumi, scarf = ink.colors.vermilion, rim, time = 0 }: NinjaProps) {
  const { head, neck, hip, arms, legs } = skeleton(pose, time);
  const shoulder: Joint = [neck[0], neck[1] + 6];
  const lean = Math.atan2(hip[0] - neck[0], hip[1] - neck[1]) / deg;
  const body: ReactElement = (
    <>
      {[0, 1].map((i) => (
        <g key={i}>
          <Limb from={shoulder} to={arms[i][0]} start={7} end={5} />
          <Limb from={arms[i][0]} to={arms[i][1]} start={5.2} end={3.4} />
          <circle cx={arms[i][1][0]} cy={arms[i][1][1]} r={4.4} />
          {/* Loose trousers gathered at the shin */}
          <Limb from={hip} to={legs[i][0]} start={11} end={9.5} />
          <Limb from={legs[i][0]} to={legs[i][1]} start={9.8} end={4} />
          <Limb from={legs[i][1]} to={legs[i][2]} start={4} end={2.8} />
        </g>
      ))}
      <Limb from={shoulder} to={hip} start={13} end={10} />
      <Limb from={neck} to={head} start={7} end={8} />
      {/* Hood with a soft point at the back */}
      <g transform={`translate(${head[0]} ${head[1]}) rotate(${-lean * 0.35})`}>
        <path d="M13 1C13 10 6 14 -1 14C-9 14 -14 9 -15 2C-16 -3 -19 -5 -21 -5C-16 -13 -8 -16 0 -15C8 -14 13 -8 13 1Z" />
      </g>
    </>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" style={{ display: 'block', overflow: 'visible' }}>
      <g fill={scarf}>
        <path d={scarfPath([neck[0] - 3, neck[1] - 1], 0.16, time * 1.1 + 1.5, 74)} opacity={0.82} />
        <path d={scarfPath([neck[0] - 3, neck[1] - 3], -0.1, time * 1.1, 92)} />
      </g>
      {/* Straight sword across the back */}
      <g transform={`translate(${shoulder[0]} ${shoulder[1] + 10}) rotate(${-lean + 38})`} fill={color}>
        <rect x={-10} y={-46} width={5} height={86} rx={1.5} />
        <rect x={-13.5} y={-26} width={12} height={3.4} />
      </g>
      {rim && <g fill={rim} transform="translate(-1.6 -1.8)">{body}</g>}
      <g fill={color}>{body}</g>
      <g fill={scarf}>
        <Limb from={[neck[0] - 5, neck[1]]} to={[neck[0] + 6, neck[1] + 1]} start={6.5} end={5.5} />
      </g>
      {/* The gap in the hood */}
      <g transform={`translate(${head[0]} ${head[1]}) rotate(${-lean * 0.35})`}>
        <path d="M3 -3.2L12.6 -1.6L12.4 1.6L4 1.2Z" fill={ink.colors.cream} />
      </g>
    </svg>
  );
}
