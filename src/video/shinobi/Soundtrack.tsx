import { Html5Audio, staticFile } from 'remotion';

/** Composed from the sample data by `npm run compose`, for Remotion Studio. */
const SAMPLE_MUSIC = 'audio/shinobi.m4a';

/** The theme's music, composed for each person by src/music from the same frames the scenes use. */
export function Soundtrack({ muted = false, src = SAMPLE_MUSIC }: { muted?: boolean; src?: string }) {
  return muted ? null : <Html5Audio src={/^[a-z]+:/i.test(src) ? src : staticFile(src)} />;
}
