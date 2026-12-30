// Composes the sample data's music for Remotion Studio: `npm run compose` after changing the score.
// Real videos never use this file; the preview and the renderer compose each person's own.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sampleStats } from '../src/lib/sample';
import { compose, encodeWav } from '../src/music/compose';
import { planMusic } from '../src/music/plan';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const AUDIO_FILE = path.join(ROOT, 'public/audio/shinobi.m4a');
/** Sits next to the audio, so that a test can tell when the score has moved on without it. */
export const FINGERPRINT_FILE = path.join(ROOT, 'scripts/shinobi-music.json');
/** What the music is made from. Hashing these, not the samples, gives one answer on every machine. */
const SOURCES = ['src/music/dsp.ts', 'src/music/instruments.ts', 'src/music/voices.ts', 'src/music/compose.ts', 'src/music/plan.ts', 'src/video/battle/timing.ts', 'src/video/shinobi/cues.ts', 'src/video/shinobi/timing.ts', 'src/video/timeline.ts', 'src/lib/sample.ts'];

const sha256 = (...parts: Buffer[]) => parts.reduce((hash, part) => hash.update(part), createHash('sha256')).digest('hex');

export function fingerprint(): { score: string; m4a: string } {
  // Git may check text out with other line endings.
  const text = (file: string) => Buffer.from(readFileSync(path.join(ROOT, file), 'utf8').replaceAll('\r\n', '\n'));
  return { score: sha256(...SOURCES.map(text)), m4a: sha256(readFileSync(AUDIO_FILE)) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(path.dirname(AUDIO_FILE), { recursive: true });
  const wav = encodeWav(compose(planMusic(sampleStats(2026))));
  const output = ['-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-fflags', '+bitexact', '-flags:a', '+bitexact', AUDIO_FILE];
  const result = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', 'pipe:0', ...output], { input: wav, stdio: ['pipe', 'inherit', 'inherit'] });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`ffmpeg failed with exit code ${result.status}`);
  writeFileSync(FINGERPRINT_FILE, `${JSON.stringify(fingerprint(), null, 2)}\n`);
  console.log(`Wrote ${AUDIO_FILE}`);
}
