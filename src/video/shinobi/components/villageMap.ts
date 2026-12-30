// The night map behind the five villages, painted once.
import type { VillageId } from '../../../lib/shinobi/villages';
import type { Rect } from '../../layout';
import { seeded } from '../../random';
import { hazeBand, paintLayer, paperGrain, tint, type Ctx } from '../ink';
import { dimLand, paintLand } from '../terrain';
import { ink } from '../theme';

const { colors } = ink;

export type Land = { id: VillageId; art: Rect };
export type VillageMap = { ground: HTMLCanvasElement; lands: { lit: HTMLCanvasElement; dim: HTMLCanvasElement; art: Rect }[] };

/** Old-map waves: rows of overlapping arcs. */
function waves(ctx: Ctx, w: number, h: number, r: number) {
  ctx.strokeStyle = tint('#7fa9c4', 0.13);
  ctx.lineWidth = r * 0.045;
  for (let row = 0; row * r * 0.5 < h + r; row++) {
    for (let x = (row % 2) * r; x < w + r; x += r * 2) {
      for (const ring of [0.96, 0.66, 0.36]) {
        ctx.beginPath();
        ctx.arc(x, row * r * 0.5, r * ring, Math.PI * 1.17, Math.PI * 1.83);
        ctx.stroke();
      }
    }
  }
}

function coast(random: () => number, { x, y, w, h }: Rect, grow: number): Path2D {
  const path = new Path2D();
  const phases = [random() * 6, random() * 6, random() * 6];
  const point = (i: number) => {
    const a = (i / 90) * Math.PI * 2;
    const rough = 1 + 0.06 * Math.sin(a * 3 + phases[0]) + 0.045 * Math.sin(a * 7 + phases[1]) + 0.022 * Math.sin(a * 17 + phases[2]);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // Between an ellipse and a rectangle, so the land fills its corner of the map.
    const r = 1 / (Math.abs(cos) ** 3 + Math.abs(sin) ** 3) ** (1 / 3);
    return [x + w / 2 + cos * r * rough * (w * 0.53 + grow), y + h / 2 + sin * r * rough * (h * 0.53 + grow)] as const;
  };
  for (let i = 0; i < 90; i++) path.lineTo(...point(i));
  path.closePath();
  return path;
}

export function paintMap(width: number, height: number, spots: Rect[], lands: Land[], seed: string, scale: number): VillageMap {
  const random = seeded(`map:${seed}`);
  const ground = paintLayer(width, height, (ctx) => {
    const water = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.hypot(width, height) * 0.55);
    water.addColorStop(0, '#1d4263');
    water.addColorStop(0.6, '#122c4c');
    water.addColorStop(1, '#0a1730');
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, width, height);
    waves(ctx, width, height, 54 * scale);
    const shores = spots.map((spot, i) => (grow: number) => coast(seeded(`coast:${seed}:${i}`), spot, grow));
    // Ripples first, so that neighbouring shores run together under the land.
    for (const [grow, alpha] of [[34, 0.1], [23, 0.18], [13, 0.3]]) {
      ctx.strokeStyle = tint('#a9cbd8', alpha);
      ctx.lineWidth = 2 * scale;
      for (const shore of shores) ctx.stroke(shore(grow * scale));
    }
    ctx.strokeStyle = '#0a1324';
    ctx.lineWidth = 9 * scale;
    for (const shore of shores) ctx.stroke(shore(0));
    for (const shore of shores) {
      ctx.fillStyle = '#13233a';
      ctx.fill(shore(0));
    }
    for (let i = 0; i < 16; i++) hazeBand(ctx, (random() - 0.3) * width, random() * height, width * (0.3 + random() * 0.5), 34 * scale, '#6e93a8', 0.05 + random() * 0.05);
    paperGrain(ctx, width, height, random, 0.12);
    const vignette = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.45, width / 2, height / 2, Math.hypot(width, height) * 0.56);
    vignette.addColorStop(0, tint('#050a16', 0));
    vignette.addColorStop(1, tint('#050a16', 0.8));
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  });
  return {
    ground,
    lands: lands.map(({ id, art }) => {
      const lit = paintLayer(art.w, art.h, (ctx) => {
        paintLand(ctx, id, art.w, art.h, seeded(`land:${seed}:${id}`));
      });
      const dim = paintLayer(art.w, art.h, (ctx) => {
        ctx.drawImage(lit, 0, 0);
        dimLand(ctx, art.w, art.h);
      });
      return { lit, dim, art };
    }),
  };
}
