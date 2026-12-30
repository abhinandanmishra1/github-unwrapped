// Runs on Cloudflare, in front of the exported site. It looks people up, so that the GitHub token stays
// here, and puts the names from a link into its preview. Everything else is plain files, which are free;
// the free plan allows 10 ms of work for each request, and waiting for GitHub does not count.
import { fetchUnwrapped } from '../src/lib/github/fetch';
import { normalizeUsername } from '../src/lib/github/normalize';
import { parseYear, sameLogin } from '../src/lib/params';
import { BAD_USERNAME, describeError, type Problem } from '../src/lib/problems';

export type Env = {
  ASSETS: { fetch: typeof fetch };
  /** Kept with `npx wrangler secret put GITHUB_TOKEN`. */
  GITHUB_TOKEN?: string;
};
type Context = { waitUntil: (work: Promise<unknown>) => void };

/** Seconds: how long an answer is kept in the visitor's browser, and at Cloudflare for everybody. */
const FRESH = { browser: 600, shared: 3600 };

const refuse = ({ status, code, error }: Problem): Response => Response.json({ error, code }, { status, headers: { 'Cache-Control': 'no-store' } });

/** GET /api/stats/<username>?year=2026 */
async function stats(url: URL, env: Env, context: Context): Promise<Response> {
  const login = normalizeUsername(decode(url.pathname.slice('/api/stats/'.length)));
  if (!login) return refuse({ status: 400, code: 'invalid_username', error: BAD_USERNAME });
  const year = parseYear(url.searchParams.get('year'));
  if (typeof year !== 'number') return refuse({ status: 400, code: 'invalid_year', error: `${year.error}.` });

  // One entry for each person and year, however the link was written.
  const key = new URL(`/api/stats/${login.toLowerCase()}?year=${year}`, url.origin).href;
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const kept = await cache?.match(key);
  if (kept) return kept;
  try {
    const found = await fetchUnwrapped(login, year, { token: env.GITHUB_TOKEN ?? '' });
    const answer = Response.json(found, { headers: { 'Cache-Control': `public, max-age=${FRESH.browser}, s-maxage=${FRESH.shared}` } });
    if (cache) context.waitUntil(cache.put(key, answer.clone()));
    return answer;
  } catch (error) {
    return refuse(describeError(error));
  }
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return '';
  }
}

export type Preview = { title: string; description: string; path: string; lookups: string[] };

/** What a shared link says about itself. Null for one that leads nowhere. */
export function previewOf({ pathname, searchParams }: URL): Preview | null {
  const [, kind, ...names] = pathname.replace(/\/$/, '').split('/');
  const logins = names.map((name) => normalizeUsername(decode(name)));
  const year = parseYear(searchParams.get('year'));
  if (typeof year !== 'number' || !logins.every((login) => login !== null)) return null;
  const sample = searchParams.get('sample') === '1';
  const lookups = sample ? [] : logins.map((login) => `/api/stats/${encodeURIComponent(login)}?year=${year}`);
  const query = searchParams.size > 0 ? `?${searchParams}` : '';
  if (kind === 'u' && logins.length === 1) {
    return {
      title: `${logins[0]}’s ${year} in code`,
      description: `A year on GitHub as a half-minute ninja film${sample ? ', on sample data' : ''}. See the rank it earned, then make your own. No sign-in needed.`,
      path: `/u/${logins[0]}${query}`,
      lookups,
    };
  }
  if (kind === 'vs' && logins.length === 2 && !sameLogin(logins[0], logins[1])) {
    return {
      title: `${logins[0]} vs ${logins[1]}, ${year}`,
      description: `Every commit of the year, fought out by two ninjas${sample ? ', on sample data' : ''}. See who won, or start your own battle.`,
      path: `/vs/${logins[0]}/${logins[1]}${query}`,
      lookups,
    };
  }
  return null;
}

/** /u/<name> and /vs/<a>/<b>: one exported page each, which reads the names from its own address. */
async function page(url: URL, env: Env): Promise<Response> {
  const shell = await env.ASSETS.fetch(new URL(url.pathname.startsWith('/u/') ? '/u' : '/vs', url.origin));
  const preview = previewOf(url);
  if (!preview || shell.status !== 200) return shell;
  const content = (value: string) => ({ element: (element: Element) => void element.setAttribute('content', value) });
  const answer = new HTMLRewriter()
    .on('title', { element: (element) => void element.setInnerContent(preview.title) })
    .on('meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]', content(preview.description))
    .on('meta[property="og:title"], meta[name="twitter:title"]', content(preview.title))
    .on('head', {
      element: (element) => {
        // The lookup starts with the page rather than after its scripts.
        for (const lookup of preview.lookups) element.append(`<link rel="preload" as="fetch" crossorigin="anonymous" href="${lookup}">`, { html: true });
        element.append(`<meta property="og:url" content="${url.origin}${preview.path.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}">`, { html: true });
      },
    })
    .transform(shell);
  // The file's own tag says nothing about the names put into it.
  const headers = new Headers(answer.headers);
  headers.delete('ETag');
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  return new Response(answer.body, { status: answer.status, headers });
}

type Element = { setAttribute: (name: string, value: string) => void; setInnerContent: (text: string) => void; append: (content: string, options: { html: boolean }) => void };
type Handler = { element: (element: Element) => void };
declare class HTMLRewriter {
  on(selector: string, handler: Handler): HTMLRewriter;
  transform(response: Response): Response;
}

export default {
  async fetch(request: Request, env: Env, context: Context): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    if (url.pathname.startsWith('/api/stats/')) return stats(url, env, context);
    if (url.pathname.startsWith('/u/') || url.pathname.startsWith('/vs/')) return page(url, env);
    return env.ASSETS.fetch(request);
  },
};
