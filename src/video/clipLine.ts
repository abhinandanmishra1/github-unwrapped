import type { CSSProperties } from 'react';

/** Safari can clip but cannot leave room for a shadow, which would then be cut in a visible rectangle. */
const CLIPS_SOFTLY = typeof CSS === 'undefined' || CSS.supports('overflow-clip-margin', '1px');

/**
 * One line of text that ends in an ellipsis at its box edge, while its shadow may still paint
 * `shadow` px past the box. Text is sized to fit first, so Safari, which only shows the live
 * preview, goes without the clipping rather than without the shadow.
 */
export function clipLine(shadow: number): CSSProperties {
  return { maxWidth: '100%', overflow: CLIPS_SOFTLY || shadow === 0 ? 'clip' : 'visible', overflowClipMargin: shadow, textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
}
