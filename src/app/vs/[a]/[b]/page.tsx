import type { Metadata } from 'next';
import Link from 'next/link';
import { BattleStudio } from '../../../../components/BattleStudio';
import { Notice } from '../../../../components/Notice';
import { normalizeUsername } from '../../../../lib/github/normalize';
import { parseYear, sameLogin, years, yearsFor } from '../../../../lib/params';
import { battlePath } from '../../../../lib/share';
import { BAD_USERNAME, firstOf, PROBLEM_TITLES, safeDecode } from '../../../../server/query';
import { describeError } from '../../../../server/responses';
import { getRivals, type Rivals } from '../../../../server/rivals';
import { siteUrl } from '../../../../server/site';

type Props = {
  params: Promise<{ a: string; b: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type Lookup = { ok: true; rivals: Rivals; sample: boolean } | { ok: false; code: string; error: string; logins: { a: string; b: string } | null; year: number };

async function lookUp({ params, searchParams }: Props): Promise<Lookup> {
  const [names, query] = await Promise.all([params, searchParams]);
  const sample = firstOf(query, 'sample') === '1';
  const [a, b] = [names.a, names.b].map((name) => normalizeUsername(safeDecode(name)));
  const year = parseYear(firstOf(query, 'year'));
  const logins = a && b ? { a, b } : null;
  const known = { logins, year: typeof year === 'number' ? year : years()[0] };
  if (!logins) return { ok: false, code: 'invalid_username', error: BAD_USERNAME, ...known };
  if (sameLogin(logins.a, logins.b)) return { ok: false, code: 'same_person', error: 'A battle needs two different usernames.', ...known };
  if (typeof year !== 'number') return { ok: false, code: 'invalid_year', error: `${year.error}.`, ...known };
  try {
    return { ok: true, rivals: await getRivals(logins, { year, sample, fighters: { a: firstOf(query, 'fa'), b: firstOf(query, 'fb') } }), sample };
  } catch (error) {
    return { ok: false, ...describeError(error), ...known };
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await lookUp(props);
  if (!found.ok) return { title: 'GitHub Unwrapped', robots: { index: false } };
  const { a, b, fighters } = found.rivals;
  const title = `${a.name} vs ${b.name}, ${a.year}`;
  const description = 'Every commit of the year, fought out by two ninjas in 30 seconds. See who won, or start your own battle.';
  const query = new URLSearchParams({ year: String(a.year), fa: fighters.a, fb: fighters.b, ...(found.sample && { sample: '1' }) });
  const image = { url: `/api/og/battle/${encodeURIComponent(a.login)}/${encodeURIComponent(b.login)}?${query}`, width: 1200, height: 630 };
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
    const { a, b, fighters } = found.rivals;
    return <BattleStudio key={`${a.login}:${b.login}:${a.year}`} a={a} b={b} initialFighters={fighters} years={yearsFor([a, b], a.year)} siteUrl={siteUrl()} />;
  }
  const { code, error, logins, year } = found;
  const retry = logins && (code === 'rate_limited' || code === 'github_error');
  const again = new URLSearchParams({ ...logins });
  return (
    <Notice title={PROBLEM_TITLES[code] ?? 'Something went wrong'} text={error}>
      {code === 'missing_token' && logins && (
        <Link className="button" href={battlePath(logins, { year, sample: true })}>
          Try it with sample data
        </Link>
      )}
      {retry && (
        // A full page load, so that the lookup really runs again.
        <a className="button" href={battlePath(logins, { year })}>
          Try again
        </a>
      )}
      <Link className={code === 'missing_token' || retry ? 'button button-quiet' : 'button'} href={`/?${again}#battle`}>
        Change the usernames
      </Link>
    </Notice>
  );
}
