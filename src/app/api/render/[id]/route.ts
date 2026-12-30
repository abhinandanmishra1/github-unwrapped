import { renderStatus } from '../../../../server/renders';
import { failure } from '../../../../server/responses';

export const runtime = 'nodejs';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const status = renderStatus((await params).id);
  if (!status) return failure(404, 'unknown_render', 'That render is gone. Start it again.');
  return Response.json(status, { headers: { 'Cache-Control': 'no-store' } });
}
