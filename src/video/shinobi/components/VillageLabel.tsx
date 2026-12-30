import type { CSSProperties } from 'react';
import { interpolate } from 'remotion';
import type { ShinobiProfile } from '../../../lib/shinobi/profile';
import { VILLAGES } from '../../../lib/shinobi/villages';
import { clipLine } from '../../clipLine';
import type { Rect } from '../../layout';
import { inkShadow, languageList, lineSize, sharePercent, slam } from '../lettering';
import { ink } from '../theme';
import { Crest } from './Crest';

const { colors, fonts } = ink;

export type VillageCard = ShinobiProfile['villages'][number] & {
  isHome: boolean;
  /** The village's place on the map, and the picture inside it. */
  spot: Rect;
  art: Rect;
  /** Frame it lights up on, or null when none of the code is written there. */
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

/** Crest, name, share and languages of one village, under its picture on the map. */
export function VillageLabel({ card, age, appear, stacked, scale: s }: VillageLabelProps) {
  const { id, isHome, share, languages, spot, art } = card;
  const awake = age >= 0;
  const lit = interpolate(age, [-1, 3], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const { glow } = VILLAGES[id].colors;
  const name = VILLAGES[id].name;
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
    const width = spot.w * 0.94;
    const code = share > 0 ? `${sharePercent(share)} of your code` : 'No code here yet';
    return (
      <div style={{ position: 'absolute', left: spot.x + spot.w * 0.03, top: art.y + art.h - crestSize * 0.42, width, opacity: appear }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 * s }}>
          {crest}
          <div style={{ ...line, fontFamily: fonts.display, fontSize: lineSize(name, width - crestSize - 12 * s, 48 * s), lineHeight: 1.15, color: awake ? colors.cream : '#a9b4c4' }}>
            {name}
          </div>
        </div>
        <div style={{ ...small, marginTop: 8 * s, fontSize: lineSize(code, width, 36 * s), color: awake ? glow : '#a9b4c4' }}>
          {code}
        </div>
        {languages.length > 0 && <div style={{ ...small, fontSize: 30 * s, color: colors.creamSoft }}>{languageList(languages, 2)}</div>}
      </div>
    );
  }

  const percent = (
    <div style={{ ...line, ...slam(age, 2, 1.7), fontFamily: fonts.display, fontSize: (stacked ? 124 : 112) * s, lineHeight: 1.05, color: glow }}>{sharePercent(share)}</div>
  );
  // In the wide band the name shares its line with the crest and the percentage.
  const nameWidth = stacked ? spot.w * 0.94 - crestSize - 44 * s - (share > 0 ? 300 * s : 0) : spot.w * 0.96;
  const heading = (
    <>
      <div style={{ ...line, fontFamily: fonts.display, fontSize: lineSize(name, nameWidth, (stacked ? 86 : 78) * s), lineHeight: 1.12, color: colors.cream }}>{name}</div>
      <div style={{ ...small, fontSize: 38 * s, color: glow, opacity: lit }}>Your home village</div>
    </>
  );
  const list = languages.length > 0 ? languageList(languages, stacked ? 4 : 3) : 'Your first commit starts here';
  // Up to two lines: home may hold several long names.
  const listStyle: CSSProperties = { ...small, whiteSpace: 'normal', overflow: 'visible', fontSize: 34 * s, color: colors.cream, opacity: lit };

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
        <div style={{ ...listStyle, marginTop: 12 * s }}>{list}</div>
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
      <div style={{ ...listStyle, marginTop: 6 * s, maxWidth: spot.w * 0.96 }}>{list}</div>
    </div>
  );
}
