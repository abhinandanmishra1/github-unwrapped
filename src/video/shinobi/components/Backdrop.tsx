import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { seeded } from '../../random';
import { sceneStart, YEAR_FRAMES } from '../../timeline';
import { ridgeLine } from '../geometry';
import { glowSprite, hazeBand, inkRidge, mix, paintLayer, paperGrain, tint, type Ctx } from '../ink';
import { cedar, pagoda, pine } from '../scenery';
import { ink } from '../theme';
import { PaintCanvas } from './PaintCanvas';

const { colors } = ink;

/** Ridge layers are this much wider than the frame so parallax never uncovers an edge. */
const BLEED = 1.24;

type Ridge = { canvas: HTMLCanvasElement; /** Top of the layer in px. */ top: number; depth: number };
type Layers = { sky: HTMLCanvasElement; moon: HTMLCanvasElement; ridges: Ridge[]; haze: HTMLCanvasElement; halo: HTMLCanvasElement };

/** Far to near, as fractions of the frame height; `depth` scales the parallax. */
const RIDGES = [
  { base: 0.62, height: 0.2, peak: 0.34, reach: 0.15, blend: 0.86, depth: 0.12 },
  { base: 0.69, height: 0.17, peak: 0.28, reach: 0.16, blend: 0.66, depth: 0.24 },
  { base: 0.78, height: 0.17, peak: 0.4, reach: 0.17, blend: 0.42, depth: 0.42 },
  { base: 0.87, height: 0.14, peak: 0.33, reach: 0.19, blend: 0.18, depth: 0.66 },
  { base: 0.99, height: 0.13, peak: 0.55, reach: 0.4, blend: 0, depth: 1 },
];

function paintSky(ctx: Ctx, w: number, h: number, random: () => number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#081631');
  sky.addColorStop(0.2, colors.prussian);
  sky.addColorStop(0.42, '#234a6e');
  sky.addColorStop(0.56, '#58788a');
  sky.addColorStop(0.64, mix(colors.dusk, colors.mist, 0.35));
  sky.addColorStop(0.72, colors.dusk);
  sky.addColorStop(1, '#5a4a5c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // Broad horizontal brush marks where the wash pooled.
  for (let i = 0; i < 90; i++) {
    const y = random() * h * 0.75;
    hazeBand(ctx, (random() - 0.4) * w, y, w * (0.4 + random() * 0.9), 2 + random() * h * 0.018, random() < 0.5 ? '#061027' : '#8fb0bd', 0.03 + random() * 0.05);
  }
  // A few cold stars, high up only.
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = tint(colors.moon, 0.2 + random() * 0.55);
    ctx.beginPath();
    ctx.arc(random() * w, random() ** 1.6 * h * 0.36, 0.7 + random() ** 3 * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  paperGrain(ctx, w, h, random, 0.1);
}

function paintMoon(ctx: Ctx, size: number, random: () => number) {
  const r = size / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r * 0.985, 0, Math.PI * 2);
  ctx.clip();
  const face = ctx.createRadialGradient(r * 0.8, r * 0.7, r * 0.1, r, r, r);
  face.addColorStop(0, '#fffbe9');
  face.addColorStop(0.55, colors.moon);
  face.addColorStop(0.85, '#f1d79f');
  face.addColorStop(1, '#e3b87c');
  ctx.fillStyle = face;
  ctx.fillRect(0, 0, size, size);
  // Seas: overlapping blooms of thin grey wash.
  const seas = Array.from({ length: 7 }, () => ({ x: r * (0.45 + random() * 1.1), y: r * (0.35 + random() * 1.1), r: r * (0.16 + random() * 0.26) }));
  for (const sea of seas) {
    for (let k = 0; k < 14; k++) {
      const x = sea.x + (random() - 0.5) * sea.r * 1.5;
      const y = sea.y + (random() - 0.5) * sea.r * 1.1;
      const bloom = ctx.createRadialGradient(x, y, 0, x, y, sea.r * (0.4 + random() * 0.6));
      bloom.addColorStop(0, tint('#a98f6a', 0.075));
      bloom.addColorStop(0.75, tint('#a98f6a', 0.06));
      bloom.addColorStop(1, tint('#a98f6a', 0));
      ctx.fillStyle = bloom;
      ctx.fillRect(0, 0, size, size);
    }
  }
  paperGrain(ctx, size, size, random, 0.09);
  ctx.restore();
}

function paintLayers(w: number, h: number, seed: string): Layers {
  const random = seeded(`backdrop:${seed}`);
  const unit = Math.min(w, h);
  const wide = w * BLEED;
  const sky = paintLayer(w, h, (ctx) => paintSky(ctx, w, h, random));
  const moonSize = unit * 1.12;
  const moon = paintLayer(moonSize, moonSize, (ctx) => paintMoon(ctx, moonSize, random));
  const ridges = RIDGES.map(({ base, height, peak, reach, blend, depth }, i) => {
    const top = Math.floor((base - height) * h) - unit * 0.14;
    const line = ridgeLine(`${seed}:${i}`, { base: base * h - top, height: height * h, peakWidth: unit * peak });
    const color = mix(colors.sumi, colors.mist, blend);
    const nearest = i === RIDGES.length - 1;
    const canvas = paintLayer(wide, h - top, (ctx) => {
      if (i === 2) {
        for (let k = 0; k < 2; k++) {
          const x = wide * (0.22 + 0.5 * k + random() * 0.14);
          pagoda(ctx, x, line(x) + unit * 0.02, unit * (0.1 + random() * 0.03), k === 0 ? 4 : 3, mix(color, colors.sumi, 0.35), colors.lantern);
        }
      }
      if (i === 3) {
        for (let k = 0; k < 90; k++) {
          const x = random() * wide;
          cedar(ctx, x, line(x) + unit * 0.02, unit * (0.022 + random() * 0.035), mix(color, colors.sumi, random() * 0.4));
        }
      }
      if (nearest) {
        for (let k = 0; k < 5; k++) {
          const x = wide * (0.06 + k * 0.22 + random() * 0.06);
          pine(ctx, x, line(x) + unit * 0.02, unit * (0.1 + random() * 0.09), random() < 0.5 ? -0.5 : 0.5, color, random);
        }
      }
      inkRidge(ctx, wide, line, {
        depth: h * reach,
        color,
        haze: nearest ? colors.sumi : mix(colors.mist, colors.dusk, 0.3 + i * 0.07),
        random,
        rim: i > 0 ? colors.moon : undefined,
      });
      if (nearest) {
        // The foreground is solid ink all the way down: text sits on it.
        const floor = ctx.createLinearGradient(0, (base - height * 0.6) * h - top, 0, base * h - top);
        floor.addColorStop(0, tint(colors.sumi, 0));
        floor.addColorStop(1, colors.sumi);
        ctx.fillStyle = floor;
        ctx.fillRect(0, 0, wide, h - top);
      }
    });
    return { canvas, top, depth };
  });
  const haze = paintLayer(w * 1.6, unit * 0.2, (ctx) => {
    for (let k = 0; k < 9; k++) {
      hazeBand(ctx, random() * w * 0.9, unit * (0.03 + random() * 0.14), w * (0.35 + random() * 0.6), unit * (0.012 + random() * 0.034), '#d9dfd6', 0.12 + random() * 0.14);
    }
  });
  return { sky, moon, ridges, haze, halo: glowSprite('#ffe9b8', '#fff6da') };
}

const training = sceneStart('training');
const map = sceneStart('villages');

/** Where the moon stands, as fractions of the frame, moving as the journey does. */
function moonAt(frame: number, landscape: boolean): { x: number; y: number } {
  const move = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) } as const;
  const stops = [0, 30, training - 8, training + 18, map, map + 60];
  const x = landscape ? [0.5, 0.5, 0.5, 0.69, 0.69, 0.76] : [0.54, 0.54, 0.54, 0.6, 0.6, 0.68];
  const y = landscape ? [0.52, 0.47, 0.45, 0.4, 0.36, 0.34] : [0.38, 0.34, 0.33, 0.29, 0.26, 0.22];
  return { x: interpolate(frame, stops, x, move), y: interpolate(frame, stops, y, move) };
}

