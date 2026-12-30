import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice } from '../../../components/Notice';
import { PreviewStudio } from '../../../components/PreviewStudio';
import { normalizeUsername } from '../../../lib/github/normalize';
import { parseYear, years, yearsFor } from '../../../lib/params';
import { profilePath } from '../../../lib/share';
import type { UnwrappedStats } from '../../../lib/stats/types';
import { BAD_USERNAME, firstOf, PROBLEM_TITLES, safeDecode } from '../../../server/query';
import { describeError } from '../../../server/responses';
import { siteUrl } from '../../../server/site';
import { getCachedStats } from '../../../server/statsCache';

type Props = {
  params: Promise<{ username: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type Lookup =
  | { ok: true; stats: UnwrappedStats; sample: boolean }
  | { ok: false; code: string; error: string; login: string | null; year: number };

async function lookUp({ params, searchParams }: Props): Promise<Lookup> {
  const [{ username }, query] = await Promise.all([params, searchParams]);
  const sample = firstOf(query, 'sample') === '1';
  const login = normalizeUsername(safeDecode(username));
  const year = parseYear(firstOf(query, 'year'));
  const known = { login, year: typeof year === 'number' ? year : years()[0] };
  if (!login) return { ok: false, code: 'invalid_username', error: BAD_USERNAME, ...known };
  if (typeof year !== 'number') return { ok: false, code: 'invalid_year', error: `${year.error}.`, ...known };
  try {
    return { ok: true, stats: await getCachedStats(login, year, { sample }), sample };
  } catch (error) {
    return { ok: false, ...describeError(error), ...known };
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await lookUp(props);
  if (!found.ok) return { title: 'GitHub Unwrapped', robots: { index: false } };
  const { stats, sample } = found;
  const title = `${stats.name}'s ${stats.year} in code`;
  const total = stats.totals.contributions;
  const description = `${total.toLocaleString('en-US')} ${total === 1 ? 'contribution' : 'contributions'} on GitHub, as a 30-second ninja film. Make yours, no sign-in needed.`;
  const query = new URLSearchParams({ year: String(stats.year), ...(sample && { sample: '1' }) });
  const image = { url: `/api/og/${encodeURIComponent(stats.login)}?${query}`, width: 1200, height: 630 };
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image.url] },
  };
}

export default async function Page(props: Props) {
  const found = await lookUp(props);
  if (found.ok) {
    return <PreviewStudio key={`${found.stats.login}:${found.stats.year}`} stats={found.stats} years={yearsFor([found.stats], found.stats.year)} siteUrl={siteUrl()} />;
  }
  const { code, error, login, year } = found;
  const retry = login && (code === 'rate_limited' || code === 'github_error');
  return (
    <Notice title={PROBLEM_TITLES[code] ?? 'Something went wrong'} text={error}>
      {code === 'missing_token' && login && (
        <Link className="button" href={profilePath(login, { year, sample: true })}>
          Try it with sample data
        </Link>
      )}
      {retry && (
        // A full page load, so that the lookup really runs again.
        <a className="button" href={profilePath(login, { year })}>
          Try again
        </a>
      )}
      <Link className={code === 'missing_token' || retry ? 'button button-quiet' : 'button'} href="/">
        Enter another username
      </Link>
    </Notice>
  );
}
