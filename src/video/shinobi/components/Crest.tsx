import { useMemo } from 'react';
import { VILLAGES, type VillageId } from '../../../lib/shinobi/villages';
import { seeded } from '../../random';
import { ink } from '../theme';

type CrestProps = {
  village: VillageId;
  size: number;
  /** `seal` is a square red-ink stamp for paper; `lit` and `unlit` are discs for the night map. */
  tone?: 'seal' | 'lit' | 'unlit';
};

const BLOB_STEPS = 48;

/** A rough-edged disc or square as SVG path data in a -50..50 box: the uneven edge of real ink. */
export function roughEdge(seed: string, square: boolean): string {
  const random = seeded(`crest:${seed}`);
  let points = '';
  for (let i = 0; i < BLOB_STEPS; i++) {
    const a = (i / BLOB_STEPS) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // A superellipse: exponent 2 is a circle, 7 a square with soft corners.
    const n = square ? 7 : 2;
    const r = 45 / (Math.abs(cos) ** n + Math.abs(sin) ** n) ** (1 / n);
    const rough = r * (1 - random() * (square ? 0.045 : 0.06));
    points += `${i === 0 ? 'M' : 'L'}${(cos * rough).toFixed(2)} ${(sin * rough).toFixed(2)}`;
  }
  return `${points}Z`;
}

/** A village's element, brushed as its ordinary kanji on a disc or seal of ink. */
export function Crest({ village, size, tone = 'lit' }: CrestProps) {
  const { kanji, colors } = VILLAGES[village];
  const seal = tone === 'seal';
  const edge = useMemo(() => roughEdge(village, seal), [village, seal]);
  const fill = seal ? ink.colors.vermilion : tone === 'lit' ? colors.primary : '#26314a';
  const glyph = seal ? ink.colors.washi : tone === 'lit' ? '#fffaf0' : '#8e9ab0';
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" style={{ display: 'block', overflow: 'visible', flexShrink: 0 }}>
      <path d={edge} fill={fill} />
      {!seal && <path d={edge} fill="none" stroke={tone === 'lit' ? colors.glow : '#5d6a83'} strokeWidth={2.4} transform="scale(0.9)" />}
      {seal && <path d={edge} fill="none" stroke={glyph} strokeWidth={2.6} transform="scale(0.88)" />}
      <text textAnchor="middle" y={22.5} fontSize={62} fontFamily={ink.fonts.brush} fill={glyph} stroke={glyph} strokeWidth={1.4}>
        {kanji}
      </text>
    </svg>
  );
}
