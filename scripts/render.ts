// Command line renderer: npm run render -- --user <name> [options]
import { copyFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { FIGHTER_IDS, isFighterId, type FighterId } from '../src/lib/battle/fighters';
import { FORMATS, isFormatId, type FormatId } from '../src/lib/formats';
import { MissingTokenError } from '../src/lib/github/fetch';
import { normalizeUsername } from '../src/lib/github/normalize';
import { DEFAULT_YEAR, parseYear, sameLogin } from '../src/lib/params';
import { renderKey, renderVideo, type Subject } from '../src/server/render';
import { getRivals } from '../src/server/rivals';
import { getCachedStats } from '../src/server/statsCache';

const USAGE = `Usage: npm run render -- --user <name> [--year ${DEFAULT_YEAR}] [--format all|${Object.keys(FORMATS).join('|')}]
  [--mute] [--sample] [--out out/]
  [--vs <name> [--fighters ${FIGHTER_IDS[0]},${FIGHTER_IDS[2]}]]   fighters: ${FIGHTER_IDS.join(', ')}`;

export type CliOptions = {
  /** Only ever absent with --sample. */
  user?: string;
  /** The opponent, for a battle. */
  vs?: string;
  fighters: { a?: FighterId; b?: FighterId };
  year: number;
  formats: FormatId[];
  muted: boolean;
  sample: boolean;
  out: string;
};

export function parseCliArgs(args: string[], now = new Date()): CliOptions {
  const { values } = parseArgs({
    args,
    options: {
      user: { type: 'string' },
      vs: { type: 'string' },
      fighters: { type: 'string' },
      year: { type: 'string' },
      format: { type: 'string', default: 'all' },
      mute: { type: 'boolean', default: false },
      sample: { type: 'boolean', default: false },
      out: { type: 'string', default: 'out/' },
    },
  });
  const { format, mute: muted, sample, out } = values;

  if (values.user === undefined && !sample) throw new Error('Pass --user <name>, or --sample for made-up data');
  const user = values.user === undefined ? undefined : normalizeUsername(values.user);
  if (user === null) throw new Error(`"${values.user}" is not a GitHub username`);

  const vs = values.vs === undefined ? undefined : normalizeUsername(values.vs);
  if (vs === null) throw new Error(`"${values.vs}" is not a GitHub username`);
  if (vs !== undefined && (user === undefined || sameLogin(user, vs))) throw new Error('A battle needs two different people: --user <name> --vs <name>');
  const [a, b, ...others] = values.fighters?.split(',').map((id) => id.trim()) ?? [];
  if (values.fighters !== undefined && (!isFighterId(a) || !isFighterId(b) || a === b || others.length > 0)) {
    throw new Error(`Pass two different fighters, such as --fighters ember,tide: ${FIGHTER_IDS.join(', ')}`);
  }
  const fighters = isFighterId(a) && isFighterId(b) ? { a, b } : {};

  if (format !== 'all' && !isFormatId(format)) {
    throw new Error(`Unknown format "${format}": use all, ${Object.keys(FORMATS).join(', ')}`);
  }

  const year = parseYear(values.year, now);
  if (typeof year !== 'number') throw new Error(`Bad year "${values.year}": ${year.error}`);

  const formats = format === 'all' ? (Object.keys(FORMATS) as FormatId[]) : [format as FormatId];
  return { user, vs, fighters, year, formats, muted, sample, out };
}

async function main(): Promise<void> {
  const { user, vs, fighters, year, formats, muted, sample, out } = parseCliArgs(process.argv.slice(2));
  const subject: Subject = vs
    ? { battle: await getRivals({ a: user!, b: vs }, { year, sample, fighters }) }
    : { stats: await getCachedStats(user ?? 'octo-sample', year, { sample }) };
  const directory = path.resolve(process.cwd(), out);
  await mkdir(directory, { recursive: true });

  for (const format of formats) {
    const started = Date.now();
    let reported = 0;
    console.log(`${format}: rendering`);
    const cached = await renderVideo({
      ...subject,
      format,
      muted,
      onProgress: (progress) => {
        const percent = Math.floor(progress * 10) * 10;
        if (percent > reported && percent < 100) {
          reported = percent;
          console.log(`${format}: ${percent}%`);
        }
      },
    });
    const file = path.join(directory, `${renderKey(subject, format, muted)}.mp4`);
    await copyFile(cached, file);
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    const megabytes = ((await stat(file)).size / 1e6).toFixed(1);
    console.log(`${format}: ${file} (${megabytes} MB, ${seconds} s)`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    if (error instanceof MissingTokenError) {
      console.error('GITHUB_TOKEN is not set. Set it, or pass --sample to render made-up data.');
    } else {
      const message = error instanceof Error ? error.message : String(error);
      console.error(message);
      if ((error as NodeJS.ErrnoException).code?.startsWith('ERR_PARSE_ARGS')) console.error(USAGE);
    }
    process.exitCode = 1;
  });
}
