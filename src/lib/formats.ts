export type FormatId = 'story' | 'square' | 'portrait' | 'landscape';

export interface Format {
  id: FormatId;
  label: string;
  width: number;
  height: number;
  platforms: string[];
}

export const FORMATS: Record<FormatId, Format> = {
  story: {
    id: 'story',
    label: 'Story',
    width: 1080,
    height: 1920,
    platforms: ['Instagram Story', 'WhatsApp Status'],
  },
  square: {
    id: 'square',
    label: 'Square',
    width: 1080,
    height: 1080,
    platforms: ['LinkedIn', 'Instagram feed'],
  },
  portrait: {
    id: 'portrait',
    label: 'Portrait',
    width: 1080,
    height: 1350,
    platforms: ['LinkedIn feed', 'Instagram feed'],
  },
  landscape: {
    id: 'landscape',
    label: 'Landscape',
    width: 1920,
    height: 1080,
    platforms: ['X / Twitter'],
  },
};

export const FPS = 30;
export const DURATION_IN_FRAMES = 900;

export function isFormatId(x: string): x is FormatId {
  return Object.hasOwn(FORMATS, x);
}
