// Paints the website's village: npx tsx scripts/site-art/render.ts after changing it.
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { chromeExecutable } from '../../src/server/browser';

const at = (file: string) => fileURLToPath(new URL(file, import.meta.url));
const serveUrl = await bundle({ entryPoint: at('index.tsx') });
const browserExecutable = chromeExecutable();
for (const id of ['wide', 'tall']) {
  const composition = await selectComposition({ serveUrl, id, browserExecutable });
  const png = path.join(tmpdir(), `village-${id}.png`);
  await renderStill({ serveUrl, composition, output: png, imageFormat: 'png', browserExecutable });
  const webp = path.join(at('../../public/site'), `village-${id}.webp`);
  const { status } = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-quality', '72', webp], { stdio: 'inherit' });
  if (status !== 0) throw new Error('ffmpeg could not make the WebP');
  rmSync(png);
}
