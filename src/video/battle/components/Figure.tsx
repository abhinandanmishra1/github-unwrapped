import type { ReactElement } from 'react';
import type { Fighter, Headgear, Weapon } from '../../../lib/battle/fighters';
import { Limb, reach, type Joint } from '../../shinobi/components/Ninja';
import { mix } from '../../shinobi/ink';
import { spill } from '../../spill';
import { ink } from '../../shinobi/theme';
import type { Pose } from '../poses';

const { sumi, cream } = ink.colors;
const STEEL = '#cfd9e6';
const STEEL_DARK = '#7f8ea3';
const WOOD = '#6b4327';

/** Weapons stand upright with the grip at the origin. */
function WeaponShape({ kind, trim, glow }: { kind: Weapon; trim: string; glow: string }) {
  const blade = (d: string) => <path d={d} fill={STEEL} stroke={sumi} strokeWidth={1.6} strokeLinejoin="round" />;
  const shaft = (from: number, to: number, width = 4) => <rect x={-width / 2} y={-to} width={width} height={to + from} rx={1.5} fill={WOOD} stroke={sumi} strokeWidth={1.4} />;
  switch (kind) {
    case 'twin-blades':
      return (
        <>
          {blade('M-3 -9L-3.4 -58Q-2 -68 5 -74Q5.500 -50 3 -9Z')}
          <rect x={-7} y={-11} width={14} height={4} rx={1.5} fill={trim} stroke={sumi} strokeWidth={1.2} />
          <rect x={-2.6} y={-8} width={5.2} height={18} rx={2} fill={sumi} />
        </>
      );
    case 'war-fan':
      return (
        <>
          <path d="M0 6L-46 -52A74 74 0 0 1 46 -52Z" fill={trim} stroke={sumi} strokeWidth={2} strokeLinejoin="round" />
          <path d="M-35 -38L-46 -52A74 74 0 0 1 46 -52L35 -38A56 56 0 0 0 -35 -38Z" fill={glow} stroke={sumi} strokeWidth={1.4} />
          {[-34, -20, -7, 7, 20, 34].map((angle) => (
            <path key={angle} d="M0 6L0 -68" stroke={sumi} strokeWidth={1.6} transform={`rotate(${angle} 0 6)`} />
          ))}
          <circle cy={5} r={4.5} fill={sumi} />
        </>
      );
    case 'glaive':
      return (
        <>
          {shaft(46, 66)}
          {blade('M-3 -64Q-8 -92 14 -112Q30 -96 15 -76Q8 -68 4 -63Z')}
          <path d="M-5 -62h10v5h-10z" fill={trim} stroke={sumi} strokeWidth={1.2} />
          <path d="M-4 -56Q-14 -46 -9 -34M4 -56Q10 -46 5 -36" fill="none" stroke={glow} strokeWidth={3} strokeLinecap="round" />
        </>
      );
    case 'spear':
      return (
        <>
          {shaft(50, 74, 3.6)}
          {blade('M0 -118L8 -92L3.500 -74L-3.500 -74L-8 -92Z')}
          {blade('M-3 -80Q-16 -84 -17 -98Q-9 -90 -2 -88ZM3 -80Q16 -84 17 -98Q9 -90 2 -88Z')}
          <path d="M-4 -73h8v6h-8z" fill={trim} stroke={sumi} strokeWidth={1.2} />
        </>
      );
    case 'hammer':
      return (
        <>
          {shaft(34, 62, 5.5)}
          <path d="M-27 -92L27 -92L31 -84L31 -62L27 -55L-27 -55L-31 -62L-31 -84Z" fill="#77808d" stroke={sumi} strokeWidth={2} strokeLinejoin="round" />
          <path d="M-31 -84L-27 -92L27 -92L31 -84Z" fill="#a9b3bf" />
          <path d="M-13 -92h7v37h-7zM6 -92h7v37h-7z" fill={trim} stroke={sumi} strokeWidth={1.2} />
        </>
      );
    case 'greatsword':
      return (
        <>
          {blade('M-9 -14L-10 -94L2 -114L11 -96L9 -14Z')}
          <path d="M0 -20L0 -98" stroke={STEEL_DARK} strokeWidth={3} />
          <path d="M-17 -15h34v6h-34z" fill={trim} stroke={sumi} strokeWidth={1.4} />
          <rect x={-3} y={-9} width={6} height={25} rx={2} fill={sumi} />
        </>
      );
    case 'chain-sickle':
      return (
        <>
          {shaft(14, 32, 4.6)}
          {blade('M-3 -30Q0 -56 36 -52Q16 -46 5 -26Z')}
          <path d="M-4 -33h8v5h-8z" fill={trim} stroke={sumi} strokeWidth={1.2} />
        </>
      );
    case 'claws':
      return (
        <>
          {[-6, 0, 6].map((x) => (
            <path key={x} d={`M${x - 1.8} -2Q${x - 3} -28 ${x + 7} -42Q${x + 5} -22 ${x + 2} -2Z`} fill={STEEL} stroke={sumi} strokeWidth={1.3} />
          ))}
          <rect x={-10} y={-5} width={20} height={9} rx={3} fill={trim} stroke={sumi} strokeWidth={1.3} />
        </>
      );
  }
}

