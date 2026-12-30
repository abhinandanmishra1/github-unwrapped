import type { CSSProperties, ReactNode } from 'react';
import { interpolate } from 'remotion';
import { missionGrade } from '../../../lib/shinobi/rank';
import type { UnwrappedStats } from '../../../lib/stats/types';
import { clipLine } from '../../clipLine';
import { fitText, type Rect } from '../../layout';
import { rise } from '../../motion';
import { seeded } from '../../random';
import { spill } from '../../spill';
import { countLabel, repoLabel } from '../../text';
import { paintLayer, paperGrain, tint, type Ctx } from '../ink';
import { lineSize, slam } from '../lettering';
import { ink } from '../theme';
import { PaintCanvas } from './PaintCanvas';
import { Stamp } from './Stamp';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export type Grade = ReturnType<typeof missionGrade>;

/** Plain ink for the humble grades, seal red for A and lacquer and gold for S. */
export const GRADE_INK: Record<Grade, { color: string; mark: string }> = {
  D: { color: '#5a626c', mark: '#f1e4c4' },
  C: { color: '#2f6b52', mark: '#f1e4c4' },
  B: { color: '#235a93', mark: '#f1e4c4' },
  A: { color: colors.vermilion, mark: '#fdeecb' },
  S: { color: '#8e1410', mark: '#ffd25e' },
};

function paintSlip(ctx: Ctx, w: number, h: number, vertical: boolean) {
  const random = seeded('mission-slip');
  const paper = ctx.createLinearGradient(0, 0, vertical ? 0 : w, vertical ? h : 0);
  paper.addColorStop(0, '#d9c190');
  paper.addColorStop(0.16, '#f3e5c6');
  paper.addColorStop(0.8, colors.washi);
  paper.addColorStop(1, '#c9ac77');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  paperGrain(ctx, w, h, random, 0.12);
  // Silk bands along the long edges.
  const band = Math.min(w, h) * 0.055;
  ctx.fillStyle = '#6a2420';
  if (vertical) for (const x of [0, w - band]) ctx.fillRect(x, 0, band, h);
  else for (const y of [0, h - band]) ctx.fillRect(0, y, w, band);
  ctx.strokeStyle = tint('#e8bd78', 0.9);
  ctx.lineWidth = band * 0.2;
  if (vertical) ctx.strokeRect(band * 1.3, -9, w - band * 2.6, h + 18);
  else ctx.strokeRect(-9, band * 1.3, w + 18, h - band * 2.6);
}

/** A throwing knife pinning the slip, point down and to the right. */
function Kunai({ size }: { size: number }) {
  const box = spill(size, [0, 0, 100], 0.4);
  return (
    <svg {...box} style={{ ...box.style, filter: `drop-shadow(${size * 0.05}px ${size * 0.08}px ${size * 0.03}px #0008)` }}>
      <g transform="rotate(-45 50 50)">
        <circle cx={50} cy={-4} r={8} fill="none" stroke="#1a2030" strokeWidth={5} />
        <rect x={46} y={4} width={8} height={34} fill="#1a2030" />
        {[9, 16, 23, 30].map((y) => (
          <path key={y} d={`M46 ${y}L54 ${y + 4}`} stroke="#c8b48a" strokeWidth={2.4} />
        ))}
        <path d="M50 36L62 52L50 96L38 52Z" fill="#2a3347" />
        <path d="M50 36L62 52L50 96Z" fill="#8193a8" />
      </g>
    </svg>
  );
}

function Star({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="-10 -10 20 20" style={{ display: 'inline-block', verticalAlign: '-0.08em' }}>
      <path d="M0 -9L2.6 -3L9 -2.6L4 1.6L5.7 8L0 4.5L-5.7 8L-4 1.6L-9 -2.6L-2.6 -3Z" fill="#b4770e" />
    </svg>
  );
}

type SlipFrameProps = {
  rect: Rect;
  vertical: boolean;
  /** 0 rolled up to 1 open. */
  open: number;
  /** 0 in the air to 1 stuck in the wood. */
  pinned: number;
  scale: number;
  children: ReactNode;
};