function drawBackdrop(ctx: Ctx, layers: Layers, w: number, h: number, frame: number) {
  const unit = Math.min(w, h);
  ctx.drawImage(layers.sky, 0, 0);

  const moon = moonAt(frame, w > h);
  const mx = moon.x * w;
  const my = moon.y * h;
  const size = layers.moon.width;
  const breathe = 1 + 0.015 * Math.sin(frame / 38);
  const halo = size * 1.12 * breathe;
  ctx.globalAlpha = 0.6;
  ctx.drawImage(layers.halo, mx - halo, my - halo, halo * 2, halo * 2);
  ctx.globalAlpha = 1;
  ctx.drawImage(layers.moon, mx - size / 2, my - size / 2);

  // Haze drifts across the moon's face and through the valleys.
  const drift = (speed: number, y: number, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.drawImage(layers.haze, -w * 0.3 + ((frame * speed) % (w * 0.6)) - w * 0.3 * Math.sign(speed), y);
    ctx.globalAlpha = 1;
  };
  drift(0.35, my + size * 0.12, 0.8);

  const travel = w * (BLEED - 1);
  for (const [i, ridge] of layers.ridges.entries()) {
    // One slow pan over the whole video, plus a gentle rise at the start.
    const pan = (frame / YEAR_FRAMES) * travel * ridge.depth;
    const settle = interpolate(frame, [0, 34], [unit * 0.05 * ridge.depth, 0], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
    ctx.drawImage(ridge.canvas, -pan, ridge.top + settle);
    if (i < 3) drift(i % 2 === 0 ? -0.22 : 0.3, h * RIDGES[i].base + settle, 0.75);
  }
}

/** The shinobi night: a giant moon over ridges of ink wash. Takes the video's own frame number. */
export function Backdrop({ seed }: { seed: string }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: colors.prussian, overflow: 'hidden' }}>
      <PaintCanvas
        width={width}
        height={height}
        paintKey={`backdrop:${seed}`}
        prepare={() => paintLayers(width, height, seed)}
        draw={(ctx, layers) => drawBackdrop(ctx, layers, width, height, frame)}
      />
    </AbsoluteFill>
  );
}
