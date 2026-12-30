// The training mountain: painted once, then its lanterns are lit frame by frame.
import type { Rect } from '../../layout';
import { seeded } from '../../random';
import { ridgeLine, type Lantern, type TrailPoint } from '../geometry';
import { brushStroke, drawGlow, glowSprite, hazeBand, inkRidge, mix, paintLayer, tint, type Ctx } from '../ink';
import { cedar, gate, pagoda } from '../scenery';
import { ink } from '../theme';

const { colors } = ink;

export type Mountain = {
  canvas: HTMLCanvasElement;
  /** Extra px painted above and below the frame. */
  bleed: number;
  glow: HTMLCanvasElement;
  summit: { x: number; y: number; h: number };
};

/** Slopes that hold the trail: a broad cone with a craggy skyline, its top just above the last bend. */
function mountainLine(rect: Rect, seed: string): (x: number) => number {
  const cx = rect.x + rect.w / 2;
  const crags = ridgeLine(`${seed}:crags`, { base: 0, height: rect.h * 0.13, peakWidth: rect.w * 0.13 });
  return (x) => {
    const out = Math.abs(x - cx) / (rect.w * 0.5);
    // Flat enough at the top for a shrine, then falling away in a concave sweep.
    const fall = Math.max(0, out - 0.17) ** 0.86 * 0.74;
    return rect.y - rect.h * 0.01 + rect.h * fall + crags(x) * Math.min(out * 2.2, 1);
  };
}

/** Paints the mountain around `trail`; below `clearFrom` it gives way to what is behind it. */
export function paintMountain(
  width: number,
  height: number,
  { rect, trail, clearFrom, seed }: { rect: Rect; trail: TrailPoint[]; clearFrom: number; seed: string },
): Mountain {
  const random = seeded(`mountain:${seed}`);
  const unit = Math.min(rect.w, rect.h);
  const bleed = Math.round(unit * 0.12);
  const line = mountainLine(rect, seed);
  const summit = { x: rect.x + rect.w / 2, y: line(rect.x + rect.w / 2) + unit * 0.012, h: unit * 0.21 };

  const canvas = paintLayer(width, height + bleed * 2, (ctx) => {
    ctx.translate(0, bleed);
    const rock = mix(colors.sumi, '#27425c', 0.55);
    pagoda(ctx, summit.x, summit.y, summit.h, 5, colors.sumi, tint(colors.lantern, 0.3));
    inkRidge(ctx, width, line, { depth: rect.h * 1.05, color: rock, haze: mix(colors.sumi, colors.prussian, 0.5), random, rim: colors.moon });

    // Folds in the rock: long dry-brush strokes that fan down from the summit.
    for (let i = 0; i < 64; i++) {
      const lean = (i / 63) * 2 - 1 + (random() - 0.5) * 0.1;
      const from = 0.06 + random() * 0.62;
      const length = 0.16 + random() * 0.3;
      const path = Array.from({ length: 22 }, (_, k) => {
        const down = from + (length * k) / 21;
        const x = summit.x + lean * rect.w * 0.62 * down ** 0.92 + Math.sin(k * 0.7 + i) * unit * 0.006;
        return { x, y: Math.max(rect.y + rect.h * down, line(x) + unit * 0.012) };
      });
      const dark = random() < 0.62;
      brushStroke(ctx, path, { width: (t) => unit * (0.016 + 0.05 * t), color: dark ? colors.sumi : '#6f93a8', alpha: dark ? 0.42 : 0.13, bristles: 12, dryness: 0.8, random });
    }

    // The trail: worn pale earth between dark verges.
    const spine = trail.filter((_, i) => i % 3 === 0);
    const widthAt = (t: number) => trail[Math.round(t * (trail.length - 1))].halfWidth;
    brushStroke(ctx, spine, { width: (t) => widthAt(t) * 3.4, color: colors.sumi, alpha: 0.6, bristles: 16, dryness: 0, random });
    brushStroke(ctx, spine, { width: (t) => widthAt(t) * 1.7, color: '#9c9a86', alpha: 0.5, bristles: 12, dryness: 0.25, random });

    // Woods on the open slopes, kept off the trail.
    const trees = Array.from({ length: 330 }, () => ({ x: random() * width, down: random() ** 0.8, h: unit * (0.03 + random() * 0.035) }))
      .map((tree) => ({ ...tree, y: line(tree.x) + unit * 0.02 + tree.down * rect.h * 0.95 }))
      .filter(({ x, y, h }) => y < rect.y + rect.h * 1.02 && !trail.some((point, i) => i % 6 === 0 && Math.abs(point.x - x) < h * 0.5 + point.halfWidth * 2.4 && point.y > y - h * 1.1 - point.halfWidth && point.y < y + point.halfWidth * 2.6))
      .sort((a, b) => a.y - b.y);
    for (const { x, y, h } of trees) cedar(ctx, x, y, h, mix(colors.sumi, '#24425a', 0.15 + random() * 0.4));

    gate(ctx, trail[0].x + unit * 0.012, trail[0].y + unit * 0.03, unit * 0.13, colors.vermilion);
    for (let i = 0; i < 7; i++) {
      const y = rect.y + rect.h * (0.3 + random() * 0.6);
      hazeBand(ctx, (random() - 0.3) * width, y, width * (0.4 + random() * 0.5), unit * (0.012 + random() * 0.03), colors.mist, 0.07 + random() * 0.08);
    }
    // Dark below, where the count stands in the stacked layouts, then open to the foreground again.
    const foot = ctx.createLinearGradient(0, rect.y + rect.h * 0.96, 0, rect.y + rect.h * 1.14);
    foot.addColorStop(0, tint(colors.sumi, 0));
    foot.addColorStop(1, tint(colors.sumi, 0.92));
    ctx.fillStyle = foot;
    ctx.fillRect(0, rect.y + rect.h * 0.96, width, height + bleed);
    const opening = ctx.createLinearGradient(0, clearFrom, 0, clearFrom + unit * 0.12);
    opening.addColorStop(0, tint(colors.sumi, 0));
    opening.addColorStop(1, colors.sumi);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = opening;
    ctx.fillRect(0, clearFrom, width, height + bleed);
  });
  return { canvas, bleed, glow: glowSprite('#ff7a24', '#ffc873'), summit };
}

