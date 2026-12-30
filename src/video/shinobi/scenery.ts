// Silhouettes of the generic buildings and trees that stand on the ridges, drawn with (x, y) at
// the middle of their base.
import type { Ctx } from './ink';

/** One curved, upswept roof: `w` across the eaves. */
function roof(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  ctx.moveTo(x - w * 0.54, y - h * 0.12);
  ctx.quadraticCurveTo(x - w * 0.3, y - h * 0.14, x - w * 0.14, y - h);
  ctx.lineTo(x + w * 0.14, y - h);
  ctx.quadraticCurveTo(x + w * 0.3, y - h * 0.14, x + w * 0.54, y - h * 0.12);
  ctx.quadraticCurveTo(x + w * 0.4, y + h * 0.16, x + w * 0.3, y + h * 0.14);
  ctx.lineTo(x - w * 0.3, y + h * 0.14);
  ctx.quadraticCurveTo(x - w * 0.4, y + h * 0.16, x - w * 0.54, y - h * 0.12);
  ctx.fill();
}

/** A tiered tower `h` px tall with a finial. Windows are lit when `light` is given. */
export function pagoda(ctx: Ctx, x: number, y: number, h: number, tiers: number, color: string, light?: string): void {
  const tierH = (h * 0.84) / tiers;
  for (let i = 0; i < tiers; i++) {
    const shrink = 1 - (i / tiers) * 0.42;
    const base = y - i * tierH;
    const w = h * (tiers > 2 ? 0.42 : 0.6) * shrink;
    ctx.fillStyle = color;
    ctx.fillRect(x - w * 0.27, base - tierH * 0.72, w * 0.54, tierH * 0.74);
    if (light) {
      ctx.fillStyle = light;
      const paneW = w * 0.11;
      for (const offset of [-0.17, -0.055, 0.06]) ctx.fillRect(x + w * offset, base - tierH * 0.42, paneW, tierH * 0.3);
    }
    ctx.fillStyle = color;
    roof(ctx, x, base - tierH * 0.6, w, tierH * 0.46);
  }
  const top = y - h * 0.84 - tierH * 0.02;
  ctx.fillRect(x - h * 0.006, top - h * 0.16, h * 0.012, h * 0.17);
  for (let i = 0; i < 3; i++) ctx.fillRect(x - h * (0.018 - i * 0.004), top - h * (0.05 + i * 0.03), h * (0.036 - i * 0.008), h * 0.008);
}

/** A plain wooden gate `h` px tall with a gently curved lintel. */
export function gate(ctx: Ctx, x: number, y: number, h: number, color: string): void {
  const w = h * 1.02;
  const post = h * 0.085;
  ctx.fillStyle = color;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * w * 0.4 - post * 0.6, y);
    ctx.lineTo(x + side * w * 0.36 - post * 0.5, y - h * 0.86);
    ctx.lineTo(x + side * w * 0.36 + post * 0.5, y - h * 0.86);
    ctx.lineTo(x + side * w * 0.4 + post * 0.6, y);
    ctx.fill();
  }
  ctx.fillRect(x - w * 0.45, y - h * 0.68, w * 0.9, h * 0.075);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.6, y - h);
  ctx.quadraticCurveTo(x, y - h * 0.86, x + w * 0.6, y - h);
  ctx.lineTo(x + w * 0.55, y - h * 0.87);
  ctx.quadraticCurveTo(x, y - h * 0.77, x - w * 0.55, y - h * 0.87);
  ctx.fill();
}

