/** The Chromium that Remotion should drive; undefined lets Remotion pick its own. */
export function chromeExecutable(): string | undefined {
  return process.env.REMOTION_CHROME || undefined;
}
