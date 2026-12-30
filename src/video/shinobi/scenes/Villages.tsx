import { useMemo } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { shinobiProfile } from '../../../lib/shinobi/profile';
import { VILLAGES } from '../../../lib/shinobi/villages';
import { getLayout, type Rect } from '../../layout';
import { rise, riseIn, sceneFade } from '../../motion';
import type { UnwrappedProps } from '../../Unwrapped';
import { Flash, shake } from '../components/Impact';
import { PaintCanvas } from '../components/PaintCanvas';
import { Petals } from '../components/Petals';
import { VillageLabel, type VillageCard } from '../components/VillageLabel';
import { paintMap, type VillageMap } from '../components/villageMap';
import { villageSpots } from '../geometry';
import { drawGlow, glowSprite, tint, type Ctx } from '../ink';
import { inkShadow, languagesTitle, lineSize } from '../lettering';
import { ink } from '../theme';
import { villageWakes } from '../timing';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const RAYS = 16;
/** The age of a land that never wakes. */
const ASLEEP = -1000;

/** How far a land has woken: 0 asleep to 1 lit, with `age` frames since its beat. */
type Waking = { age: number; lit: number };

function drawLands(
  ctx: Ctx,
  { map, glows }: { map: VillageMap; glows: HTMLCanvasElement[] },
  cards: VillageCard[],
  wakings: Waking[],
  frame: number,
) {
  ctx.drawImage(map.ground, 0, 0);
  // Home (drawn first, under its neighbours' edges) throws light across the whole map.
  const home = cards.findIndex((card) => card.isHome);
  const homeArt = map.lands[home].art;
  const blaze = wakings[home].lit;
  const cx = homeArt.x + homeArt.w / 2;
  const cy = homeArt.y + homeArt.h * 0.55;
  if (blaze > 0) {
    const far = Math.max(ctx.canvas.width, ctx.canvas.height) * 0.62;
    const { primary, glow } = VILLAGES[cards[home].id].colors;
    ctx.globalCompositeOperation = 'lighter';
    const beam = ctx.createRadialGradient(cx, cy, 0, cx, cy, far);
    beam.addColorStop(0, tint(glow, 0.42 * blaze));
    beam.addColorStop(0.5, tint(primary, 0.13 * blaze));
    beam.addColorStop(1, tint(primary, 0));
    ctx.fillStyle = beam;
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * Math.PI * 2 + frame * 0.004;
      const half = 0.05 + 0.045 * Math.sin(i * 2.3 + 1);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - half) * far, cy + Math.sin(a - half) * far);
      ctx.lineTo(cx + Math.cos(a + half) * far, cy + Math.sin(a + half) * far);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  map.lands.forEach(({ lit, dim, art }, i) => {
    const { lit: awake, age } = wakings[i];
    const { isHome } = cards[i];
    if (awake > 0) {
      const flare = interpolate(age, [0, 3, 14], [0.4, 1, 0.55], clamp);
      ctx.globalCompositeOperation = 'lighter';
      drawGlow(ctx, glows[i], art.x + art.w / 2, art.y + art.h * 0.55, art.w * (isHome ? 0.95 : 0.8), awake * flare * (isHome ? 1 : 0.7));
      ctx.globalCompositeOperation = 'source-over';
    }
    const pop = 1 + 0.07 * interpolate(age, [0, 2, 10], [0, 1, 0], clamp);
    const w = art.w * pop;
    const h = art.h * pop;
    const x = art.x - (w - art.w) / 2;
    const y = art.y - (h - art.h) / 2;
    if (awake < 1) ctx.drawImage(dim, x, y, w, h);
    if (awake > 0) {
      ctx.globalAlpha = awake;
      ctx.drawImage(lit, x, y, w, h);
      ctx.globalAlpha = 1;
    }
  });
}

/** The picture takes what the words under it leave free, in px at scale 1. */
function artRect(spot: Rect, isHome: boolean, stacked: boolean, scale: number): Rect {
  const words = isHome ? (stacked ? 188 : 455) : stacked ? 160 : 146;
  return { x: Math.round(spot.x), y: Math.round(spot.y), w: Math.round(spot.w), h: Math.round(Math.min(spot.h - words * scale, spot.h * 0.66)) };
}

