import { FORMATS, type FormatId } from '../lib/formats';

export type Orientation = 'portrait' | 'square' | 'landscape';

export type Layout = {
  width: number;
  height: number;
  /** Margins in px that text must stay inside. */
  safe: { top: number; right: number; bottom: number; left: number };
  /** min(width, height) / 1080: multiply design sizes by this. */
  scale: number;
  orientation: Orientation;
};

const SIDE_MARGIN = 0.06;
/** Stories put the profile row at the top and the reply bar at the bottom. */
const STORY_UI_MARGIN = 0.12;

export function getLayout(format: FormatId): Layout {
  const { width, height } = FORMATS[format];
  const vertical = format === 'story' ? STORY_UI_MARGIN : SIDE_MARGIN;
  const x = Math.ceil(width * SIDE_MARGIN);
  const y = Math.ceil(height * vertical);
  return {
    width,
    height,
    safe: { top: y, right: x, bottom: y, left: x },
    scale: Math.min(width, height) / 1080,
    orientation: width === height ? 'square' : width > height ? 'landscape' : 'portrait',
  };
}

/** Shortens text to at most maxChars characters, ending in "…" when cut. Never splits an emoji. */
export function fitText(text: string, maxChars: number): string {
  const chars = Array.from(text);
  if (chars.length <= maxChars) return text;
  if (maxChars <= 1) return maxChars === 1 ? '…' : '';
  return `${chars.slice(0, maxChars - 1).join('').trimEnd()}…`;
}

export type Rect = { x: number; y: number; w: number; h: number };

/** Room kept clear at the top of the safe area for the "Sample data" badge. */
const BADGE_CLEARANCE = 80;
/** Share of the safe area given to text: a left column in landscape, a bottom band otherwise. */
const TEXT_SHARE = { landscape: 0.38, square: 0.34, portrait: 0.3 } as const;

/**
 * Splits a scene into a visual area and a text area inside the safe margins:
 * side by side in landscape, stacked (visual on top) in square and portrait.
 */
export function splitStage(layout: Layout): { visual: Rect; text: Rect } {
  const { width, height, safe, scale, orientation } = layout;
  const x = safe.left;
  const y = safe.top + BADGE_CLEARANCE * scale;
  const w = width - safe.left - safe.right;
  const h = height - safe.bottom - y;
  const share = TEXT_SHARE[orientation];
  if (orientation === 'landscape') {
    const textW = w * share;
    return { text: { x, y, w: textW, h }, visual: { x: x + textW, y, w: w - textW, h } };
  }
  const textH = h * share;
  return { visual: { x, y, w, h: h - textH }, text: { x, y: y + h - textH, w, h: textH } };
}
