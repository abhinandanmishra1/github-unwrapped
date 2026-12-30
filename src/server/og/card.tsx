import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { singleton } from '../singleton';

const COLORS = { ink: '#fbf0d6', soft: '#ddd4bf', accent: '#ffc247' };

/** Fonts (TTF, as the image library cannot read WOFF2) and the backdrop, read once. */
function assets() {
  return singleton('og', async () => {
    const read = (name: string) => readFile(path.join(/* turbopackIgnore: true */ process.cwd(), 'src/server/og', name));
    const [display, body, picture] = await Promise.all([read('display.ttf'), read('body.ttf'), read('backdrop.jpg')]);
    return { display, body, picture: `data:image/jpeg;base64,${picture.toString('base64')}` };
  });
}

/** The picture social networks show under a shared link. */
export async function ogCard({ title, headline, caption, isSample }: { title: string; headline: string; caption: string; isSample: boolean }): Promise<Response> {
  const { display, body, picture } = await assets();
  const { ink, soft, accent } = COLORS;
  return new ImageResponse(
    (
      <div style={{ position: 'relative', display: 'flex', width: '100%', height: '100%', fontFamily: 'body', color: ink }}>
        <img src={picture} alt="" width={1200} height={630} style={{ position: 'absolute', left: 0, top: 0 }} />
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1200, height: 630, background: 'linear-gradient(90deg, #10131ff0, #10131fb8 66%, #10131f40)' }} />
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 80px', width: '100%' }}>
          <div style={{ fontSize: 46 }}>{title}</div>
          <div style={{ fontFamily: 'display', fontSize: Math.min(176, 1500 / Math.max(headline.length, 1)), lineHeight: 1.15 }}>{headline}</div>
          <div style={{ fontSize: 46, color: soft }}>{caption}</div>
          <div style={{ marginTop: 44, fontSize: 34, color: accent }}>{isSample ? 'Sample data from GitHub Unwrapped' : 'Make your own with GitHub Unwrapped'}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: 'display', data: display, weight: 700 },
        { name: 'body', data: body, weight: 700 },
      ],
      headers: { 'Cache-Control': 'public, max-age=3600' },
    },
  );
}
