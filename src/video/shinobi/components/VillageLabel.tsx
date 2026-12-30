import type { CSSProperties } from 'react';
import { interpolate } from 'remotion';
import type { ShinobiProfile } from '../../../lib/shinobi/profile';
import { VILLAGES } from '../../../lib/shinobi/villages';
import { clipLine } from '../../clipLine';
import type { Rect } from '../../layout';
import { inkShadow, lineSize, sharePercent, slam } from '../lettering';
import { ink } from '../theme';
import { Crest } from './Crest';

const { colors, fonts } = ink;

export type VillageCard = ShinobiProfile['lands'][number] & {
  isHome: boolean;
  /** The land's place on the map, and the picture inside it. */
  spot: Rect;
  art: Rect;
  /** Frame it lights up on, or null when it has no language. */
  wakes: number | null;
};

type VillageLabelProps = {
  card: VillageCard;
  /** Frames since it lit up; negative while asleep. */
  age: number;
  /** 0..1 entrance of the whole label. */
  appear: number;
  /** Portrait formats, where home is a wide band. */
  stacked: boolean;
  scale: number;
};

/** Crest, language and share of one land, under its picture on the map. */
export function VillageLabel({ card, age, appear, stacked, scale: s }: VillageLabelProps) {
  const { id, isHome, share, language, spot, art } = card;
  const awake = age >= 0;
  const lit = interpolate(age, [-1, 3], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const { glow } = VILLAGES[id].colors;
  const crestSize = (isHome ? (stacked ? 150 : 136) : stacked ? 92 : 78) * s;
  const line: CSSProperties = { ...clipLine(26 * s), textShadow: inkShadow(s) };
  const small: CSSProperties = { ...line, fontFamily: fonts.body, fontWeight: 700, lineHeight: 1.25 };
  const crest = (
    <div style={{ position: 'relative', width: crestSize, height: crestSize, flexShrink: 0, filter: awake ? `drop-shadow(0 0 ${14 * s}px ${glow}aa)` : undefined }}>
      <div style={{ position: 'absolute', opacity: 1 - lit }}>
        <Crest village={id} size={crestSize} tone="unlit" />
      </div>
      <div style={{ position: 'absolute', ...slam(age, 0, 1.9) }}>
        <Crest village={id} size={crestSize} />
      </div>
    </div>
  );

  if (!isHome) {
    // A land without a language stays in the dark, and has nothing to say.
    if (!language) return null;
    const width = spot.w * 0.94;
    const nameWidth = width - crestSize - 12 * s;
    const code = `${sharePercent(share)} of your code`;
    return (
      <div style={{ position: 'absolute', left: spot.x + spot.w * 0.03, top: art.y + art.h - crestSize * 0.42, width, opacity: appear }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 * s }}>
          {crest}
          <div style={{ ...line, maxWidth: nameWidth, fontFamily: fonts.display, fontSize: lineSize(language, nameWidth, 52 * s), lineHeight: 1.15, color: awake ? colors.cream : '#a9b4c4' }}>
            {language}
          </div>
        </div>
        <div style={{ ...small, marginTop: 8 * s, fontSize: lineSize(code, width, 38 * s), color: awake ? glow : '#a9b4c4' }}>{code}</div>
      </div>
    );
  }

  const name = language ?? 'No public code yet';
  const words = language ? 'Your main language' : 'Your first one will light up here';
  const percent = (
    <div style={{ ...line, ...slam(age, 2, 1.7), fontFamily: fonts.display, fontSize: (stacked ? 124 : 112) * s, lineHeight: 1.05, color: glow }}>{sharePercent(share)}</div>
  );
  // In the wide band the name shares its line with the crest and the percentage.
  const nameWidth = stacked ? spot.w * 0.94 - crestSize - 44 * s - (share > 0 ? 300 * s : 0) : spot.w * 0.96;
  const heading = (
    <>
      <div style={{ ...line, fontFamily: fonts.display, fontSize: lineSize(name, nameWidth, (stacked ? 86 : 78) * s), lineHeight: 1.12, color: colors.cream }}>{name}</div>
      <div style={{ ...small, fontSize: lineSize(words, nameWidth, 38 * s), color: glow, opacity: lit }}>{words}</div>
    </>
  );

  if (stacked) {
    return (
      <div style={{ position: 'absolute', left: spot.x + spot.w * 0.03, top: art.y + art.h - crestSize * 0.34, width: spot.w * 0.94, opacity: appear }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 22 * s }}>
          {crest}
          <div style={{ minWidth: 0, flex: 1 }}>{heading}</div>
          {share > 0 && (
            <div style={{ flexShrink: 0, textAlign: 'right' }}>
              {percent}
              <div style={{ ...small, fontSize: 34 * s, color: colors.cream, opacity: lit }}>of your code</div>
            </div>
          )}
        </div>
      </div>
    );
  }
  return (
    <div
      style={{
        position: 'absolute',
        left: spot.x,
        top: art.y + art.h - crestSize * 0.55,
        width: spot.w,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        opacity: appear,
      }}
    >
      {crest}
      {heading}
      {share > 0 && (
        <>
          {percent}
          <div style={{ ...small, fontSize: 34 * s, color: colors.cream, opacity: lit }}>of your code</div>
        </>
      )}
    </div>
  );
}
