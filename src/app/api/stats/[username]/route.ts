import { normalizeUsername } from '../../../../lib/github/normalize';
import { parseYear } from '../../../../lib/params';
import { failure, failureFrom } from '../../../../server/responses';
import { getCachedStats } from '../../../../server/statsCache';

export const runtime = 'nodejs';

export async function GET(request: Request, { params }: { params: Promise<{ username: string }> }): Promise<Response> {
  const { username } = await params;
  const query = new URL(request.url).searchParams;
  const login = normalizeUsername(username);
  if (!login) return failure(400, 'invalid_username', 'That is not a GitHub username');
  const year = parseYear(query.get('year'));
  if (typeof year !== 'number') return failure(400, 'invalid_year', year.error);
  try {
    return Response.json(await getCachedStats(login, year, { sample: query.get('sample') === '1' }));
  } catch (error) {
    return failureFrom(error);
  }
}
