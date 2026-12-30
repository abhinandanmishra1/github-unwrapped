// The website's night village: terraces of lit houses under a full moon, with the fighters on its roofs.
import { AbsoluteFill, useVideoConfig } from 'remotion';
import { FIGHTERS, type FighterId } from '../../src/lib/battle/fighters';
import { Figure } from '../../src/video/battle/components/Figure';
import { POSES } from '../../src/video/battle/poses';
import { seeded } from '../../src/video/random';
import { PaintCanvas } from '../../src/video/shinobi/components/PaintCanvas';
import { drawGlow, glowSprite, hazeBand, inkRidge, mix, paintLayer, paperGrain, tint, type Ctx } from '../../src/video/shinobi/ink';
import { cedar, gate, pagoda } from '../../src/video/shinobi/scenery';
import { ridgeLine } from '../../src/video/shinobi/geometry';
import { ink } from '../../src/video/shinobi/theme';

const { sumi, prussian, mist, dusk, moon: moonlight, lantern, vermilion } = ink.colors;

type Plan = {
  moon: { x: number; y: number; r: number };
  /** Where the lowest and the highest terrace lie, as a share of the height, and how far they climb to the right. */
  terraces: { top: number; bottom: number; climb: number };
  /** The great tower, standing before the moon. */
  tower: { x: number; h: number };
  roofs: { x: number; y: number; w: number }[];
  people: { id: FighterId; pose: keyof typeof POSES; x: number; y: number; size: number; left?: boolean }[];
};

const PLANS: Record<'wide' | 'tall', Plan> = {
  wide: {
    moon: { x: 0.735, y: 0.37, r: 0.27 },
    terraces: { top: 0.6, bottom: 0.86, climb: 0.13 },
    tower: { x: 0.755, h: 0.47 },
    roofs: [
      { x: 0.47, y: 0.865, w: 0.36 },
      { x: 0.93, y: 0.825, w: 0.34 },
      { x: 0.06, y: 0.9, w: 0.3 },
    ],
    people: [
      { id: 'dusk', pose: 'leap', x: 0.615, y: 0.42, size: 0.17 },
      { id: 'ember', pose: 'stance', x: 0.43, y: 0.861, size: 0.2 },
      { id: 'tide', pose: 'focus', x: 0.52, y: 0.861, size: 0.2 },
      { id: 'volt', pose: 'stance', x: 0.875, y: 0.82, size: 0.21, left: true },
      { id: 'gale', pose: 'victory', x: 0.955, y: 0.82, size: 0.2, left: true },
    ],
  },
  tall: {
    moon: { x: 0.7, y: 0.52, r: 0.15 },
    terraces: { top: 0.7, bottom: 0.9, climb: 0.05 },
    tower: { x: 0.72, h: 0.27 },
    roofs: [
      { x: 0.2, y: 0.905, w: 0.7 },
      { x: 0.86, y: 0.885, w: 0.6 },
    ],
    people: [
      { id: 'dusk', pose: 'leap', x: 0.5, y: 0.565, size: 0.11 },
      { id: 'ember', pose: 'stance', x: 0.12, y: 0.901, size: 0.12 },
      { id: 'tide', pose: 'focus', x: 0.33, y: 0.901, size: 0.12 },
      { id: 'volt', pose: 'stance', x: 0.82, y: 0.88, size: 0.12, left: true },
    ],
  },
};

