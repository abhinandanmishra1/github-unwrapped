import { parseRenderRequest } from '../../../lib/params';
import { getRivals } from '../../../server/rivals';
import { startRender } from '../../../server/renders';
import { failure, failureFrom } from '../../../server/responses';
import { getCachedStats } from '../../../server/statsCache';

export const runtime = 'nodejs';

/** Starts a render and answers with its id straight away. */
export async function POST(request: Request): Promise<Response> {
  const input = parseRenderRequest(await request.json().catch(() => null));
  if ('error' in input) return failure(400, input.code, input.error);
  try {
    const { year, sample } = input;
    const subject = 'logins' in input ? { battle: await getRivals(input.logins, { year, sample, fighters: input.fighters }) } : { stats: await getCachedStats(input.login, year, { sample }) };
    const job = startRender(subject, input);
    if (!job) return failure(503, 'busy', 'A lot of videos are rendering right now. Try again in a few minutes.');
    return Response.json(job, { status: 202 });
  } catch (error) {
    return failureFrom(error);
  }
}
