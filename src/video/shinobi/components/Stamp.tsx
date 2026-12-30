import { useMemo } from 'react';
import { ink } from '../theme';
import { roughEdge } from './Crest';

type StampProps = {
  /** One letter, or a kanji from the brush face. */
  mark: string;
  size: number;
  color: string;
  /** Colour of the mark and the inner ring. */
  mark2?: string;
  square?: boolean;
  brush?: boolean;
  seed: string;
};

/** An ink stamp with worn edges: a letter grade or a seal. */
export function Stamp({ mark, size, color, mark2 = ink.colors.washi, square = false, brush = false, seed }: StampProps) {
  const edge = useMemo(() => roughEdge(seed, square), [seed, square]);
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" style={{ display: 'block', overflow: 'visible', flexShrink: 0 }}>
      <path d={edge} fill={color} />
      <path d={edge} fill="none" stroke={mark2} strokeWidth={2.4} transform="scale(0.87)" />
      <text
        textAnchor="middle"
        y={brush ? 22.5 : 24}
        fontSize={brush ? 62 : 66}
        fontFamily={brush ? ink.fonts.brush : ink.fonts.display}
        fill={mark2}
        stroke={mark2}
        strokeWidth={1.4}
      >
        {mark}
      </text>
    </svg>
  );
}
