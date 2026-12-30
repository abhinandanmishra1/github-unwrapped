'use client';

import { useEffect, useRef } from 'react';

/** A real film, on sample data, hung as a scroll. It plays silently, and only while it is on screen. */
export function Showreel({ name, label }: { name: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    // Autoplay is not in the markup, so that reduced motion shows the poster alone.
    if (!video || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const watcher = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void video.play().catch(() => {});
      else video.pause();
    });
    watcher.observe(video);
    return () => watcher.disconnect();
  }, []);
  return (
    <figure className="hanging">
      <video ref={ref} src={`/site/${name}.mp4`} poster={`/site/${name}-poster.webp`} width={432} height={768} muted loop playsInline preload="none" aria-label={label} />
    </figure>
  );
}
