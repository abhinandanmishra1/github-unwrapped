// The five villages' lands, painted as small prints in the colours of their element.
import { VILLAGES, type VillageId } from '../../lib/shinobi/villages';
import { ridgeLine } from './geometry';
import { hazeBand, inkRidge, mix, tint, type Ctx } from './ink';
import { cedar, gate, pagoda, pine } from './scenery';
import { ink } from './theme';

const { sumi } = ink.colors;

type Scene = {
  ctx: Ctx;
  w: number;
  h: number;
  /** Size that buildings scale with. */
  unit: number;
  random: () => number;
  colors: { primary: string; glow: string; deep: string };
};

/** Hidden Leaf: tiled towers in a cedar forest, lit from below. */
function forest({ ctx, w, h, unit, random, colors }: Scene) {
  for (let i = 0; i < 2; i++) {
    const line = ridgeLine(`forest:${i}`, { base: h * (0.72 + i * 0.12), height: h * 0.3, peakWidth: unit * 0.7 });
    inkRidge(ctx, w, line, { depth: h * 0.4, color: mix(colors.deep, sumi, 0.2 + i * 0.3), haze: mix(colors.primary, colors.deep, 0.55), random });
    for (let k = 0; k < w / unit * 16; k++) {
      const x = random() * w;
      cedar(ctx, x, line(x) + unit * 0.03, unit * (0.1 + random() * 0.12), mix(colors.deep, sumi, 0.45 + i * 0.3));
    }
  }
  const ground = h * 0.86;
  pagoda(ctx, w * 0.5, ground, unit * 0.74, 4, sumi, colors.glow);
  for (const [x, size, tiers] of [[-0.42, 0.42, 2], [0.4, 0.46, 3], [-0.86, 0.3, 2], [0.84, 0.32, 2]] as const) {
    pagoda(ctx, w * 0.5 + x * unit, ground + unit * 0.04, unit * size, tiers, sumi, colors.glow);
  }
  for (let k = 0; k < w / unit * 9; k++) cedar(ctx, random() * w, h * (0.99 + random() * 0.06), unit * (0.14 + random() * 0.14), sumi);
}

/** Hidden Sand: square clay towers with banners among wind-combed dunes. */
function dunes({ ctx, w, h, unit, random, colors }: Scene) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    // Gusts curl over at their ends.
    const x = random() * w * 0.8;
    const y = h * (0.12 + random() * 0.38);
    const length = unit * (0.4 + random() * 0.6);
    const curl = unit * (0.05 + random() * 0.05);
    ctx.strokeStyle = tint(colors.glow, 0.25 + random() * 0.3);
    ctx.lineWidth = unit * 0.014;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + length * 0.4, y - curl, x + length * 0.7, y + curl * 0.8, x + length, y);
    ctx.arc(x + length, y - curl, curl, Math.PI / 2, -Math.PI * 0.8, true);
    ctx.stroke();
  }
  // Rounded towers of sun-dried clay, with roof beams poking out and a banner on a pole.
  const towerAt = (x: number, base: number, size: number) => {
    const half = size * 0.19;
    ctx.strokeStyle = sumi;
    ctx.lineWidth = size * 0.022;
    ctx.beginPath();
    ctx.moveTo(x, base - size);
    ctx.lineTo(x, base - size * 1.4);
    for (const dy of [0.36, 0.66]) {
      ctx.moveTo(x - half * 1.45, base - size * dy);
      ctx.lineTo(x + half * 1.45, base - size * dy);
    }
    ctx.stroke();
    ctx.fillStyle = sumi;
    ctx.beginPath();
    ctx.moveTo(x - half * 1.35, base);
    ctx.quadraticCurveTo(x - half * 0.9, base - size * 0.5, x - half * 0.86, base - size * 0.82);
    ctx.bezierCurveTo(x - half * 0.8, base - size * 1.04, x + half * 0.8, base - size * 1.04, x + half * 0.86, base - size * 0.82);
    ctx.quadraticCurveTo(x + half * 0.9, base - size * 0.5, x + half * 1.35, base);
    ctx.fill();
    ctx.fillStyle = colors.glow;
    for (const [dx, dy] of [[-0.5, 0.76], [0, 0.76], [0.5, 0.76], [-0.28, 0.5], [0.28, 0.5]]) {
      ctx.beginPath();
      ctx.arc(x + dx * half, base - dy * size, size * 0.028, Math.PI, 0);
      ctx.lineTo(x + dx * half + size * 0.028, base - dy * size + size * 0.055);
      ctx.lineTo(x + dx * half - size * 0.028, base - dy * size + size * 0.055);
      ctx.fill();
    }
    ctx.fillStyle = colors.glow;
    ctx.beginPath();
    ctx.moveTo(x, base - size * 1.4);
    ctx.bezierCurveTo(x + size * 0.12, base - size * 1.46, x + size * 0.2, base - size * 1.3, x + size * 0.4, base - size * 1.37);
    ctx.bezierCurveTo(x + size * 0.22, base - size * 1.24, x + size * 0.12, base - size * 1.34, x, base - size * 1.27);
    ctx.fill();
  };
  const dune = (i: number) => {
    const phase = random() * 6;
    const line = (x: number) => h * (0.62 + i * 0.12) + Math.sin((x / unit) * 1.5 + phase) * h * 0.06 - Math.abs(Math.sin((x / unit) * 0.8 + phase)) * h * 0.07;
    inkRidge(ctx, w, line, { depth: h * 0.3, color: mix(colors.primary, colors.deep, 0.35 + i * 0.25), haze: mix(colors.deep, sumi, 0.2 + i * 0.25), random, rim: colors.glow });
  };
  dune(0);
  towerAt(w * 0.5 - unit * 0.5, h * 0.76, unit * 0.36);
  towerAt(w * 0.5 + unit * 0.52, h * 0.78, unit * 0.42);
  dune(1);
  towerAt(w * 0.5, h * 0.88, unit * 0.56);
  dune(2);
}