/** Two of the weapons come in pairs. */
const PAIRED: readonly Weapon[] = ['twin-blades', 'claws'];

/** A lock of hair or cloth blowing back from the head. */
function tail(length: number, droop: number, width: number, time: number): string {
  const upper: string[] = [];
  const lower: string[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = -t * length;
    const y = droop * t * t + Math.sin(t * 5 - time) * 5 * t;
    const half = width * (1 - t * 0.85);
    upper.push(`${x.toFixed(1)} ${(y - half).toFixed(1)}`);
    lower.unshift(`${x.toFixed(1)} ${(y + half).toFixed(1)}`);
  }
  return `M${upper.join('L')}L${lower.join('L')}Z`;
}

/** What tells one fighter's outline from another's. The head is centred on the origin, 15 across. */
function HeadShape({ kind, cloth, trim, time }: { kind: Headgear; cloth: string; trim: string; time: number }): ReactElement {
  const hood = <path d="M13 1C13 10 6 14 -1 14C-9 14 -14 9 -15 2C-16 -6 -9 -15 0 -15C8 -14 13 -8 13 1Z" fill={sumi} />;
  const band = <path d="M-15 -6L13 -8L13.500 -2.500L-15 0Z" fill={trim} />;
  switch (kind) {
    case 'topknot':
      return (
        <>
          <path d="M-7 -12C-16 -20 -19 -30 -10 -37C-8 -30 -1 -28 1 -21L2 -13Z" fill={sumi} />
          <path d="M-9 -17L2 -20L3 -14L-7 -11Z" fill={trim} />
          {hood}
          {band}
        </>
      );
    case 'straw-hat':
      return (
        <>
          {hood}
          <path d="M-34 -1Q-10 -10 0 -29Q10 -10 32 -3Q0 7 -34 -1Z" fill="#d9b56e" stroke={sumi} strokeWidth={1.8} strokeLinejoin="round" />
          <path d="M-18 -4L-1 -26M-6 -3L0 -27M8 -3L1 -26M20 -4L2 -25" stroke="#8a6630" strokeWidth={1.3} />
          <path d="M-12 -9Q1 -4 13 -9" stroke={trim} strokeWidth={3.4} fill="none" />
        </>
      );
    case 'ponytail':
      return (
        <>
          <g transform="translate(-9 -11)">
            <path d={tail(62, 30, 7.5, time)} fill={sumi} />
            <path d="M-3 -7L4 -7L4 6L-3 6Z" fill={trim} />
          </g>
          {hood}
          {band}
        </>
      );
    case 'horns':
      return (
        <>
          {hood}
          <path d="M1 -14Q17 -17 21 -40Q28 -20 11 -8ZM-12 -9Q-25 -15 -27 -36Q-17 -24 -5 -14Z" fill={trim} stroke={sumi} strokeWidth={1.6} strokeLinejoin="round" />
          <path d="M-2 4L14 3L12 11L3 14Z" fill={cloth} stroke={sumi} strokeWidth={1.2} />
        </>
      );
    case 'wrap':
      return (
        <>
          <g transform="translate(-12 -5)">
            <path d={tail(40, 16, 5, time)} fill={trim} />
            <path d={tail(32, -4, 4.4, time + 1.4)} fill={trim} opacity={0.8} />
          </g>
          <path d="M14 1C14 11 7 16 -1 16C-11 16 -17 9 -17 1C-17 -8 -10 -17 0 -17C9 -16 14 -8 14 1Z" fill={sumi} />
          <path d="M-17 -8L13 -11L14 -3L-17 1Z" fill={trim} />
        </>
      );
    case 'long-hair':
      return (
        <>
          <g transform="translate(-6 -7)">
            <path d={tail(58, 48, 13, time)} fill={sumi} />
            <path d={tail(48, 30, 9, time + 0.9)} fill={mix(sumi, cloth, 0.35)} />
          </g>
          {hood}
          <path d="M-12 -12Q2 -22 13 -7Q4 -8 -2 -4Q-8 -8 -12 -12Z" fill={mix(sumi, cloth, 0.35)} />
        </>
      );
    case 'veil':
      return (
        <>
          <g transform="translate(-8 -2)">
            <path d={tail(52, 44, 15, time)} fill={cloth} />
          </g>
          {hood}
          <path d="M-15 1Q-15 -17 0 -18Q12 -17 14 -5L3 -9Q-8 -9 -15 1Z" fill={cloth} stroke={sumi} strokeWidth={1.2} />
          <path d="M3 4L13 2L12 10Q8 15 1 14Z" fill={trim} />
        </>
      );
    case 'ears':
      return (
        <>
          <path d="M-13 -7L-14 -29L-1 -15ZM3 -14L13 -29L13 -6Z" fill={sumi} stroke={cloth} strokeWidth={2} strokeLinejoin="round" />
          {hood}
          <path d="M-15 2C-16 -6 -9 -15 0 -15C8 -14 13 -8 13 -3L4 -7Q-7 -9 -15 2Z" fill={cloth} />
        </>
      );
  }
}