/** A narrow scroll that unrolls from the knife that pins it. */
export function SlipFrame({ rect, vertical, open, pinned, scale: s, children }: SlipFrameProps) {
  const { x, y, w, h } = rect;
  const rod = 20 * s;
  const long = vertical ? h : w;
  const hidden = long * (1 - open);
  const knife = Math.min(w, h) * (vertical ? 0.24 : 0.42);
  const rodStyle: CSSProperties = {
    position: 'absolute',
    borderRadius: rod * 0.3,
    boxShadow: `0 ${6 * s}px ${14 * s}px #05070fcc`,
    background: `linear-gradient(${vertical ? '180deg' : '90deg'}, #5a2a20, #a3452f 30%, #571a14 65%, #1f0b0c)`,
  };
  const ends = vertical ? { left: -9 * s, width: w + 18 * s, height: rod } : { top: -9 * s, height: h + 18 * s, width: rod };
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h }}>
      {open > 0 && (
        <>
          <div style={{ position: 'absolute', inset: 0, boxShadow: `0 ${12 * s}px ${26 * s}px #04060dbb`, clipPath: vertical ? `inset(-40px -40px ${hidden}px -40px)` : `inset(-40px ${hidden}px -40px -40px)` }}>
            <PaintCanvas
              width={Math.round(w)}
              height={Math.round(h)}
              paintKey="mission-slip"
              prepare={() => paintLayer(w, h, (ctx) => paintSlip(ctx, w, h, vertical))}
              draw={(ctx, paper) => ctx.drawImage(paper, 0, 0)}
            />
            {children}
          </div>
          <div style={{ ...rodStyle, ...ends, ...(vertical ? { top: -rod / 2 } : { left: -rod / 2 }) }} />
          <div style={{ ...rodStyle, ...ends, ...(vertical ? { top: h - hidden - rod / 2 } : { left: w - hidden - rod / 2 }) }} />
        </>
      )}
      {pinned > 0 && (
        <div style={{ position: 'absolute', left: (vertical ? w / 2 : 0) - knife * 0.8, top: -knife * 0.72, transform: `translate(${(1 - pinned) * -500 * s}px, ${(1 - pinned) * -420 * s}px)` }}>
          <Kunai size={knife} />
        </div>
      )}
    </div>
  );
}

type MissionSlipProps = {
  repo: UnwrappedStats['repos'][number];
  login: string;
  rect: Rect;
  vertical: boolean;
  frame: number;
  /** Frame the knife lands and the slip starts to unroll. */
  enter: number;
  /** Frame its grade is stamped. */
  stamp: number;
  tilt: number;
  scale: number;
};

/** "owner/repo", or just the repo when both would be too long to read. */
function missionName(nameWithOwner: string, login: string): string {
  const label = repoLabel(nameWithOwner, login);
  return fitText(label.length > 24 ? label.slice(label.indexOf('/') + 1) : label, 30);
}

/** One repo as a mission: its name, what was done, and the grade it earned. */
export function MissionSlip({ repo, login, rect, vertical, frame, enter, stamp, tilt, scale: s }: MissionSlipProps) {
  const { w, h } = rect;
  const grade = missionGrade(repo.contributions);
  const { color, mark } = GRADE_INK[grade];
  const name = missionName(repo.nameWithOwner, login);
  const sealSize = vertical ? Math.min(w * 0.74, h * 0.4) : h * 0.92;
  const age = frame - stamp;
  const textW = vertical ? w * 0.84 : w - sealSize * 1.12 - 60 * s;
  // A long name in a hanging slip may break over three lines.
  const nameSize = vertical
    ? Math.min(lineSize(name, textW * 2.5, 50 * s), lineSize(name.split(/[-_/ ]/).reduce((a, b) => (a.length > b.length ? a : b)), textW * 0.88, 50 * s))
    : Math.min(lineSize(name, textW, 60 * s, 30 * s), h * 0.34);
  const detail: CSSProperties = { ...clipLine(0), fontFamily: fonts.body, fontWeight: 700, fontSize: vertical ? 32 * s : Math.min(36 * s, h * 0.2), lineHeight: 1.35 };
  const seal = (
    <div style={{ position: 'relative', width: sealSize, height: sealSize, flexShrink: 0 }}>
      <div style={{ position: 'absolute', inset: sealSize * 0.1, borderRadius: '50%', border: `${3 * s}px dashed ${colors.sumi}44`, opacity: interpolate(age, [-2, 0], [1, 0], clamp) }} />
      <div style={{ ...slam(age, 0, 3), rotate: `${tilt}deg`, filter: grade === 'S' ? `drop-shadow(0 0 ${18 * s}px #ffb23d)` : undefined }}>
        <Stamp mark={grade} size={sealSize} color={color} mark2={mark} seed={`grade:${grade}`} />
      </div>
    </div>
  );
  const facts = (
    <>
      <div style={detail}>{countLabel(repo.contributions, 'commit')}</div>
      {repo.stars > 0 && (
        <div style={{ ...detail, opacity: 0.86 }}>
          <Star size={26 * s} /> {countLabel(repo.stars, 'star')}
        </div>
      )}
    </>
  );
  return (
    <SlipFrame rect={rect} vertical={vertical} open={rise(frame, enter, 13)} pinned={interpolate(frame, [enter - 5, enter], [0, 1], clamp)} scale={s}>
      {vertical ? (
        <div style={{ position: 'absolute', inset: `${h * 0.12}px ${w * 0.08}px ${h * 0.05}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', textAlign: 'center', color: colors.sumi }}>
          <div style={{ width: '100%' }}>
            <div style={{ fontFamily: fonts.display, fontSize: nameSize, lineHeight: 1.12, overflowWrap: 'anywhere', marginBottom: 12 * s }}>{name}</div>
            {facts}
          </div>
          {seal}
        </div>
      ) : (
        <div style={{ position: 'absolute', inset: `0 ${26 * s}px 0 ${44 * s}px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 * s, color: colors.sumi }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ ...clipLine(0), fontFamily: fonts.display, fontSize: nameSize, lineHeight: 1.18 }}>{name}</div>
            <div style={{ display: 'flex', gap: 28 * s, minWidth: 0 }}>{facts}</div>
          </div>
          {seal}
        </div>
      )}
    </SlipFrame>
  );
}
