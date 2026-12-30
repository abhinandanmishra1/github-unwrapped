import { normalizeUsername } from '../../../../lib/github/normalize';
import { parseYear } from '../../../../lib/params';
import { shinobiProfile } from '../../../../lib/shinobi/profile';
import { VILLAGES } from '../../../../lib/shinobi/villages';
import { ogCard } from '../../../../server/og/card';
import { failure, failureFrom } from '../../../../server/responses';
import { getCachedStats } from '../../../../server/statsCache';
import { fitText } from '../../../../video/layout';

export const runtime = 'nodejs';

export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const login = normalizeUsername((await params).username);
  const year = parseYear(query.get('year'));
  if (!login) return failure(400, 'invalid_username', 'That is not a GitHub username');
  if (typeof year !== 'number') return failure(400, 'invalid_year', year.error);
  try {
    const stats = await getCachedStats(login, year, { sample: query.get('sample') === '1' });
    const total = stats.totals.contributions;
    const { rankTitle, home } = shinobiProfile(stats);
    const caption = `${VILLAGES[home].name}, ${total.toLocaleString('en-US')} ${total === 1 ? 'contribution' : 'contributions'}`;
    return await ogCard({ title: `${fitText(stats.name, 26)}'s ${year} in code`, headline: rankTitle, caption, isSample: stats.isSample });
  } catch (error) {
    return failureFrom(error);
  }
}