type FigureProps = {
  fighter: Fighter;
  pose: Pose;
  /** Height and width of the box in px. */
  size: number;
  /** Radians, advancing with the frame: drives everything that flutters. */
  time: number;
  /** 1 is life size; the strongest moves swing something far bigger. */
  weaponScale?: number;
  /** A CSS filter over the whole figure, for after-images and impact frames. */
  flat?: string;
};

/** One of our own ninjas, facing right: a silhouette told apart by headgear, colours and weapon. */
export function Figure({ fighter, pose, size, time, weaponScale = 1, flat }: FigureProps) {
  const { cloth, trim, glow } = fighter.colors;
  const hip: Joint = [94, pose.hip];
  const neck = reach(hip, 180 - pose.lean, 47);
  const head = reach(neck, 180 - pose.lean * 0.8, 17);
  const shoulder: Joint = [neck[0], neck[1] + 6];
  const arms = pose.arms.map(([upper, fore]) => {
    const elbow = reach(shoulder, upper, 25);
    return [elbow, reach(elbow, fore, 24)] as const;
  });
  const legs = pose.legs.map(([thigh, shin]) => {
    const knee = reach(hip, thigh, 37);
    const ankle = reach(knee, shin, 37);
    return [knee, ankle, reach(ankle, shin + 78, 11)] as const;
  });
  const [backHand, frontHand] = [arms[0][1], arms[1][1]];
  const heavy = fighter.weapon === 'hammer' || fighter.weapon === 'greatsword' ? 1.12 : 1;
  const dark = mix(cloth, sumi, 0.62);

  const weapon = (hand: Joint, angle: number, key: string) => (
    <g key={key} transform={`translate(${hand[0]} ${hand[1]}) rotate(${180 - angle}) scale(${weaponScale * heavy})`} style={weaponScale > 1.05 ? { filter: `drop-shadow(0 0 7px ${glow})` } : undefined}>
      <WeaponShape kind={fighter.weapon} trim={trim} glow={glow} />
    </g>
  );
  const arm = (i: 0 | 1) => (
    <g fill={i === 0 ? mix(sumi, cloth, 0.12) : sumi}>
      <Limb from={shoulder} to={arms[i][0]} start={8} end={6} />
      <Limb from={arms[i][0]} to={arms[i][1]} start={5.6} end={3.8} />
      <circle cx={arms[i][1][0]} cy={arms[i][1][1]} r={4.8} />
      <g fill={trim}>
        <Limb from={reach(arms[i][0], pose.arms[i][1], 13)} to={reach(arms[i][0], pose.arms[i][1], 19)} start={5} end={4.7} />
      </g>
    </g>
  );
  const leg = (i: 0 | 1) => (
    <g fill={i === 0 ? mix(sumi, cloth, 0.12) : sumi}>
      <Limb from={hip} to={legs[i][0]} start={12} end={10} />
      <Limb from={legs[i][0]} to={legs[i][1]} start={10.4} end={4.2} />
      <Limb from={legs[i][1]} to={legs[i][2]} start={4.2} end={3} />
    </g>
  );
  // The coat's tails swing behind the hips.
  const coat = (
    <g transform={`translate(${hip[0] - 2} ${hip[1] - 6}) rotate(${-58 + pose.lean * 0.5})`}>
      <path d={tail(64, 14, 13, time * 0.9)} fill={cloth} />
      <path d={tail(50, 30, 10, time * 0.9 + 1)} fill={dark} />
    </g>
  );
  const chest = reach(hip, 180 - pose.lean, 24);
  const chain = fighter.weapon === 'chain-sickle' && (
    <path
      d={`M${frontHand[0]} ${frontHand[1] + 4}Q${(frontHand[0] + backHand[0]) / 2} ${Math.max(frontHand[1], backHand[1]) + 46 + Math.sin(time) * 5} ${backHand[0]} ${backHand[1]}`}
      fill="none"
      stroke={STEEL}
      strokeWidth={2.6}
      strokeDasharray="4 2.4"
    />
  );

  // Long weapons, and more so the giant ones, reach far outside.
  const box = spill(size, [0, 0, 200], 0.6 * Math.max(weaponScale, 1));
  return (
    <svg {...box} style={{ ...box.style, filter: flat }}>
      {PAIRED.includes(fighter.weapon) && weapon(backHand, pose.weapon - 26, 'back')}
      {arm(0)}
      {coat}
      {leg(0)}
      {leg(1)}
      {/* Jacket over the ink body, tied with a sash */}
      <g fill={cloth} stroke={sumi} strokeWidth={1.4}>
        <Limb from={shoulder} to={hip} start={14} end={11.5} />
      </g>
      <g fill={dark}>
        <Limb from={chest} to={hip} start={11.5} end={11.4} />
      </g>
      <g transform={`translate(${hip[0]} ${hip[1]}) rotate(${pose.lean})`}>
        {/* The jacket's skirt flares over the thighs */}
        <path d={`M-12.500 -8L12.500 -8L${19 + Math.sin(time) * 1.5} 21L6 15L-3 23L-11 15L${-20 - Math.sin(time * 0.8) * 2} 20Z`} fill={cloth} stroke={sumi} strokeWidth={1.4} strokeLinejoin="round" />
        <path d="M-13 -12L13 -12L13.500 -4.500L-13.500 -4.500Z" fill={trim} stroke={sumi} strokeWidth={1.2} />
        <path d="M-9 -6L-3 -6L-5 11L-12 9Z" fill={trim} stroke={sumi} strokeWidth={1.1} />
      </g>
      <g fill={sumi}>
        <Limb from={neck} to={head} start={7} end={8} />
      </g>
      <g transform={`translate(${head[0]} ${head[1]}) rotate(${pose.lean * 0.35})`}>
        <HeadShape kind={fighter.headgear} cloth={cloth} trim={trim} time={time} />
        {/* The gap in the hood */}
        <path d="M3 -3.200L12.600 -1.600L12.400 1.600L4 1.200Z" fill={cream} />
      </g>
      {chain}
      {weapon(frontHand, pose.weapon, 'front')}
      {arm(1)}
      {/* Shoulder plate */}
      <g transform={`translate(${shoulder[0]} ${shoulder[1]}) rotate(${-pose.arms[1][0] * 0.6})`}>
        <path d="M-11 -7Q0 -13 11 -7L13 7Q0 12 -13 7Z" fill={cloth} stroke={sumi} strokeWidth={1.4} />
        <path d="M-12.500 4Q0 9 12.500 4L13 7Q0 12 -13 7Z" fill={trim} />
      </g>
    </svg>
  );
}
