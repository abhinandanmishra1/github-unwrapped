import { useLayoutEffect, useState } from 'react';
import { Img, useDelayRender } from 'remotion';

/** Give up on the avatar after this long and show initials instead of stalling the render. */
const AVATAR_TIMEOUT_MS = 4000;

type Status = 'loading' | 'loaded' | 'failed';

/**
 * Preloads the avatar under its own delayRender with a short timeout, so an unreachable,
 * hanging or broken URL falls back to initials and never fails or stalls the render.
 */
function useAvatarStatus(url: string): Status {
  const [status, setStatus] = useState<Status>(url ? 'loading' : 'failed');
  const { delayRender, continueRender } = useDelayRender();

  useLayoutEffect(() => {
    if (!url) return;
    const handle = delayRender(`Loading avatar ${url}`);
    let settled = false;
    const settle = (result: Status) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      setStatus(result);
      continueRender(handle);
    };
    const timer = setTimeout(() => settle('failed'), AVATAR_TIMEOUT_MS);
    const image = new Image();
    image.onload = () => settle('loaded');
    image.onerror = () => settle('failed');
    image.src = url;
    return () => {
      image.onload = null;
      image.onerror = null;
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        continueRender(handle);
      }
    };
  }, [url, delayRender, continueRender]);

  return status;
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/[\s_-]+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]].map((word) => Array.from(word)[0]) : Array.from(words[0] ?? '?').slice(0, 2);
  return letters.join('').toUpperCase();
}

/** What the avatar circle shows: never an image without a URL, initials once loading failed. */
export function avatarContent(url: string, status: Status, broken: boolean): 'image' | 'initials' | 'pending' {
  if (url === '' || broken || status === 'failed') return 'initials';
  return status === 'loaded' ? 'image' : 'pending';
}

type AvatarProps = {
  url: string;
  name: string;
  size: number;
  /** Look of the initials when there is no image. */
  initials: { background: string; color: string; fontFamily: string };
};

/** Keyed by URL so a new URL (e.g. new Player inputProps) starts from fresh load state. */
export function Avatar(props: AvatarProps) {
  return <AvatarForUrl key={props.url} {...props} />;
}

function AvatarForUrl({ url, name, size, initials }: AvatarProps) {
  const status = useAvatarStatus(url);
  const [broken, setBroken] = useState(false);
  const content = avatarContent(url, status, broken);

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: initials.background,
      }}
    >
      {content === 'image' ? (
        <Img
          src={url}
          maxRetries={0}
          onError={() => setBroken(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      ) : (
        content === 'initials' && (
          <span
            style={{
              color: initials.color,
              fontFamily: initials.fontFamily,
              fontWeight: 700,
              fontSize: size * 0.36,
              letterSpacing: size * -0.01,
            }}
          >
            {initialsOf(name)}
          </span>
        )
      )}
    </div>
  );
}
