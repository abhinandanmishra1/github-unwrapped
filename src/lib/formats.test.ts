import { describe, expect, it } from 'vitest';
import { DURATION_IN_FRAMES, FORMATS, FPS, isFormatId } from '@/lib/formats';

describe('formats', () => {
  it('has the exact size of each format', () => {
    const sizes = Object.fromEntries(
      Object.entries(FORMATS).map(([key, f]) => [key, [f.width, f.height]]),
    );
    expect(sizes).toEqual({
      story: [1080, 1920],
      square: [1080, 1080],
      portrait: [1080, 1350],
      landscape: [1920, 1080],
    });
  });

  it('keys each format by its own id', () => {
    for (const [key, format] of Object.entries(FORMATS)) {
      expect(format.id).toBe(key);
      expect(format.label).not.toBe('');
    }
  });

  it('lists the platforms of each format', () => {
    expect(FORMATS.story.platforms).toEqual(['Instagram Story', 'WhatsApp Status']);
    expect(FORMATS.square.platforms).toEqual(['LinkedIn', 'Instagram feed']);
    expect(FORMATS.portrait.platforms).toEqual(['LinkedIn feed', 'Instagram feed']);
    expect(FORMATS.landscape.platforms).toEqual(['X / Twitter']);
  });

  it('uses even dimensions, as H.264 requires', () => {
    for (const { width, height } of Object.values(FORMATS)) {
      expect(width % 2).toBe(0);
      expect(height % 2).toBe(0);
    }
  });

  it('recognises only known format ids', () => {
    expect(isFormatId('story')).toBe(true);
    expect(isFormatId('tiktok')).toBe(false);
    expect(isFormatId('toString')).toBe(false);
  });

  it('is a 30 second video at 30 fps', () => {
    expect(FPS).toBe(30);
    expect(DURATION_IN_FRAMES / FPS).toBe(30);
  });
});
