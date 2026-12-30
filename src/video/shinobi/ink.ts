// Canvas ink-wash primitives. Everything is a pure function of its arguments and a seeded random.

export type Ctx = CanvasRenderingContext2D;
export type Point = { x: number; y: number };

/** "#rrggbb" with an alpha of 0..1, for gradients that fade to the same hue. */
export function tint(hex: string, alpha: number): string {
  const value = Math.round(Math.min(Math.max(alpha, 0), 1) * 255);
  return hex + value.toString(16).padStart(2, '0');
}

/** Blends two "#rrggbb" colours. */
export function mix(from: string, to: string, t: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(channel(from, i) + (channel(to, i) - channel(from, i)) * t).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Paints once into an offscreen canvas that can then be drawn every frame. */
export function paintLayer(width: number, height: number, paint: (ctx: Ctx) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  const ctx = canvas.getContext('2d');
  if (ctx) paint(ctx);
  return canvas;
}

/** Soft round glow, painted once and drawn at any size. */
export function glowSprite(color: string, core = '#ffffff'): HTMLCanvasElement {
  return paintLayer(128, 128, (ctx) => {
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, tint(core, 0.95));
    glow.addColorStop(0.16, tint(color, 0.7));
    glow.addColorStop(0.45, tint(color, 0.2));
    glow.addColorStop(1, tint(color, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
  });
}

export function drawGlow(ctx: Ctx, sprite: HTMLCanvasElement, x: number, y: number, radius: number, alpha: number): void {
  if (alpha <= 0) return;
  ctx.globalAlpha = Math.min(alpha, 1);
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

/** Fine paper fibres and speckle over an area; `strength` is the alpha of the darkest marks. */
export function paperGrain(ctx: Ctx, width: number, height: number, random: () => number, strength: number): void {
  const tile = paintLayer(256, 256, (grain) => {
    const image = grain.createImageData(256, 256);
    for (let i = 0; i < image.data.length; i += 4) {
      const light = random() < 0.5 ? 0 : 255;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = light;
      image.data[i + 3] = random() ** 2 * strength * 255;
    }
    grain.putImageData(image, 0, 0);
  });
  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern) {
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
  }
  const fibres = Math.round((width * height) / 9000);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < fibres; i++) {
    const x = random() * width;
    const y = random() * height;
    const angle = random() * Math.PI;
    const length = 8 + random() * 30;
    ctx.strokeStyle = random() < 0.5 ? tint('#ffffff', strength * 1.3) : tint('#000000', strength);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(angle) * length * 0.5 + random() * 8,
      y + Math.sin(angle) * length * 0.5 + random() * 8,
      x + Math.cos(angle) * length,
      y + Math.sin(angle) * length,
    );
    ctx.stroke();
  }
}

/**
 * A mountain in ink wash: darkest along the skyline, turning to `haze` about `depth` px below it,
 * with soft strokes down the flanks. Slopes facing the moon catch `rim` light when given.
 */
