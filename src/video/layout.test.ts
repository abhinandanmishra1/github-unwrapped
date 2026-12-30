import { describe, expect, it } from 'vitest';
import { FORMATS, type FormatId } from '../lib/formats';
import { fitText, getLayout, splitStage } from './layout';

describe('getLayout', () => {
  it('keeps the story top and bottom 12% clear for platform UI', () => {
    const layout = getLayout('story');
    expect(layout.safe.top).toBeGreaterThanOrEqual(1920 * 0.12);
    expect(layout.safe.bottom).toBeGreaterThanOrEqual(1920 * 0.12);
    expect(layout.orientation).toBe('portrait');
  });

  it('treats landscape as landscape at scale 1', () => {
    const layout = getLayout('landscape');
    expect(layout.orientation).toBe('landscape');
    expect(layout.scale).toBe(1);
    expect(layout.width).toBe(1920);
    expect(layout.height).toBe(1080);
  });

  it('gives square its own orientation', () => {
    expect(getLayout('square').orientation).toBe('square');
  });

  it('leaves at least 6% of each side as margin in every format', () => {
    for (const id of Object.keys(FORMATS) as FormatId[]) {
      const { width, height, safe } = getLayout(id);
      expect(safe.left).toBeGreaterThanOrEqual(width * 0.06);
      expect(safe.right).toBeGreaterThanOrEqual(width * 0.06);
      expect(safe.top).toBeGreaterThanOrEqual(height * 0.06);
      expect(safe.bottom).toBeGreaterThanOrEqual(height * 0.06);
    }
  });
});

describe('fitText', () => {
  it('truncates long text to maxChars with an ellipsis', () => {
    const fitted = fitText('a'.repeat(50), 20);
    expect(fitted).toHaveLength(20);
    expect(fitted.endsWith('…')).toBe(true);
  });

  it('leaves short text unchanged', () => {
    expect(fitText('octocat', 20)).toBe('octocat');
    expect(fitText('a'.repeat(20), 20)).toBe('a'.repeat(20));
  });

  it('never splits an emoji in half', () => {
    const fitted = fitText('🚀'.repeat(10), 4);
    expect(Array.from(fitted)).toEqual(['🚀', '🚀', '🚀', '…']);
  });
});

describe('splitStage', () => {
  it('puts text beside the visual in landscape and below it otherwise, all inside the safe area', () => {
    for (const id of Object.keys(FORMATS) as FormatId[]) {
      const layout = getLayout(id);
      const { visual, text } = splitStage(layout);
      for (const rect of [visual, text]) {
        expect(rect.w).toBeGreaterThan(0);
        expect(rect.h).toBeGreaterThan(0);
        expect(rect.x).toBeGreaterThanOrEqual(layout.safe.left);
        expect(rect.y).toBeGreaterThan(layout.safe.top);
        expect(rect.x + rect.w).toBeLessThanOrEqual(layout.width - layout.safe.right + 1e-9);
        expect(rect.y + rect.h).toBeLessThanOrEqual(layout.height - layout.safe.bottom + 1e-9);
      }
      if (layout.orientation === 'landscape') expect(visual.x).toBeGreaterThanOrEqual(text.x + text.w);
      else expect(text.y).toBeGreaterThanOrEqual(visual.y + visual.h);
    }
  });
});
