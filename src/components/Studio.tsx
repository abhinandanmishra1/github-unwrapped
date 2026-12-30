'use client';

import { useCallback, useEffect, useState, useTransition, type ReactNode } from 'react';
import { FORMATS, isFormatId, type FormatId } from '../lib/formats';
import type { Order } from '../lib/order';
import { SITE_URL } from '../lib/site';
import { recall, remember } from './memory';
import { warmYear } from './lookup';
import { ShareButtons } from './ShareButtons';
import { isBusy, isReady, progressText, save, useRenders } from './useRenders';
import { World } from './World';

const FORMAT_IDS = Object.keys(FORMATS) as FormatId[];
/** Long enough to look at another size, or to pick another ninja, before work on this one begins. */
const SETTLE_MS = 1500;

type StudioProps = {
  /** The form this page came from. */
  home: { href: string; label: string };
  title: string;
  year: number;
  years: number[];
  /** Resolves once the other year is on show. */
  onYear: (year: number) => Promise<void>;
  /** Whose years to have ready before they are picked. */
  logins: string[];
  /** Said when the numbers are made up. */
  sampleNote: string | null;
  order: Order;
  sound: { on: boolean; onChange: (on: boolean) => void; about: string };
  caption: string;
  screen: (format: FormatId, onPlaying: (playing: boolean) => void) => ReactNode;
  /** Above the downloads: what can be changed about the video. */
  controls?: ReactNode;
  /** Below: the numbers behind it. */
  children: ReactNode;
};

/** A video with its sizes, downloads and share buttons: the page for one person or for a battle. */
export function Studio({ home, title, year, years, onYear, logins, sampleNote, order, sound, caption, screen, controls, children }: StudioProps) {
  const [format, setFormat] = useState<FormatId>('story');
  const [all, setAll] = useState(false);
  const [origin, setOrigin] = useState(SITE_URL);
  // Which size comes first is remembered, and nothing is made before that is known.
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    setOrigin(window.location.origin);
    const { format: last } = recall();
    if (last && isFormatId(last)) setFormat(last);
    setSettled(true);
  }, []);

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

  const { get, start, prepare, hold } = useRenders(order);
  // The size on show is made in the background, so that it is often there before it is asked for.
  useEffect(() => {
    if (!settled) return;
    let stop = () => {};
    const timer = setTimeout(() => (stop = prepare(format)), SETTLE_MS);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [settled, format, order.slug, order.signature, prepare]);
  const onPlaying = useCallback((playing: boolean) => hold(playing), [hold]);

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
    for (const id of FORMAT_IDS) await download(id);
    setAll(false);
  };

  return (
    <World
      action={
        <a className="nav-link" href={home.href}>
          {home.label}
        </a>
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
          {screen(format, onPlaying)}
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
              {render && isBusy(render) ? `Making it, ${progressText(render)}` : `Download the ${label} video`}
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
                        {status.outdated ? 'Download the older one' : 'Ready, download'}
                      </a>
                    ) : (
                      <span>{progressText(status)}</span>
                    )}
                    {(status.state === 'queued' || status.state === 'rendering') && (
                      <div className="bar" aria-hidden="true">
                        <div style={{ width: `${status.state === 'rendering' ? status.progress * 100 : 0}%` }} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {FORMAT_IDS.some((id) => isBusy(get(id))) ? (
              <p className="hint">It is made right here in your browser, so keep this page open until it is done.</p>
            ) : (
              <p className="hint">{kept ? 'Finished videos stay in this browser, so you can close or refresh the page.' : 'Videos are made in your own browser. Nothing is uploaded.'}</p>
            )}
          </section>

          <ShareButtons caption={caption} format={format} url={`${origin}${order.path}`} get={get} start={start} />
          {children}
        </div>
      </main>
    </World>
  );
}