/** A paper lantern: ribbed body between two dark caps. */
function drawLantern(ctx: Ctx, x: number, y: number, size: number, lit: number) {
  const w = size * 0.8;
  ctx.fillStyle = lit > 0 ? mix('#d9601f', '#ffd88a', Math.min(lit, 1)) : '#4d6076';
  ctx.beginPath();
  ctx.ellipse(x, y, w, size, 0, 0, Math.PI * 2);
  ctx.fill();
  if (size < 8) return;
  // Brighter where the flame sits.
  ctx.fillStyle = tint('#fffbe8', lit * 0.75);
  ctx.beginPath();
  ctx.ellipse(x, y + size * 0.12, w * 0.55, size * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tint('#a8441a', 0.4);
  ctx.lineWidth = size * 0.05;
  for (const t of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(x - w * Math.sqrt(1 - t * t), y + size * t);
    ctx.lineTo(x + w * Math.sqrt(1 - t * t), y + size * t);
    ctx.stroke();
  }
  ctx.fillStyle = colors.sumi;
  ctx.fillRect(x - w * 0.4, y - size * 1.06, w * 0.8, size * 0.17);
  ctx.fillRect(x - w * 0.4, y + size * 0.9, w * 0.8, size * 0.17);
}

export function drawLanterns(
  ctx: Ctx,
  { glow, summit }: Mountain,
  lanterns: Lantern[],
  { progress, frame, summit: beacon }: { progress: number; frame: number; summit: number },
): void {
  const reached = progress * (lanterns.length - 1);
  const states = lanterns.map((lantern, i) => {
    // Lit as the runner passes, with a flare that settles.
    const since = progress <= 0 ? -1 : reached - i;
    const on = Math.min(Math.max((since + 1) / 5, 0), 1);
    const flare = 1 + 0.7 * Math.max(0, 1 - Math.abs(since - 4) / 7);
    const flicker = 0.93 + 0.07 * Math.sin(frame * 0.31 + i * 2.4);
    return { ...lantern, on, flare, lit: on * lantern.brightness * flicker };
  });
  ctx.globalCompositeOperation = 'lighter';
  for (const { x, y, size, lit, flare } of states) {
    if (lit > 0) drawGlow(ctx, glow, x, y, size * (3 + 2.6 * lit) * flare, lit * 0.42 * flare);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (const { x, y, size, lit, on, flare } of states) drawLantern(ctx, x, y, size * (on > 0 && on < 1 ? 1 : 1 + (flare - 1) * 0.35), lit);

  if (beacon <= 0) return;
  // The shrine lights up when the year is complete.
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 1 + 0.05 * Math.sin(frame * 0.2);
  drawGlow(ctx, glow, summit.x, summit.y - summit.h * 0.4, summit.h * 1.5 * beacon * pulse, 0.8 * beacon);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = beacon;
  pagoda(ctx, summit.x, summit.y, summit.h, 5, mix(colors.sumi, '#7a2a12', 0.5), '#fff0bd');
  ctx.globalAlpha = 1;
}
