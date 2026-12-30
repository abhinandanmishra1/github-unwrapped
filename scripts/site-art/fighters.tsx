// Draws the fighters' portraits for the website: npx tsx scripts/site-art/fighters.tsx after changing how they look.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderToStaticMarkup } from 'react-dom/server';
import { FIGHTER_IDS, FIGHTERS } from '../../src/lib/battle/fighters';
import { Figure } from '../../src/video/battle/components/Figure';
import { POSES } from '../../src/video/battle/poses';

const DIRECTORY = fileURLToPath(new URL('../../public/site/fighters', import.meta.url));

mkdirSync(DIRECTORY, { recursive: true });
for (const id of FIGHTER_IDS) {
  const fighter = FIGHTERS[id];
  const { cloth, glow } = fighter.colors;
  const art = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="34 6 128 128">
      <defs>
        <radialGradient id="g" cx="45%" cy="40%" r="75%">
          <stop offset="0" stopColor={glow} />
          <stop offset="0.75" stopColor={cloth} />
        </radialGradient>
      </defs>
      <rect x={34} y={6} width={128} height={128} fill="url(#g)" />
      <Figure fighter={fighter} pose={POSES.stance} size={200} time={1} />
    </svg>,
  );
  writeFileSync(path.join(DIRECTORY, `${id}.svg`), art);
  // The whole figure, for the two that face each other.
  const figure = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -36 250 236">
      <Figure fighter={fighter} pose={POSES.stance} size={200} time={1} />
    </svg>,
  );
  writeFileSync(path.join(DIRECTORY, `${id}-full.svg`), figure);
}
