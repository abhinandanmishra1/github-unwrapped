'use client';

// One exported page serves every person and every battle, so it reads its names from the address.
import { useMemo, useSyncExternalStore } from 'react';

const CHANGED = 'address-changed';

function subscribe(listen: () => void): () => void {
  window.addEventListener('popstate', listen);
  window.addEventListener(CHANGED, listen);
  return () => {
    window.removeEventListener('popstate', listen);
    window.removeEventListener(CHANGED, listen);
  };
}

/** The page's address; null in the exported file, which does not know it yet. */
export function useAddress(): URL | null {
  const href = useSyncExternalStore(subscribe, () => window.location.href, () => null);
  return useMemo(() => (href ? new URL(href) : null), [href]);
}

/** Moves to another year or fighter without loading the page again. */
export function moveTo(path: string, { replace = false }: { replace?: boolean } = {}): void {
  if (replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  window.dispatchEvent(new Event(CHANGED));
}

/** The parts of the path after /u/ or /vs/, as typed; a stray "%" gives an empty one, which is no username either. */
export function namesIn({ pathname }: URL): string[] {
  return pathname
    .replace(/\/$/, '')
    .split('/')
    .slice(2)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return '';
      }
    });
}
