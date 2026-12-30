import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { shinobiProfile } from '../../../lib/shinobi/profile';
import { Avatar } from '../../components/Avatar';
import { clipLine } from '../../clipLine';
import { fitText, getLayout } from '../../layout';
import { sceneFade } from '../../motion';
import { countLabel } from '../../text';
import type { UnwrappedProps } from '../../Unwrapped';
import { Crest } from '../components/Crest';
import { Enso, Flash, FocusLines, InkSplash, shake } from '../components/Impact';
import { Ninja } from '../components/Ninja';
import { PaintCanvas } from '../components/PaintCanvas';
import { Petals } from '../components/Petals';
import { ScrollPaper } from '../components/ScrollPaper';
import { CUES } from '../cues';
import { paintLayer } from '../ink';
import { brushOn, lineSize, slam } from '../lettering';
import { tower } from '../scenery';
import { ink } from '../theme';
import { OPENING } from '../timing';

const { colors, fonts } = ink;
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** This scene starts the video, so its frames are the cues' own. The beats fall every 15 frames. */
const OPEN = CUES.scrollOpen;
const LEAP = OPENING.leap;
const NAME = OPEN + 6;
const YEAR = OPENING.year;
const SEAL = OPENING.seal;

export function Scroll({ stats, format }: UnwrappedProps) {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const layout = getLayout(format);
  const s = layout.scale;
  const landscape = layout.orientation === 'landscape';
  const story = format === 'story';
  const { home, mainLanguage } = shinobiProfile(stats);
  const total = stats.totals.contributions;
  // Somebody without public code still has a year behind them.
  const sealed = mainLanguage
    ? { title: mainLanguage, words: 'Your main language' }
    : total > 0
      ? { title: countLabel(total, 'contribution'), words: 'All of them in one year' }
      : { title: 'A fresh start', words: 'Your first language is ahead' };

  // The scroll fills the safe area below the sample badge.
  const top = layout.safe.top + 74 * s;
  const areaH = height - layout.safe.bottom - top;
  const paperW = landscape ? 1420 * s : story ? 800 * s : 860 * s;
  const paperH = landscape ? areaH * 0.86 : Math.min(areaH - 70 * s, 1220 * s);
  const cx = width / 2;
  const cy = top + areaH / 2;

  const open = spring({ frame: frame - OPEN, fps, config: { damping: 15, mass: 0.55, stiffness: 190 } });
  const jolt = shake([
    { age: frame - OPEN, strength: 26 * s, length: 14 },
    { age: frame - YEAR, strength: 12 * s, length: 9 },
    { age: frame - SEAL, strength: 9 * s, length: 8 },
  ]);

  // The ninja springs from the roof, crosses the moon and throws the scroll into the frame.
  const flight = interpolate(frame, [LEAP, OPEN + 6], [0, 1], clamp);
  const crouching = frame < LEAP;
  const ninjaSize = (landscape ? 360 : 440) * s;
  const towerW = (landscape ? 620 : 520) * s;
  const perch = { x: towerW * 0.52, y: height * (story ? 0.52 : 0.6) };
  const ninja = {
    x: perch.x + flight * width * (landscape ? 0.62 : 0.95),
    y: perch.y - Math.sin(flight * Math.PI * 0.62) * height * (story ? 0.25 : 0.27),
  };
  const toss = interpolate(frame, [17, OPEN - 1], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const roofDrop = interpolate(frame, [OPEN - 2, OPEN + 14], [0, height * 0.6], { ...clamp, easing: Easing.in(Easing.quad) });

  const name = stats.name || stats.login;
  const shown = fitText(name, 26);
  const textW = landscape ? paperW * 0.56 : paperW * 0.84;
  const nameSize = lineSize(shown, textW, (landscape ? 128 : 132) * s, 46 * s);
  const compact = format === 'square';
  const yearSize = lineSize(String(stats.year), textW, (landscape ? 330 : story ? 300 : 240) * s);
  const avatarSize = (landscape ? 300 : story ? 260 : compact ? 170 : 220) * s;
  const crestSize = (compact ? 92 : 124) * s;

  const portrait = (
    <div style={{ position: 'relative', width: avatarSize, height: avatarSize, flexShrink: 0, ...slam(frame, OPEN + 4, 0.4) }}>
      <div style={{ position: 'absolute', inset: avatarSize * 0.09, borderRadius: '50%', overflow: 'hidden', filter: 'saturate(0.85)' }}>
        <Avatar url={stats.avatarUrl} name={name} size={avatarSize * 0.82} initials={{ background: colors.vermilion, color: colors.washi, fontFamily: fonts.display }} />
      </div>
      <div style={{ position: 'absolute', left: -avatarSize * 0.15, top: -avatarSize * 0.15 }}>
        <Enso size={avatarSize} progress={interpolate(frame, [OPEN + 4, OPEN + 22], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) })} color={colors.sumi} seed={stats.login} />
      </div>
    </div>
  );

  const seal = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 24 * s, marginTop: (compact ? 18 : 34) * s, maxWidth: '100%' }}>
      <div style={{ ...slam(frame, SEAL, 2.6), rotate: '-5deg' }}>
        <Crest village={home} size={crestSize} tone="seal" />
      </div>
      <div style={{ ...brushOn(frame, SEAL + 2, 14), textAlign: 'left', fontFamily: fonts.display, color: colors.sumi, lineHeight: 1.15 }}>
        <div style={{ fontSize: lineSize(sealed.title, textW - crestSize - 24 * s, (compact ? 50 : 60) * s) }}>{sealed.title}</div>
        <div style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: (compact ? 32 : 36) * s }}>
          {sealed.words}
        </div>
      </div>
    </div>
  );

  return (
    <AbsoluteFill style={{ opacity: sceneFade(frame, durationInFrames, { fadeIn: false }) }}>
      <AbsoluteFill style={{ transform: jolt }}>
        <AbsoluteFill style={{ backgroundColor: colors.sumi, opacity: interpolate(frame, [OPEN, OPEN + 10], [0, 0.42], clamp) }} />
        <Petals seed={stats.login} count={54} embers={16} gust={interpolate(frame, [LEAP, OPEN + 20], [0, 420 * s], { ...clamp, easing: Easing.inOut(Easing.quad) })} />

        {frame < OPEN + 14 && (
          <PaintCanvas
            width={width}
            height={height}
            paintKey="scroll-roof"
            prepare={() =>
              paintLayer(width, height, (ctx) => tower(ctx, perch.y, towerW, height, colors.sumi, `${colors.moon}aa`, colors.lantern))
            }
            draw={(ctx, roof) => ctx.drawImage(roof, 0, 0)}
            style={{ transform: `translateY(${roofDrop}px)` }}
          />
        )}
        {frame < OPEN + 6 && (
          <div
            style={{
              position: 'absolute',
              left: ninja.x - ninjaSize / 2,
              top: ninja.y - ninjaSize * 0.93,
              transform: crouching ? `scaleY(${interpolate(frame, [4, LEAP - 1], [1, 0.92], clamp)})` : `rotate(${interpolate(flight, [0, 1], [-14, 16])}deg)`,
              transformOrigin: '50% 95%',
            }}
          >
            <Ninja pose={crouching ? 'crouch' : 'leap'} size={ninjaSize} time={frame * 0.42} rim={`${colors.moon}cc`} />
          </div>
        )}

        <FocusLines age={frame - OPEN} x={cx / width} y={cy / height} clear={Math.min(width, height) * 0.36} seed={stats.login} length={20} />
        <InkSplash age={frame - OPEN} x={cx} y={cy} size={Math.max(paperW, paperH) * 0.8} color={colors.sumi} seed={stats.login} />

        <ScrollPaper
          cx={interpolate(toss, [0, 1], [width * 0.62, cx])}
          cy={interpolate(toss, [0, 1], [height * 0.2, cy])}
          width={paperW}
          height={paperH}
          axis={landscape ? 'x' : 'y'}
          open={frame < OPEN ? 0 : open}
          rolled={{ visible: frame >= 17, spin: (1 - toss) * 900, scale: 0.35 + 0.65 * toss }}
          scale={s}
          seed={stats.login}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: landscape ? 'row' : 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: (landscape ? 70 : 0) * s,
              color: colors.sumi,
              textAlign: landscape ? 'left' : 'center',
            }}
          >
            {portrait}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: landscape ? 'flex-start' : 'center', width: textW, minWidth: 0 }}>
              <div
                style={{
                  ...clipLine(8 * s),
                  ...brushOn(frame, NAME, 14),
                  fontFamily: fonts.display,
                  fontSize: nameSize,
                  lineHeight: 1.2,
                  marginTop: landscape ? 0 : (compact ? 10 : 30) * s,
                }}
              >
                {shown}
              </div>
              <div style={{ ...slam(frame, YEAR), fontFamily: fonts.display, fontSize: yearSize, lineHeight: 0.98, letterSpacing: -yearSize * 0.02 }}>
                {stats.year}
              </div>
              {seal}
            </div>
          </div>
        </ScrollPaper>
      </AbsoluteFill>
      <Flash age={frame - OPEN} />
    </AbsoluteFill>
  );
}
