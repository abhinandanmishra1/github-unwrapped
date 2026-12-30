/** Gets the video ready as the server starts, so that nobody's first download waits for it. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') return;
  const { bundleOnce } = await import('./server/render');
  bundleOnce().catch((error: unknown) => console.warn('Could not bundle the video ahead of time; the first render will try again', error));
}
