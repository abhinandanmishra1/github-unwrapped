// The village's mission board: weathered planks under a tiled roof, painted once.
import type { Rect } from '../../layout';
import { seeded } from '../../random';
import { brushStroke, glowSprite, mix, paintLayer, paperGrain, tint, type Ctx } from '../ink';
import { ink } from '../theme';

const { colors } = ink;
const WOOD = '#4a2d22';

export type MissionBoard = { canvas: HTMLCanvasElement; glow: HTMLCanvasElement };

/** A long tiled roof seen from the front; `eaves` is where its lower edge meets the posts. */
function longRoof(ctx: Ctx, x: number, eaves: number, w: number, h: number) {
  const top = eaves - h;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(x - h * 0.5, eaves - h * 0.1);
    ctx.quadraticCurveTo(x + h * 0.5, eaves - h * 0.16, x + h * 1.05, top);
    ctx.lineTo(x + w - h * 1.05, top);
    ctx.quadraticCurveTo(x + w - h * 0.5, eaves - h * 0.16, x + w + h * 0.5, eaves - h * 0.1);
    ctx.quadraticCurveTo(x + w + h * 0.2, eaves + h * 0.12, x + w, eaves + h * 0.1);
    ctx.lineTo(x, eaves + h * 0.1);
    ctx.quadraticCurveTo(x - h * 0.2, eaves + h * 0.12, x - h * 0.5, eaves - h * 0.1);
    ctx.closePath();
  };
  outline();
  ctx.fillStyle = colors.sumi;
  ctx.fill();
  ctx.save();
  outline();
  ctx.clip();
  ctx.strokeStyle = tint(colors.moon, 0.2);
  ctx.lineWidth = h * 0.018;
  const ribs = Math.round(w / (h * 0.24));
  for (let i = 0; i <= ribs; i++) {
    const t = i / ribs;
    ctx.beginPath();
    ctx.moveTo(x + h * 1.05 + (w - h * 2.1) * t, top);
    ctx.lineTo(x - h * 0.3 + (w + h * 0.6) * t, eaves + h * 0.1);
    ctx.stroke();
  }
  ctx.restore();
  // The ridge beam catches the moon, and round tile ends line the eaves.
  ctx.fillStyle = colors.sumi;
  ctx.fillRect(x + h * 0.95, top - h * 0.12, w - h * 1.9, h * 0.16);
  ctx.strokeStyle = tint(colors.moon, 0.65);
  ctx.lineWidth = h * 0.03;
  ctx.beginPath();
  ctx.moveTo(x + h * 0.95, top - h * 0.12);
  ctx.lineTo(x + w - h * 0.95, top - h * 0.12);
  ctx.stroke();
  for (let i = 0; i <= ribs; i++) {
    ctx.fillStyle = mix(colors.sumi, '#4a5a70', 0.6);
    ctx.beginPath();
    ctx.arc(x + (w * i) / ribs, eaves + h * 0.03, h * 0.075, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function paintMissionBoard(width: number, height: number, board: Rect, scale: number, seed: string): MissionBoard {
  const random = seeded(`board:${seed}`);
  const { x, y, w, h } = board;
  const canvas = paintLayer(width, height, (ctx) => {
    const post = 30 * scale;
    // Posts run on down into the dark foreground.
    for (const px of [x + post * 0.4, x + w - post * 1.4]) {
      const wood = ctx.createLinearGradient(px, 0, px + post, 0);
      wood.addColorStop(0, '#160e10');
      wood.addColorStop(0.35, mix(WOOD, colors.sumi, 0.25));
      wood.addColorStop(1, '#120c10');
      ctx.fillStyle = wood;
      ctx.fillRect(px, y, post, height - y);
    }
    ctx.save();
    ctx.shadowColor = '#04060dcc';
    ctx.shadowBlur = 40 * scale;
    ctx.fillStyle = mix(WOOD, colors.sumi, 0.6);
    ctx.fillRect(x, y, w, h);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const planks = Math.max(5, Math.round(h / (92 * scale)));
    const plankH = h / planks;
    for (let i = 0; i < planks; i++) {
      const py = y + i * plankH;
      ctx.fillStyle = mix(WOOD, colors.sumi, 0.36 + random() * 0.24);
      ctx.fillRect(x, py, w, plankH);
      for (let k = 0; k < 7; k++) {
        const gy = py + plankH * (0.1 + random() * 0.8);
        const from = x + random() * w * 0.5;
        const length = w * (0.25 + random() * 0.5);
        const path = Array.from({ length: 16 }, (_, j) => ({ x: from + (length * j) / 15, y: gy + Math.sin(j * 0.6 + k) * plankH * 0.03 }));
        brushStroke(ctx, path, { width: plankH * 0.1, color: random() < 0.6 ? '#150d0f' : '#8a5a3c', alpha: 0.32, bristles: 4, dryness: 0.7, random });
      }
      ctx.fillStyle = '#0b080c';
      ctx.fillRect(x, py + plankH - 3 * scale, w, 3 * scale);
      ctx.fillStyle = tint('#c98f62', 0.16);
      ctx.fillRect(x, py, w, 1.6 * scale);
    }
    // Shade under the roof and lamplight from the middle.
    const shade = ctx.createLinearGradient(0, y, 0, y + 130 * scale);
    shade.addColorStop(0, '#05060ccc');
    shade.addColorStop(1, '#05060c00');
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, w, 130 * scale);
    const lamp = ctx.createRadialGradient(x + w / 2, y + h * 0.45, 0, x + w / 2, y + h * 0.45, Math.max(w, h) * 0.62);
    lamp.addColorStop(0, tint(colors.lantern, 0.3));
    lamp.addColorStop(1, tint(colors.lantern, 0));
    ctx.fillStyle = lamp;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-atop';
    paperGrain(ctx, width, height, random, 0.09);
    ctx.globalCompositeOperation = 'source-over';
    longRoof(ctx, x - 26 * scale, y + 12 * scale, w + 52 * scale, 70 * scale);
  });
  return { canvas, glow: glowSprite('#ff8a2e', '#ffd489') };
}

/** One paper lantern hanging from the eaves. */
export function drawBoardLantern(ctx: Ctx, glow: HTMLCanvasElement, x: number, y: number, size: number, frame: number): void {
  const swing = Math.sin(frame * 0.06 + x) * 0.05;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);
  ctx.fillStyle = colors.sumi;
  ctx.fillRect(-size * 0.02, 0, size * 0.04, size * 0.4);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.5 + 0.06 * Math.sin(frame * 0.33 + x);
  ctx.drawImage(glow, -size * 2.2, size - size * 2.2, size * 4.4, size * 4.4);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#ffb65c';
  ctx.beginPath();
  ctx.ellipse(0, size, size * 0.44, size * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffedbb';
  ctx.beginPath();
  ctx.ellipse(0, size * 1.06, size * 0.25, size * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tint('#a8441a', 0.55);
  ctx.lineWidth = size * 0.025;
  for (const t of [-0.6, -0.3, 0, 0.3, 0.6]) {
    ctx.beginPath();
    ctx.ellipse(0, size + size * 0.56 * t, size * 0.44 * Math.sqrt(1 - t * t), size * 0.05, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = colors.sumi;
  ctx.fillRect(-size * 0.2, size * 0.38, size * 0.4, size * 0.1);
  ctx.fillRect(-size * 0.2, size * 1.52, size * 0.4, size * 0.1);
  ctx.restore();
}