/** A tiled house with paper windows, `w` across its walls and standing on `y`. */
function house(ctx: Ctx, x: number, y: number, w: number, { wall, rim, lit, floors, random }: { wall: string; rim: string; lit: number; floors: number; random: () => number }) {
  const h = w * 0.42;
  for (let floor = 0; floor < floors; floor++) {
    const width = w * (1 - floor * 0.24);
    const base = y - floor * h * 1.32;
    ctx.fillStyle = wall;
    ctx.fillRect(x - width / 2, base - h, width, h + 2);
    const panes = Math.max(2, Math.round(width / (h * 0.62)));
    const pane = (width * 0.86) / panes;
    for (let i = 0; i < panes; i++) {
      if (random() > lit) continue;
      const px = x - width * 0.43 + i * pane;
      ctx.fillStyle = random() < 0.7 ? '#ffb95c' : '#ffd98d';
      ctx.fillRect(px + pane * 0.12, base - h * 0.74, pane * 0.76, h * 0.5);
      ctx.fillStyle = wall;
      ctx.fillRect(px + pane * 0.48, base - h * 0.74, pane * 0.06, h * 0.5);
      ctx.fillRect(px + pane * 0.12, base - h * 0.52, pane * 0.76, h * 0.05);
    }
    // The roof: deep eaves that lift at their corners.
    const eave = width * 0.68;
    const top = base - h - h * 0.62;
    ctx.beginPath();
    ctx.moveTo(x - eave, base - h * 1.1);
    ctx.quadraticCurveTo(x - width * 0.46, base - h * 1.06, x - width * 0.32, top);
    ctx.lineTo(x + width * 0.32, top);
    ctx.quadraticCurveTo(x + width * 0.46, base - h * 1.06, x + eave, base - h * 1.1);
    ctx.quadraticCurveTo(x + width * 0.5, base - h * 0.86, x, base - h * 0.88);
    ctx.quadraticCurveTo(x - width * 0.5, base - h * 0.86, x - eave, base - h * 1.1);
    ctx.fillStyle = mix(wall, sumi, 0.45);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(1, w * 0.016);
    ctx.beginPath();
    ctx.moveTo(x - width * 0.32, top);
    ctx.lineTo(x + width * 0.32, top);
    ctx.quadraticCurveTo(x + width * 0.46, base - h * 1.06, x + eave, base - h * 1.1);
    ctx.stroke();
  }
}

