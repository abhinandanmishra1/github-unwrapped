// Pure layout maths for the shinobi scenes: the mountain trail, the ridges and the map.
import type { DayCount } from '../../lib/stats/types';
import type { Orientation, Rect } from '../layout';
import { seeded } from '../random';

export type TrailPoint = {
  x: number;
  y: number;
  /** Direction of travel in radians. */
  angle: number;
  /** Half the width of the path here in px; it narrows towards the summit. */
  halfWidth: number;
};

export type Lantern = {
  x: number;
  y: number;
  /** Half height of the lantern in px. */
  size: number;
  /** 0 (unlit) to 1 (the busiest day) */
  brightness: number;
  /** 0-11 */
  month: number;
};

/** Times the trail crosses the mountain face on its way up. */
const CROSSINGS = 5;
/** Raw samples taken before the trail is re-spaced evenly. */
const RAW_SAMPLES = 1600;
/** Room at the rect's edges for the largest lantern beside the path. */
const MARGIN = 0.045;

/** `count` points evenly spaced along a switchback trail, from the foot of the rect to its top. */
export function trailPoints(rect: Rect, seed: string, count: number): TrailPoint[] {
  const random = seeded(`trail:${seed}`);
  const wobble = Array.from({ length: 3 }, (_, i) => ({ phase: random() * Math.PI * 2, turns: 2.3 + i * 1.7 }));
  const unit = Math.min(rect.w, rect.h);
  const margin = unit * MARGIN;
  const raw = Array.from({ length: RAW_SAMPLES }, (_, i) => {
    const t = i / (RAW_SAMPLES - 1);
    const sway = wobble.reduce((sum, wave) => sum + Math.sin(wave.phase + t * wave.turns * Math.PI * 2), 0) / 3;
    // Wide sweeps at the foot, tight ones at the summit, which is what makes it read as far away.
    const reach = (rect.w / 2 - margin) * (0.94 - 0.76 * t ** 0.85);
    const x = rect.x + rect.w / 2 - Math.cos(t * CROSSINGS * Math.PI) * reach + sway * reach * 0.06;
    const climb = 1 - (1 - t) ** 1.18;
    return { x, y: rect.y + rect.h - margin - climb * (rect.h - margin * 2), t };
  });

  const travelled = [0];
  for (let i = 1; i < raw.length; i++) {
    travelled.push(travelled[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
  }
  const length = travelled[travelled.length - 1];
  let at = 0;
  return Array.from({ length: count }, (_, i) => {
    const target = (length * i) / Math.max(count - 1, 1);
    while (at < raw.length - 2 && travelled[at + 1] < target) at++;
    const from = raw[at];
    const to = raw[at + 1];
    const between = Math.min(Math.max((target - travelled[at]) / (travelled[at + 1] - travelled[at] || 1), 0), 1);
    const t = from.t + (to.t - from.t) * between;
    return {
      x: from.x + (to.x - from.x) * between,
      y: from.y + (to.y - from.y) * between,
      angle: Math.atan2(to.y - from.y, to.x - from.x),
      halfWidth: unit * (0.025 - 0.011 * t),
    };
  });
}

/**
 * One lantern per day along the trail, January at the foot and December at the summit, on
 * alternating sides. Size and brightness grow with count / max; an empty year hangs unlit.
 */
export function lanternPath(days: DayCount[], rect: Rect, seed: string): Lantern[] {
  const max = days.reduce((best, day) => Math.max(best, day.count), 0);
  const unit = Math.min(rect.w, rect.h);
  const points = trailPoints(rect, seed, days.length);
  return days.map((day, i) => {
    const { x, y, angle, halfWidth } = points[i];
    const ratio = max > 0 ? Math.max(day.count, 0) / max : 0;
    const side = i % 2 === 0 ? 1 : -1;
    return {
      x: x - Math.sin(angle) * halfWidth * side,
      y: y + Math.cos(angle) * halfWidth * side,
      size: unit * (0.006 + 0.0125 * ratio ** 0.8),
      brightness: ratio > 0 ? 0.35 + 0.65 * ratio : 0,
      month: Number(day.date.slice(5, 7)) - 1,
    };
  });
}

/**
 * Skyline of a mountain ridge: y for any x, between `base` (valley) and `base - height` (summit).
 * Steep, uneven peaks about `peakWidth` px apart with rougher detail on their flanks.
 */
export function ridgeLine(
  seed: string,
  { base, height, peakWidth }: { base: number; height: number; peakWidth: number },
): (x: number) => number {
  const random = seeded(`ridge:${seed}`);
  const octaves = [1, 0.36, 0.15, 0.06].map((weight, i) => ({
    weight,
    width: peakWidth / 2.3 ** i,
    values: Array.from({ length: 64 }, () => random()),
  }));
  const total = octaves.reduce((sum, octave) => sum + octave.weight, 0);
  return (x) => {
    let sum = 0;
    octaves.forEach(({ weight, width, values }, i) => {
      const at = x / width + 1000;
      const cell = Math.floor(at);
      const t = at - cell;
      // Linear flanks on the big peaks keep them sharp; the detail is smoothed.
      const eased = i === 0 ? t ** 1.25 : t * t * (3 - 2 * t);
      const from = values[cell % 64];
      const to = values[(cell + 1) % 64];
      sum += weight * (from + (to - from) * eased);
    });
    return base - height * (sum / total);
  };
}

/** Where each village sits on the map: home large in the middle, the rest around it. */
export function villageSpots(area: Rect, orientation: Orientation): { home: Rect; others: Rect[] } {
  if (orientation === 'portrait') {
    const gap = area.h * 0.012;
    const cornerH = area.h * 0.3 - gap;
    const cornerW = area.w * 0.49;
    const right = area.x + area.w - cornerW;
    const low = area.y + area.h - cornerH;
    return {
      home: { x: area.x, y: area.y + cornerH + gap, w: area.w, h: area.h - (cornerH + gap) * 2 },
      others: [
        { x: area.x, y: area.y, w: cornerW, h: cornerH },
        { x: right, y: area.y, w: cornerW, h: cornerH },
        { x: area.x, y: low, w: cornerW, h: cornerH },
        { x: right, y: low, w: cornerW, h: cornerH },
      ],
    };
  }
  const gap = area.w * 0.015;
  const sideW = area.w * (orientation === 'square' ? 0.3 : 0.29);
  const sideH = (area.h - gap) / 2;
  const right = area.x + area.w - sideW;
  const low = area.y + sideH + gap;
  return {
    home: { x: area.x + sideW + gap, y: area.y, w: area.w - (sideW + gap) * 2, h: area.h },
    others: [
      { x: area.x, y: area.y, w: sideW, h: sideH },
      { x: right, y: area.y, w: sideW, h: sideH },
      { x: area.x, y: low, w: sideW, h: sideH },
      { x: right, y: low, w: sideW, h: sideH },
    ],
  };
}