export function inkRidge(
  ctx: Ctx,
  width: number,
  line: (x: number) => number,
  { depth, color, haze, solid = true, random, rim }: {
    depth: number;
    color: string;
    haze: string;
    /** Whether the haze hides what is behind it or lets it through, as thin wash on paper does. */
    solid?: boolean;
    random: () => number;
    rim?: string;
  },
): void {
  const { height } = ctx.canvas;
  const skyline = new Path2D();
  skyline.moveTo(0, line(0));
  for (let x = 2; x <= width + 2; x += 2) skyline.lineTo(x, line(x));
  const flank = new Path2D(skyline);
  flank.lineTo(width + 2, height);
  flank.lineTo(0, height);

  ctx.save();
  ctx.clip(flank);
  const step = 4;
  let streak = 0;
  for (let x = 0; x < width; x += step) {
    const top = Math.floor(Math.min(line(x), line(x + step))) - 1;
    // Neighbouring columns drift apart in density, like a loaded brush pulled downward.
    streak = streak * 0.95 + (random() - 0.5) * 0.13;
    const reach = depth * (1 + streak);
    const wash = ctx.createLinearGradient(0, top, 0, top + reach);
    wash.addColorStop(0, color);
    wash.addColorStop(0.25, solid ? mix(color, haze, 0.22) : tint(mix(color, haze, 0.22), 0.85));
    wash.addColorStop(0.7, solid ? mix(color, haze, 0.78) : tint(mix(color, haze, 0.78), 0.4));
    wash.addColorStop(1, solid ? haze : tint(haze, 0));
    ctx.fillStyle = wash;
    ctx.fillRect(x, top, step, height - top);
  }

  ctx.lineCap = 'round';
  const strokes = Math.round(width / 9);
  for (let i = 0; i < strokes; i++) {
    const x = random() * width;
    const slope = line(x + 20) - line(x - 20);
    const lean = (slope > 0 ? 1 : -1) * (0.15 + random() * 0.4);
    const start = line(x) - 2 + random() * depth * 0.1;
    const length = depth * (0.1 + random() * 0.26);
    ctx.strokeStyle = tint(color, 0.05 + random() * 0.14);
    ctx.lineWidth = depth * (0.008 + random() * 0.03);
    ctx.beginPath();
    ctx.moveTo(x, start);
    ctx.quadraticCurveTo(x + lean * length * 0.25, start + length * 0.6, x + lean * length, start + length);
    ctx.stroke();
  }
  ctx.restore();

  if (!rim) return;
  ctx.lineWidth = 2.4;
  for (let x = 0; x < width; x += 3) {
    // Only slopes that rise to the right here face the moon.
    const lit = Math.max(0, line(x) - line(x + 3)) / 3;
    if (lit <= 0) continue;
    ctx.strokeStyle = tint(rim, Math.min(lit, 1) * 0.5);
    ctx.beginPath();
    ctx.moveTo(x, line(x) + 1);
    ctx.lineTo(x + 3.5, line(x + 3.5) + 1);
    ctx.stroke();
  }
}

/** A dry-brush stroke: parallel bristles along a path, breaking up where the brush runs out. */
export function brushStroke(
  ctx: Ctx,
  path: Point[],
  { width, color, alpha = 1, bristles = 26, dryness = 0.35, random }: {
    /** Full width in px, or a function of the 0..1 position along the path. */
    width: number | ((t: number) => number);
    color: string;
    alpha?: number;
    bristles?: number;
    /** 0 is a solid stroke, 1 mostly gaps. */
    dryness?: number;
    random: () => number;
  },
): void {
  const widthAt = typeof width === 'function' ? width : () => width;
  const last = path.length - 1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let b = 0; b < bristles; b++) {
    const across = (b + 0.5) / bristles - 0.5;
    const edge = 1 - Math.abs(across) * 1.1;
    const from = Math.floor(random() * 0.03 * last);
    const to = last - Math.floor(random() ** 2 * dryness * 0.5 * last);
    ctx.strokeStyle = tint(color, alpha * (0.35 + 0.65 * random()) * (0.45 + 0.55 * edge));
    let drawing = false;
    ctx.beginPath();
    for (let i = from; i <= to; i++) {
      const before = path[Math.max(i - 1, 0)];
      const after = path[Math.min(i + 1, last)];
      const angle = Math.atan2(after.y - before.y, after.x - before.x);
      const offset = across * widthAt(i / last);
      const x = path[i].x - Math.sin(angle) * offset;
      const y = path[i].y + Math.cos(angle) * offset;
      if (random() < dryness * 0.12) {
        drawing = false;
        continue;
      }
      if (drawing) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      drawing = true;
    }
    ctx.lineWidth = Math.max(0.8, (widthAt(0.4) / bristles) * 1.9);
    ctx.stroke();
  }
}

/** Long flat bands of haze with rounded ends, as on old folding screens, soft above and below. */
export function hazeBand(ctx: Ctx, x: number, y: number, length: number, thickness: number, color: string, alpha: number): void {
  const wash = ctx.createLinearGradient(x, 0, x + length, 0);
  wash.addColorStop(0, tint(color, 0));
  wash.addColorStop(0.25, tint(color, alpha / HAZE_PASSES));
  wash.addColorStop(0.75, tint(color, alpha / HAZE_PASSES));
  wash.addColorStop(1, tint(color, 0));
  ctx.fillStyle = wash;
  for (let i = 1; i <= HAZE_PASSES; i++) {
    const h = (thickness * 1.5 * i) / HAZE_PASSES;
    ctx.beginPath();
    ctx.roundRect(x + (HAZE_PASSES - i) * h * 0.4, y - h / 2, Math.max(length - (HAZE_PASSES - i) * h * 0.8, h), h, h / 2);
    ctx.fill();
  }
}

/** Stacked passes that soften a band's edge. */
const HAZE_PASSES = 7;
