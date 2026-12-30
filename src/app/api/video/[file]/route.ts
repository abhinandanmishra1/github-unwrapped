import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { rendersDirectory } from '../../../../server/render';
import { failure } from '../../../../server/responses';
import { downloadName, parseRange } from '../../../../server/videoFile';

export const runtime = 'nodejs';

export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }): Promise<Response> {
  const { file } = await params;
  const name = downloadName(file);
  const location = name && path.join(rendersDirectory(), file);
  const info = location ? await stat(location).catch(() => null) : null;
  if (!location || !info) return failure(404, 'not_found', 'That video is gone. Render it again.');

  const range = parseRange(request.headers.get('range'), info.size);
  if (range === 'unsatisfiable') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${info.size}` } });
  const { start, end } = range ?? { start: 0, end: info.size - 1 };
  const stream = createReadStream(location, { start, end });
  return new Response(Readable.toWeb(stream) as ReadableStream, {
    status: range ? 206 : 200,
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(end - start + 1),
      'Content-Disposition': `attachment; filename="${name}"`,
      'Accept-Ranges': 'bytes',
      // The name holds a hash of everything in the video, so its bytes never change.
      'Cache-Control': 'public, max-age=31536000, immutable',
      ...(range && { 'Content-Range': `bytes ${start}-${end}/${info.size}` }),
    },
  });
}
