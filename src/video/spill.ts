import type { CSSProperties, SVGProps } from 'react';

/**
 * The attributes of an SVG that takes up `size` px but may draw past its box by `room`, a share of
 * its size. Videos made in the browser cut an SVG off at its edges, whatever `overflow` says, so
 * the canvas itself grows and negative margins give the space back.
 */
export function spill(size: number, [x, y, box]: readonly [x: number, y: number, box: number], room: number): Pick<SVGProps<SVGSVGElement>, 'width' | 'height' | 'viewBox'> & { style: CSSProperties } {
  const full = size * (1 + 2 * room);
  const span = box * (1 + 2 * room);
  return { width: full, height: full, viewBox: `${x - box * room} ${y - box * room} ${span} ${span}`, style: { display: 'block', flexShrink: 0, margin: -size * room } };
}
