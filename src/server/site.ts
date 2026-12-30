/** The site's own address from SITE_URL, without a trailing slash; undefined when unset or unusable. */
export function siteUrl(): string | undefined {
  const raw = process.env.SITE_URL?.trim();
  if (!raw) return undefined;
  const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return URL.canParse(url) ? url.replace(/\/+$/, '') : undefined;
}

/** What relative links in the page's metadata start from: SITE_URL, or the address it was asked for at. */
export function metadataBase(headers: Headers): URL | undefined {
  const known = siteUrl();
  if (known) return new URL(known);
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  const url = `${headers.get('x-forwarded-proto') ?? 'http'}://${host}`;
  return host && URL.canParse(url) ? new URL(url) : undefined;
}
