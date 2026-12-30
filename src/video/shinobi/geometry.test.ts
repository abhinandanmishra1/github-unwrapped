import { describe, expect, it } from 'vitest';
import { FORMATS, type FormatId } from '../../lib/formats';
import { buildYearDays } from '../../lib/stats/derive';
import { getLayout, splitStage, type Rect } from '../layout';
import { lanternPath, ridgeLine, trailPoints, villageSpots } from './geometry';

const rect: Rect = { x: 65, y: 311, w: 950, h: 900 };
const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];

function expectInside(points: { x: number; y: number }[], area: Rect) {
  for (const { x, y } of points) {
    expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
    expect(x).toBeGreaterThanOrEqual(area.x);
    expect(x).toBeLessThanOrEqual(area.x + area.w);
    expect(y).toBeGreaterThanOrEqual(area.y);
    expect(y).toBeLessThanOrEqual(area.y + area.h);
  }
}

describe('lanternPath', () => {
  it('hangs one finite lantern per day inside the rect, in every format and in a leap year', () => {
    for (const format of FORMAT_IDS) {
      const { visual } = splitStage(getLayout(format));
      for (const [year, length] of [[2026, 365], [2028, 366]] as const) {
        const lanterns = lanternPath(buildYearDays(year, []), visual, 's');
        expect(lanterns).toHaveLength(length);
        expectInside(lanterns, visual);
      }
    }
  });

  it('makes the busiest day the largest and brightest', () => {
    const days = buildYearDays(2026, [
      { date: '2026-02-03', count: 4 },
      { date: '2026-06-10', count: 31 },
      { date: '2026-11-20', count: 12 },
    ]);
    const lanterns = lanternPath(days, rect, 's');
    const busiest = days.findIndex((day) => day.date === '2026-06-10');
    lanterns.forEach((lantern, i) => {
      if (i === busiest) return;
      expect(lantern.size).toBeLessThan(lanterns[busiest].size);
      expect(lantern.brightness).toBeLessThan(lanterns[busiest].brightness);
    });
  });

  it('keeps an all-zero year finite, with every lantern hung but unlit', () => {
    for (const lantern of lanternPath(buildYearDays(2026, []), rect, 's')) {
      expect(Number.isFinite(lantern.size)).toBe(true);
      expect(lantern.size).toBeGreaterThan(0);
      expect(lantern.brightness).toBe(0);
    }
  });

  it('climbs from January at the foot to December at the summit', () => {
    const lanterns = lanternPath(buildYearDays(2026, []), rect, 's');
    expect(lanterns[0].month).toBe(0);
    expect(lanterns.at(-1)?.month).toBe(11);
    expect(lanterns[0].y).toBeGreaterThan(rect.y + rect.h * 0.85);
    expect(lanterns.at(-1)?.y).toBeLessThan(rect.y + rect.h * 0.15);
  });

  it('is the same for the same seed and different for another', () => {
    const days = buildYearDays(2026, [{ date: '2026-03-01', count: 3 }]);
    expect(lanternPath(days, rect, 'a')).toEqual(lanternPath(days, rect, 'a'));
    expect(lanternPath(days, rect, 'a')).not.toEqual(lanternPath(days, rect, 'b'));
  });
});

describe('trailPoints', () => {
  it('spaces its points evenly along the trail', () => {
    const points = trailPoints(rect, 's', 200);
    const gaps = points.slice(1).map((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y));
    expect(Math.max(...gaps) / Math.min(...gaps)).toBeLessThan(1.25);
    expectInside(points, rect);
  });
});

describe('ridgeLine', () => {
  it('stays finite and within its height above the base', () => {
    const line = ridgeLine('s', { base: 900, height: 300, peakWidth: 240 });
    for (let x = -200; x <= 2200; x += 7) {
      expect(line(x)).toBeLessThanOrEqual(900);
      expect(line(x)).toBeGreaterThanOrEqual(600);
    }
  });
});

describe('villageSpots', () => {
  it('gives five separate spots inside the area, with home the widest', () => {
    for (const format of FORMAT_IDS) {
      const layout = getLayout(format);
      const area = { x: 65, y: 200, w: layout.width - 130, h: layout.height - 300 };
      const { home, others } = villageSpots(area, layout.orientation);
      expect(others).toHaveLength(4);
      const spots = [home, ...others];
      for (const spot of spots) {
        expect(spot.x).toBeGreaterThanOrEqual(area.x - 1e-6);
        expect(spot.y).toBeGreaterThanOrEqual(area.y - 1e-6);
        expect(spot.x + spot.w).toBeLessThanOrEqual(area.x + area.w + 1e-6);
        expect(spot.y + spot.h).toBeLessThanOrEqual(area.y + area.h + 1e-6);
      }
      for (const other of others) expect(home.w).toBeGreaterThan(other.w);
      spots.forEach((one, a) => {
        for (const two of spots.slice(a + 1)) {
          const overlapX = Math.min(one.x + one.w, two.x + two.w) - Math.max(one.x, two.x);
          const overlapY = Math.min(one.y + one.h, two.y + two.h) - Math.max(one.y, two.y);
          expect(overlapX <= 1e-6 || overlapY <= 1e-6).toBe(true);
        }
      });
    }
  });
});