/** A windswept pine: a leaning trunk with flat, layered pads of needles. */
export function pine(ctx: Ctx, x: number, y: number, h: number, lean: number, color: string, random: () => number): void {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  const at = (t: number) => ({ x: x + lean * h * (t ** 1.6) * 0.5 + Math.sin(t * 5) * h * 0.03, y: y - h * t });
  for (let i = 0; i < 10; i++) {
    const from = at(i / 10);
    const to = at((i + 1) / 10);
    ctx.lineWidth = h * 0.055 * (1.05 - i / 10);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
  const pads = 6;
  for (let i = 0; i < pads; i++) {
    const t = 0.4 + (i / (pads - 1)) * 0.6;
    const trunk = at(t);
    const side = i % 2 === 0 ? 1 : -1;
    const reach = h * (0.36 - 0.24 * (t - 0.4)) * (i === pads - 1 ? 0 : 1);
    const cx = trunk.x + side * reach * 0.62;
    const cy = trunk.y - h * 0.02;
    ctx.lineWidth = h * 0.014;
    ctx.beginPath();
    ctx.moveTo(trunk.x, trunk.y + h * 0.04);
    ctx.lineTo(cx, cy);
    ctx.stroke();
    const w = h * (0.3 - 0.13 * (t - 0.4));
    for (let k = 0; k < 9; k++) {
      ctx.beginPath();
      ctx.ellipse(cx + (random() - 0.5) * w * 1.3, cy - random() * h * 0.045, w * (0.2 + random() * 0.16), h * (0.022 + random() * 0.016), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A sharp conifer for the forests on the flanks. */
export function cedar(ctx: Ctx, x: number, y: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  for (let i = 1; i <= 5; i++) {
    const w = h * 0.055 * i;
    ctx.lineTo(x + w, y - h + (h * i) / 5.4);
    ctx.lineTo(x + w * 0.55, y - h + (h * i) / 5.6);
  }
  ctx.lineTo(x, y);
  for (let i = 5; i >= 1; i--) {
    const w = h * 0.055 * i;
    ctx.lineTo(x - w * 0.55, y - h + (h * i) / 5.6);
    ctx.lineTo(x - w, y - h + (h * i) / 5.4);
  }
  ctx.fill();
}

/** One tier of a great tower coming in from the left edge; `w` reaches the tip of its eaves. */
function towerRoof(ctx: Ctx, y: number, w: number, h: number, color: string, rim: string): void {
  const ridge = w * 0.66;
  const skyline = () => {
    ctx.beginPath();
    ctx.moveTo(-9, y);
    ctx.lineTo(ridge - h * 0.12, y);
    ctx.quadraticCurveTo(ridge + h * 0.02, y - h * 0.03, ridge + h * 0.08, y - h * 0.2);
    ctx.quadraticCurveTo(ridge + h * 0.2, y, ridge + h * 0.1, y + h * 0.14);
    ctx.quadraticCurveTo(w * 0.8, y + h * 0.66, w, y + h * 0.6);
  };
  skyline();
  ctx.quadraticCurveTo(w * 0.92, y + h * 0.9, w * 0.78, y + h * 0.92);
  ctx.lineTo(-9, y + h * 0.92);
  ctx.fillStyle = color;
  ctx.fill();
  // Ribs of tile fanning down to the eaves, lit from the moon's side.
  ctx.strokeStyle = rim;
  ctx.lineWidth = h * 0.014;
  ctx.globalAlpha *= 0.32;
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12;
    ctx.beginPath();
    ctx.moveTo(ridge * t, y + h * 0.1);
    ctx.quadraticCurveTo(ridge * t + h * 0.03, y + h * 0.6, w * 0.92 * t, y + h * 0.84);
    ctx.stroke();
  }
  ctx.globalAlpha /= 0.32;
  ctx.lineWidth = h * 0.024;
  skyline();
  ctx.stroke();
}

/** The side of a great tower at the left edge, its paper windows lit. `y` is the top roof's ridge. */
export function tower(ctx: Ctx, y: number, w: number, bottom: number, color: string, rim: string, light: string): void {
  const h = w * 0.42;
  const pitch = h * 1.72;
  for (let i = Math.ceil((bottom - y) / pitch); i >= 0; i--) {
    const top = y + i * pitch;
    const eaves = w * (1 + i * 0.1);
    const wall = eaves * 0.66;
    ctx.fillStyle = color;
    ctx.fillRect(-9, top + h * 0.7, wall, pitch);
    const pane = h * 0.44;
    for (let x = wall - h * 0.62; x > -pane; x -= pane * 1.22) {
      ctx.fillStyle = light;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(x, top + h * 1.02, pane, h * 0.46);
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      for (let k = 1; k < 4; k++) ctx.fillRect(x + (pane * k) / 4 - h * 0.008, top + h, h * 0.016, h * 0.5);
      ctx.fillRect(x, top + h * 1.23, pane, h * 0.018);
    }
    towerRoof(ctx, top, eaves, h, color, rim);
  }
}