/** A cherry tree in flower. */
function blossom(ctx: Ctx, x: number, y: number, size: number, shade: number, random: () => number) {
  ctx.strokeStyle = sumi;
  ctx.lineCap = 'round';
  for (const [dx, width] of [[0, 0.07], [-0.24, 0.04], [0.26, 0.04]] as const) {
    ctx.lineWidth = size * width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx * size * 0.2, y - size * 0.4, x + dx * size, y - size * 0.62);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const angle = random() * Math.PI * 2;
    const reach = Math.sqrt(random());
    ctx.fillStyle = mix(['#f2b9b4', '#e89a98', '#fbdcd3', '#c9777c'][Math.floor(random() * 4)], sumi, shade);
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * reach * size * 0.5, y - size * 0.74 + Math.sin(angle) * reach * size * 0.3, size * (0.035 + random() * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A great roof close by, its tiles running down to the lower edge. */
function nearRoof(ctx: Ctx, x: number, y: number, w: number, bottom: number) {
  const half = w / 2;
  const slope = () => {
    ctx.beginPath();
    ctx.moveTo(x - half, y);
    ctx.lineTo(x + half, y);
    ctx.quadraticCurveTo(x + half * 1.1, y + (bottom - y) * 0.6, x + half * 1.6, bottom);
    ctx.lineTo(x - half * 1.6, bottom);
    ctx.quadraticCurveTo(x - half * 1.1, y + (bottom - y) * 0.6, x - half, y);
  };
  slope();
  ctx.fillStyle = '#161b2c';
  ctx.fill();
  ctx.save();
  slope();
  ctx.clip();
  ctx.strokeStyle = '#3c4a68';
  ctx.lineWidth = w * 0.004;
  const tiles = 34;
  for (let i = 0; i <= tiles; i++) {
    const t = i / tiles - 0.5;
    ctx.beginPath();
    ctx.moveTo(x + t * w, y);
    ctx.quadraticCurveTo(x + t * w * 1.1, y + (bottom - y) * 0.6, x + t * w * 1.6, bottom);
    ctx.stroke();
  }
  ctx.restore();
  // The ridge, with an upturned end tile either side.
  const thick = w * 0.03;
  ctx.fillStyle = '#0c0f1a';
  ctx.beginPath();
  ctx.moveTo(x - half - thick, y - thick * 1.4);
  ctx.quadraticCurveTo(x - half, y - thick * 0.2, x - half + thick * 1.6, y - thick * 0.4);
  ctx.lineTo(x + half - thick * 1.6, y - thick * 0.4);
  ctx.quadraticCurveTo(x + half, y - thick * 0.2, x + half + thick, y - thick * 1.4);
  ctx.lineTo(x + half + thick * 0.7, y + thick * 0.7);
  ctx.lineTo(x - half - thick * 0.7, y + thick * 0.7);
  ctx.fill();
  ctx.strokeStyle = '#d9c79a';
  ctx.lineWidth = w * 0.004;
  ctx.beginPath();
  ctx.moveTo(x - half + thick * 1.6, y - thick * 0.4);
  ctx.lineTo(x + half - thick * 1.6, y - thick * 0.4);
  ctx.stroke();
}

function paint(ctx: Ctx, w: number, h: number, { moon, terraces, tower, roofs }: Plan) {
  const random = seeded('village');
  const unit = Math.min(w, h);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  const horizon = terraces.top;
  sky.addColorStop(0, '#070f24');
  sky.addColorStop(horizon * 0.45, prussian);
  sky.addColorStop(horizon * 0.8, '#26486b');
  sky.addColorStop(horizon, mix(dusk, mist, 0.45));
  sky.addColorStop(1, sumi);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) hazeBand(ctx, (random() - 0.4) * w, random() * h * horizon, w * (0.3 + random() * 0.8), 2 + random() * unit * 0.02, random() < 0.5 ? '#061027' : '#6f93a8', 0.03 + random() * 0.05);
  for (let i = 0; i < 170; i++) {
    ctx.fillStyle = tint(moonlight, 0.2 + random() * 0.6);
    ctx.beginPath();
    ctx.arc(random() * w, random() ** 1.4 * h * horizon * 0.8, unit * (0.0006 + random() ** 3 * 0.0018), 0, Math.PI * 2);
    ctx.fill();
  }

  // The moon and its halo.
  const mx = moon.x * w;
  const my = moon.y * h;
  const r = moon.r * h;
  drawGlow(ctx, glowSprite('#ffe9b8', '#fff6da'), mx, my, r * 2.3, 0.75);
  const face = ctx.createRadialGradient(mx - r * 0.2, my - r * 0.3, r * 0.1, mx, my, r);
  face.addColorStop(0, '#fffbe9');
  face.addColorStop(0.6, moonlight);
  face.addColorStop(1, '#efcf95');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(mx, my, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 80; i++) {
    const x = mx + (random() - 0.6) * r * 1.5;
    const y = my + (random() - 0.6) * r * 1.4;
    const spot = r * (0.1 + random() * 0.2);
    const sea = ctx.createRadialGradient(x, y, 0, x, y, spot);
    sea.addColorStop(0, tint('#a98f6a', 0.08));
    sea.addColorStop(1, tint('#a98f6a', 0));
    ctx.fillStyle = sea;
    ctx.fillRect(x - spot, y - spot, spot * 2, spot * 2);
  }
  ctx.restore();

  for (let i = 0; i < 3; i++) {
    const line = ridgeLine(`village:${i}`, { base: h * (horizon - 0.02 + i * 0.03), height: Math.min(h * 0.2, w * 0.16) * (1 - i * 0.2), peakWidth: unit * (0.5 - i * 0.08) });
    inkRidge(ctx, w, line, { depth: h * 0.16, color: mix(sumi, mist, 0.62 - i * 0.17), haze: mix(mist, dusk, 0.35 + i * 0.1), random, rim: moonlight });
    for (let k = 0; i > 0 && k < (w / unit) * 40; k++) {
      const x = random() * w;
      cedar(ctx, x, line(x) + unit * 0.012, unit * (0.014 + random() * 0.02), mix(sumi, mist, 0.5 - i * 0.17));
    }
  }

  // Terraces of houses, far to near.
  const rows = 6;
  const glow = glowSprite(lantern, '#fff0c4');
  for (let row = 0; row < rows; row++) {
    const near = row / (rows - 1);
    const phase = random() * 9;
    const line = (x: number) => h * (terraces.top + (terraces.bottom - terraces.top) * near ** 0.9 - terraces.climb * (1 - near * 0.75) * (x / w) ** 1.6) + Math.sin((x / w) * 7 + phase) * h * 0.008;
    const shade = mix(mix(sumi, mist, 0.34), sumi, near ** 0.7);
    if (row === 2) {
      const x = tower.x * w;
      pagoda(ctx, x, line(x) + unit * 0.02, h * tower.h, 5, mix(shade, sumi, 0.75), lantern);
      pagoda(ctx, x + unit * 0.34, line(x + unit * 0.34) + unit * 0.02, h * tower.h * 0.5, 3, mix(shade, sumi, 0.6), lantern);
      pagoda(ctx, x - unit * 0.42, line(x - unit * 0.42) + unit * 0.02, h * tower.h * 0.42, 3, mix(shade, sumi, 0.6), lantern);
    }
    const size = unit * (0.036 + near * 0.075);
    for (let x = -size + random() * size; x < w + size; x += size * (1.25 + random() * 0.75)) {
      const y = line(x);
      if (random() < 0.16) {
        if (random() < 0.55) blossom(ctx, x, y + size * 0.1, size * 1.15, 0.5 - near * 0.2, random);
        else for (let k = 0; k < 4; k++) cedar(ctx, x + (k - 1.5) * size * 0.26, y + size * 0.1, size * (0.9 + random() * 0.7), mix(shade, sumi, 0.5));
        continue;
      }
      drawGlow(ctx, glow, x, y - size * 0.2, size * 1.5, 0.12 + near * 0.12);
      house(ctx, x, y + size * 0.06, size * (0.85 + random() * 0.4), { wall: mix(shade, '#4a2f2a', 0.24), rim: tint(moonlight, 0.62 - near * 0.2), lit: 0.72, floors: random() < 0.34 ? 2 : 1, random });
    }
    // The terrace's own ground, with a wall of stone catching the light.
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) ctx.lineTo(x, line(x) + size * 0.02);
    ctx.lineTo(w, h);
    const ground = ctx.createLinearGradient(0, h * (terraces.top - terraces.climb), 0, h);
    ground.addColorStop(0, mix(shade, mist, 0.12));
    ground.addColorStop(1, mix(shade, sumi, 0.6));
    ctx.fillStyle = ground;
    ctx.fill();
    // Lanterns strung along the street.
    for (let x = random() * size; x < w; x += size * (0.8 + random() * 0.5)) {
      const y = line(x) + size * 0.2;
      drawGlow(ctx, glow, x, y, size * 0.34, 0.7);
      ctx.fillStyle = random() < 0.35 ? vermilion : '#ffcf7a';
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.04, size * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (row < rows - 1) for (let k = 0; k < 3; k++) hazeBand(ctx, (random() - 0.3) * w, h * (terraces.top + (terraces.bottom - terraces.top) * near) + size * 0.4, w * (0.4 + random() * 0.5), size * (0.18 + random() * 0.2), '#c9c4bd', 0.12 * (1 - near) + 0.03);
  }
  if (w > h) gate(ctx, w * 0.245, h * 0.925, unit * 0.17, '#a52a17');

  for (const roof of roofs) nearRoof(ctx, roof.x * w, roof.y * h, roof.w * w, h * 1.02);
  // The page goes on below in plain ink.
  const floor = ctx.createLinearGradient(0, h * 0.88, 0, h);
  floor.addColorStop(0, tint(sumi, 0));
  floor.addColorStop(1, sumi);
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);
  paperGrain(ctx, w, h, random, 0.07);
}

export function Village({ shape }: { shape: 'wide' | 'tall' }) {
  const { width: w, height: h } = useVideoConfig();
  const plan = PLANS[shape];
  return (
    <AbsoluteFill>
      <PaintCanvas width={w} height={h} paintKey={shape} prepare={() => paintLayer(w, h, (ctx) => paint(ctx, w, h, plan))} draw={(ctx, layer) => ctx.drawImage(layer, 0, 0)} />
      {plan.people.map(({ id, pose, x, y, size, left }) => (
        <div key={id} style={{ position: 'absolute', left: x * w - (size * h) / 2, top: y * h - size * h * 0.94, transform: `scaleX(${left ? -1 : 1})`, filter: 'brightness(0.86) drop-shadow(0 0 7px #ffdf9b66)' }}>
          <Figure fighter={FIGHTERS[id]} pose={POSES[pose]} size={size * h} time={2} />
        </div>
      ))}
    </AbsoluteFill>
  );
}