export function Villages({ stats, format }: UnwrappedProps) {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const stacked = layout.orientation === 'portrait';

  const { cards, homeBeat } = useMemo(() => {
    const profile = shinobiProfile(stats);
    const top = layout.safe.top + 70 * s;
    const heading = 100 * s;
    const area: Rect = {
      x: layout.safe.left,
      y: top + heading,
      w: width - layout.safe.left - layout.safe.right,
      h: height - layout.safe.bottom - top - heading,
    };
    const spots = villageSpots(area, layout.orientation);
    // The larger languages come first, and lands without one fill what is left.
    const others = profile.lands.filter(({ id }) => id !== profile.home).sort((a, b) => b.share - a.share);
    // Smallest first, one per beat, so the light builds towards home.
    const wakes = villageWakes(profile);
    const homeBeat = wakes.get(profile.home)!;
    const cards = profile.lands.map((land): VillageCard => {
      const isHome = land.id === profile.home;
      const spot = isHome ? spots.home : spots.others[others.findIndex(({ id }) => id === land.id)];
      return { ...land, isHome, spot, art: artRect(spot, isHome, stacked, s), wakes: wakes.get(land.id) ?? null };
    });
    return { cards, homeBeat };
    // The layout follows from the format.
  }, [stats, format]);

  const wakings = cards.map(({ wakes }): Waking => {
    const age = wakes === null ? ASLEEP : frame - wakes;
    return { age, lit: interpolate(age, [-1, 3], [0, 1], clamp) };
  });
  const hit = [{ age: frame - homeBeat, strength: 15 * s, length: 11 }];
  const unroll = rise(frame, 0, 26);
  const title = languagesTitle(cards.filter(({ share }) => share > 0).length);
  const signature = cards.map(({ id, isHome, spot }) => `${isHome ? id.toUpperCase() : id}@${Math.round(spot.x)},${Math.round(spot.y)}`).join();

  return (
    <AbsoluteFill style={{ opacity: sceneFade(frame, durationInFrames) }}>
      <AbsoluteFill
        style={{ transform: `${shake(hit)} scale(${interpolate(unroll, [0, 1], [1.1, 1.025]) + frame * 0.00008})` }}
      >
        <PaintCanvas
          width={width}
          height={height}
          paintKey={`villages:${stats.login}:${signature}`}
          prepare={() => ({
            map: paintMap(width, height, cards.map(({ spot }) => spot), cards, stats.login, s),
            glows: cards.map(({ id }) => glowSprite(VILLAGES[id].colors.primary, VILLAGES[id].colors.glow)),
          })}
          draw={(ctx, layers) => drawLands(ctx, layers, cards, wakings, frame)}
        />
      </AbsoluteFill>
      <Petals seed={`${stats.login}:map`} count={14} embers={stats.languages.length > 0 ? 24 : 8} />
      <AbsoluteFill style={{ transform: shake(hit, 0.6) }}>
        <div
          style={{
            ...riseIn(frame, 4, 18, 24 * s),
            position: 'absolute',
            left: layout.safe.left,
            right: layout.safe.right,
            top: layout.safe.top + 66 * s,
            textAlign: 'center',
            whiteSpace: 'nowrap',
            fontFamily: fonts.display,
            fontSize: lineSize(title, width * 0.86, 62 * s),
            lineHeight: 1.2,
            color: colors.cream,
            textShadow: inkShadow(s),
          }}
        >
          {title}
        </div>
        {cards.map((card, i) => (
          <VillageLabel key={card.id} card={card} age={wakings[i].age} appear={interpolate(frame, [4 + i * 2, 18 + i * 2], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) })} stacked={stacked} scale={s} />
        ))}
      </AbsoluteFill>
      <Flash age={(frame - homeBeat) * 1.4} color={`${VILLAGES[cards.find((card) => card.isHome)!.id].colors.glow}66`} />
    </AbsoluteFill>
  );
}
