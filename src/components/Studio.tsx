'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import { FORMATS, isFormatId, type FormatId } from '../lib/formats';
import type { Order } from '../lib/order';
import { recall, remember } from './memory';
import { warmYear } from './lookup';
import { ShareButtons } from './ShareButtons';
import { isBusy, isReady, progressText, save, useRenders } from './useRenders';
import { World } from './World';

const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];

type StudioProps = {
  /** The form this page came from. */
  home: { href: string; label: string };
  title: string;
  year: number;
  years: number[];
  onYear: (year: number) => void;
  /** Whose years to have ready before they are picked. */
  logins: string[];
  /** Said when the numbers are made up. */
  sampleNote: string | null;
  order: Order;
  sound: { on: boolean; onChange: (on: boolean) => void; about: string };
  caption: string;
  siteUrl?: string;
  screen: (format: FormatId) => ReactNode;
  /** Above the downloads: what can be changed about the video. */
  controls?: ReactNode;
  /** Below: the numbers behind it. */
  children: ReactNode;
};

/** A video with its sizes, downloads and share buttons: the page for one person or for a battle. */
export function Studio({ home, title, year, years, onYear, logins, sampleNote, order, sound, caption, siteUrl, screen, controls, children }: StudioProps) {
  const [format, setFormat] = useState<FormatId>('story');
  const [all, setAll] = useState(false);
  const [origin, setOrigin] = useState(siteUrl ?? '');
  useEffect(() => {
    if (!siteUrl) setOrigin(window.location.origin);
    const { format: last } = recall();
    if (last && isFormatId(last)) setFormat(last);
  }, [siteUrl]);

  // The picker answers at once, while the other year is still being read.
  const [asked, setAsked] = useState(year);
  const [leaving, startLeaving] = useTransition();
  const pickYear = (next: number) => {
    setAsked(next);
    startLeaving(() => onYear(next));
  };
  const warmUp = () => {
    if (sampleNote) return;
    const at = years.indexOf(year);
    for (const near of [years[at - 1], years[at + 1]]) if (near) for (const login of logins) warmYear(login, near);
  };

  const { get, start } = useRenders(order);
  const render = get(format);
  const label = FORMATS[format].label.toLowerCase();
  const kept = FORMAT_IDS.some((id) => {
    const status = get(id);
    return status?.state === 'done' && status.kept;
  });

  const download = async (which: FormatId) => {
    const done = get(which);
    const video = isReady(done) ? done : await start(which);
    if (video) save(video);
  };

  const downloadAll = async () => {
    setAll(true);
    // One after another: the server renders them one at a time anyway.
    for (const id of FORMAT_IDS) await download(id);
    setAll(false);
  };

  return (
    <World
      action={
        <Link className="nav-link" href={home.href}>
          {home.label}
        </Link>
      }
    >
      <main className="studio page" aria-busy={leaving} data-leaving={leaving}>
        <div className="stage">
          <div className="formats" role="group" aria-label="Video size">
            {FORMAT_IDS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === format}
                onClick={() => {
                  setFormat(id);
                  remember({ format: id });
                }}
              >
                <span className="shape" style={{ aspectRatio: `${FORMATS[id].width} / ${FORMATS[id].height}` }} aria-hidden="true" />
                {FORMATS[id].label}
              </button>
            ))}
          </div>
          {screen(format)}
          <p className="hint">
            {FORMATS[format].width} by {FORMATS[format].height}, made for {FORMATS[format].platforms.join(' and ')}
          </p>
        </div>

        <div className="panel">
          <div className="title">
            <h1>{leaving ? `Reading ${asked}…` : title}</h1>
            <label className="field field-inline">
              <span>Year</span>
              <select value={leaving ? asked : year} disabled={leaving} onPointerEnter={warmUp} onFocus={warmUp} onChange={(event) => pickYear(Number(event.target.value))}>
                {years.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
          </div>
          {sampleNote && <p className="sample">{sampleNote}</p>}

          {controls}
          <div className="sound">
            <label className="switch">
              <input type="checkbox" role="switch" checked={sound.on} onChange={(event) => sound.onChange(event.target.checked)} />
              <span className="track" aria-hidden="true" />
              Sound
            </label>
            <p className="hint">{sound.about}</p>
            <p className="hint">Want a song from Instagram’s library? Turn sound off, download, then add it in Instagram.</p>
          </div>

          <section className="downloads" aria-label="Download">
            <button className="button button-big" type="button" onClick={() => download(format)} disabled={isBusy(render)}>
              {render && isBusy(render) ? progressText(render) : isReady(render) ? `Download ${label} MP4 again` : `Download ${label} MP4`}
            </button>
            <button className="button button-quiet" type="button" onClick={downloadAll} disabled={all}>
              {all ? 'Making all four…' : 'Download all four'}
            </button>
            <ul className="renders" aria-live="polite">
              {FORMAT_IDS.map((id) => {
                const status = get(id);
                if (!status) return null;
                return (
                  <li key={id} data-state={status.state}>
                    <span>{FORMATS[id].label}</span>
                    {status.state === 'done' ? (
                      <a className="link" href={status.url} download={status.fileName}>
                        {status.outdated ? 'Download the older one' : 'Download again'}
                      </a>
                    ) : (
                      <span>{progressText(status)}</span>
                    )}
                    {isBusy(status) && (
                      <div className="bar" aria-hidden="true">
                        <div style={{ width: `${status.state === 'rendering' ? status.progress * 100 : 0}%` }} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {kept && <p className="hint">Finished videos stay in this browser, so you can close or refresh the page.</p>}
          </section>

          <ShareButtons caption={caption} format={format} url={`${origin}${order.path}`} get={get} start={start} />
          {children}
        </div>
      </main>
    </World>
  );
}