/** Hidden Mist: a pavilion on stilts over scalloped waves, half lost in fog. */
function sea({ ctx, w, h, unit, random, colors }: Scene) {
  const far = ridgeLine('sea', { base: h * 0.62, height: h * 0.34, peakWidth: unit * 0.5 });
  inkRidge(ctx, w, far, { depth: h * 0.3, color: mix(colors.deep, colors.primary, 0.25), haze: mix(colors.primary, colors.glow, 0.35), random });
  for (let i = 0; i < 5; i++) hazeBand(ctx, (random() - 0.2) * w, h * (0.42 + i * 0.05), w * 0.8, h * 0.05, colors.glow, 0.35);
  const deck = h * 0.7;
  ctx.fillStyle = sumi;
  ctx.fillRect(w * 0.5 - unit * 0.42, deck, unit * 0.84, unit * 0.035);
  for (let i = 0; i < 6; i++) ctx.fillRect(w * 0.5 + unit * (-0.38 + i * 0.148), deck, unit * 0.02, h * 0.3);
  pagoda(ctx, w * 0.5, deck, unit * 0.6, 3, sumi, colors.glow);
  // A low arched bridge to the shore.
  ctx.strokeStyle = sumi;
  ctx.lineWidth = unit * 0.035;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 + unit * 0.4, deck + unit * 0.02);
  ctx.quadraticCurveTo(w * 0.5 + unit * 0.72, deck - unit * 0.14, w * 0.5 + unit * 1.04, deck + unit * 0.06);
  ctx.stroke();
  const scale = unit * 0.13;
  for (let row = 0; row * scale * 0.42 < h * 0.4; row++) {
    const y = h * 0.8 + row * scale * 0.42;
    for (let x = (row % 2) * scale - scale; x < w + scale; x += scale * 2) {
      for (const [r, color] of [[1, mix(colors.deep, colors.primary, 0.5 - row * 0.09)], [0.74, colors.glow], [0.66, colors.deep], [0.38, colors.primary]] as const) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y + scale * 0.6, scale * r, Math.PI, 0);
        ctx.fill();
      }
    }
  }
}

/** Hidden Cloud: shrines on stone pillars above the clouds, under a fork of lightning. */
function spires({ ctx, w, h, unit, random, colors }: Scene) {
  const bolt = (x: number, tall: number, width: number) => {
    let at = { x, y: -4 };
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    while (at.y < tall) {
      at = { x: at.x + (random() - 0.5) * unit * 0.24, y: at.y + unit * (0.06 + random() * 0.09) };
      ctx.lineTo(at.x, at.y);
    }
    ctx.lineJoin = 'miter';
    for (const [k, color] of [[5, tint(colors.primary, 0.3)], [2.4, tint(colors.glow, 0.6)], [1, '#ffffff']] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * k;
      ctx.stroke();
    }
  };
  bolt(w * 0.5 + unit * 0.34, h * 0.62, unit * 0.012);
  bolt(w * 0.5 - unit * 0.7, h * 0.5, unit * 0.008);
  const pillar = (x: number, top: number, half: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - half, top);
    for (let k = 1; k <= 6; k++) ctx.lineTo(x - half * (1 + k * 0.05 + random() * 0.14), top + ((h * 1.05 - top) * k) / 6);
    for (let k = 6; k >= 1; k--) ctx.lineTo(x + half * (1 + k * 0.05 + random() * 0.14), top + ((h * 1.05 - top) * k) / 6);
    ctx.lineTo(x + half, top);
    ctx.fill();
  };
  for (let i = 0; i < Math.ceil(w / unit) * 3; i++) pillar(random() * w, h * (0.42 + random() * 0.24), unit * (0.05 + random() * 0.04), mix(colors.deep, colors.primary, 0.22));
  for (const [dx, top, half, size, tiers] of [[-0.5, 0.58, 0.075, 0.26, 2], [0.52, 0.52, 0.075, 0.26, 2], [0, 0.44, 0.1, 0.34, 3]] as const) {
    pillar(w * 0.5 + dx * unit, h * top, unit * half, sumi);
    pagoda(ctx, w * 0.5 + dx * unit, h * top + 1, unit * size, tiers, sumi, colors.glow);
  }
  // A sea of rolling cloud.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < (w / unit) * 9; i++) {
      const r = unit * (0.07 + random() * 0.09);
      const x = random() * w;
      const y = h * (0.86 + row * 0.07) + random() * h * 0.03;
      ctx.fillStyle = mix(mix(colors.primary, colors.deep, 0.35 + row * 0.25), colors.glow, 0.12);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = tint(colors.glow, 0.4);
      ctx.lineWidth = unit * 0.008;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.96, Math.PI * 1.05, Math.PI * 1.8);
      ctx.stroke();
    }
  }
}

