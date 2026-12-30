import { FIGHTERS } from '../../../../../../lib/battle/fighters';
import { normalizeUsername } from '../../../../../../lib/github/normalize';
import { parseYear, sameLogin } from '../../../../../../lib/params';
import { ogCard } from '../../../../../../server/og/card';
import { failure, failureFrom } from '../../../../../../server/responses';
import { getRivals } from '../../../../../../server/rivals';
import { shortNames } from '../../../../../../video/battle/names';

export const runtime = 'nodejs';

/** Says who is fighting, not who won: that is what the link is for. */
export async function GET(request: Request, { params }: { params: Promise<{ a: string; b: string }> }): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const names = await params;
  const a = normalizeUsername(names.a);
  const b = normalizeUsername(names.b);
  const year = parseYear(query.get('year'));
  if (!a || !b) return failure(400, 'invalid_username', 'That is not a GitHub username');
  if (sameLogin(a, b)) return failure(400, 'same_person', 'A battle needs two different people');
  if (typeof year !== 'number') return failure(400, 'invalid_year', year.error);
  try {
    const rivals = await getRivals({ a, b }, { year, sample: query.get('sample') === '1', fighters: { a: query.get('fa'), b: query.get('fb') } });
    const short = shortNames(rivals.a, rivals.b);
    const [first, second] = [rivals.fighters.a, rivals.fighters.b].map((id) => `${FIGHTERS[id].name} ${FIGHTERS[id].title}`);
    return await ogCard({ title: `Every commit of ${year}, fought out`, headline: `${short.a} vs ${short.b}`, caption: `${first} against ${second}`, isSample: rivals.a.isSample || rivals.b.isSample });
  } catch (error) {
    return failureFrom(error);
  }
}
