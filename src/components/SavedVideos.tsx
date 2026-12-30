'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { forgetVideo, savedVideos, type SavedVideo } from './library';

type Shown = SavedVideo & { url: string };

/** The finished videos this browser has kept. Nothing at all until there is one. */
export function SavedVideos() {
  const [videos, setVideos] = useState<Shown[]>([]);
  useEffect(() => {
    let urls: string[] = [];
    let gone = false;
    void savedVideos().then((found) => {
      if (gone) return;
      const shown = found.map((video) => ({ ...video, url: URL.createObjectURL(video.file) }));
      urls = shown.map(({ url }) => url);
      setVideos(shown);
    });
    return () => {
      gone = true;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, []);

  if (videos.length === 0) return null;
  return (
    <section className="saved page" aria-labelledby="saved-title">
      <h2 id="saved-title">Your videos</h2>
      <p className="hint">Kept in this browser only, up to twelve.</p>
      <ul>
        {videos.map(({ id, title, size, path, url, fileName }) => (
          <li key={id}>
            {/* A moment in, as every video opens on an empty frame. */}
            <video src={`${url}#t=2.5`} controls playsInline preload="metadata" aria-label={`${title}, ${size.toLowerCase()}`} />
            <Link href={path}>{title}</Link>
            <p className="hint">{size}</p>
            <div className="row">
              <a className="link" href={url} download={fileName}>
                Download
              </a>
              <button
                className="link"
                type="button"
                aria-label={`Remove ${title}, ${size.toLowerCase()}`}
                onClick={() => {
                  void forgetVideo(id);
                  setVideos((all) => all.filter((video) => video.id !== id));
                }}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