/** Hidden Stone: a gated wall of cut stone between stepped mesas. */
function mesas({ ctx, w, h, unit, random, colors }: Scene) {
  const mesa = (x: number, half: number, top: number, color: string, rim: string) => {
    const steps = 4;
    for (let k = steps - 1; k >= 0; k--) {
      const y = top + ((h - top) * k) / steps;
      const reach = half * (1 + k * 0.24);
      ctx.fillStyle = mix(color, sumi, k * 0.09);
      ctx.fillRect(x - reach, y, reach * 2, h - y);
      ctx.fillStyle = rim;
      ctx.fillRect(x - reach, y, reach * 2, unit * 0.014);
      ctx.strokeStyle = tint(sumi, 0.35);
      ctx.lineWidth = unit * 0.01;
      for (let c = 0; c < 5; c++) {
        const cx = x - reach + random() * reach * 2;
        ctx.beginPath();
        ctx.moveTo(cx, y + unit * 0.02);
        ctx.lineTo(cx + (random() - 0.5) * unit * 0.03, y + unit * (0.06 + random() * 0.1));
        ctx.stroke();
      }
    }
  };
  for (let i = 0; i < Math.ceil(w / unit) * 2; i++) mesa(random() * w, unit * (0.12 + random() * 0.12), h * (0.42 + random() * 0.16), mix(colors.deep, colors.primary, 0.35), tint(colors.glow, 0.35));
  mesa(w * 0.5 - unit * 0.62, unit * 0.2, h * 0.36, colors.deep, tint(colors.glow, 0.7));
  mesa(w * 0.5 + unit * 0.64, unit * 0.22, h * 0.44, colors.deep, tint(colors.glow, 0.7));
  const wall = h * 0.68;
  pagoda(ctx, w * 0.5, wall + 2, unit * 0.4, 2, sumi, colors.glow);
  ctx.fillStyle = sumi;
  ctx.fillRect(0, wall, w, h - wall);
  const block = unit * 0.13;
  ctx.strokeStyle = tint(colors.primary, 0.4);
  ctx.lineWidth = unit * 0.007;
  for (let row = 0; wall + row * block * 0.6 < h; row++) {
    for (let x = (row % 2) * block * -0.5; x < w; x += block) ctx.strokeRect(x, wall + row * block * 0.6, block, block * 0.6);
  }
  ctx.fillStyle = colors.glow;
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - unit * 0.1, wall + h * 0.09, unit * 0.2, h, [unit * 0.1, unit * 0.1, 0, 0]);
  ctx.fill();
  gate(ctx, w * 0.5, h * 0.99, unit * 0.34, sumi);
  pine(ctx, w * 0.5 + unit * 0.42, wall + 2, unit * 0.24, 0.5, sumi, random);
}

const LANDS: Record<VillageId, (scene: Scene) => void> = { leaf: forest, sand: dunes, mist: sea, cloud: spires, stone: mesas };

/** Paints a village's land into a `w` by `h` layer with the ragged sides of a broad brush. */
export function paintLand(ctx: Ctx, id: VillageId, w: number, h: number, random: () => number): void {
  const { colors } = VILLAGES[id];
  const unit = Math.min(w, h * 1.3) * 0.8;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, mix(colors.deep, sumi, 0.45));
  sky.addColorStop(0.45, mix(colors.deep, colors.primary, 0.6));
  sky.addColorStop(0.75, mix(colors.primary, colors.glow, 0.6));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w / 2, h * 0.62, 0, w / 2, h * 0.62, unit * 0.9);
  glow.addColorStop(0, tint(colors.glow, 0.85));
  glow.addColorStop(1, tint(colors.glow, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  LANDS[id]({ ctx, w, h, unit, random, colors });

  // Keep only what a stack of horizontal brush strokes would have covered.
  ctx.globalCompositeOperation = 'destination-in';
  ctx.strokeStyle = '#000';
  ctx.lineCap = 'round';
  const rows = 20;
  const row = h / rows;
  ctx.beginPath();
  for (let i = 0; i < rows; i++) {
    const edge = i === 0 || i === rows - 1 ? 0.1 : 0;
    ctx.moveTo(row + w * (edge + random() ** 1.6 * 0.085), (i + 0.5) * row);
    ctx.lineTo(w - row - w * (edge + random() ** 1.6 * 0.085), (i + 0.5) * row);
  }
  ctx.lineWidth = row * 1.05;
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}

/** The same land asleep: drained of its colour and sunk into the night. */
export function dimLand(ctx: Ctx, w: number, h: number): void {
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#1b2b45';
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
