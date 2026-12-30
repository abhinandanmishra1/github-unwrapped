'use client';

import { useEffect, useState } from 'react';
import { FORMATS, type FormatId } from '../lib/formats';
import { linkedInShareUrl, whatsappShareUrl, xShareUrl } from '../lib/share';
import { isBusy, isReady, progressText, save, type Done, type Render } from './useRenders';

type ShareButtonsProps = {
  caption: string;
  format: FormatId;
  /** The page people should land on. */
  url: string;
  get: (format: FormatId) => Render | undefined;
  start: (format: FormatId) => Promise<Done | null>;
};

/** LinkedIn shows 4:5 the largest in its feed. */
const LINKEDIN_FORMAT: FormatId = 'portrait';

/** Whether this browser's share sheet takes a video file: phones mostly do. */
function useFileSharing(): boolean {
  const [can, setCan] = useState(false);
  useEffect(() => {
    try {
      setCan(navigator.canShare?.({ files: [new File([''], 'video.mp4', { type: 'video/mp4' })] }) ?? false);
    } catch {
      setCan(false);
    }
  }, []);
  return can;
}

export function ShareButtons({ caption, format, url, get, start }: ShareButtonsProps) {
  const canShareFiles = useFileSharing();
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const [note, setNote] = useState('');

  const current = get(format);
  const portrait = get(LINKEDIN_FORMAT);
  const ready = isReady(current) ? current : null;
  // The share sheet must open within moments of the tap, so the file has to be here already.
  const fetching = ready !== null && ready.file === undefined;

  useEffect(() => {
    setCopied(null);
    setNote('');
  }, [caption, format]);

  const share = async () => {
    setNote('');
    if (!ready) return void (await start(format));
    if (!ready.file) return setNote('The video could not be fetched. Download it and post it from your gallery.');
    try {
      await navigator.share({ files: [new File([ready.file], ready.fileName, { type: 'video/mp4' })], text: `${caption} ${url}` });
    } catch (error) {
      // Closing the sheet is not a failure.
      if ((error as Error).name !== 'AbortError') setNote('Your phone would not share the file. Download it and post it from your gallery.');
    }
  };

  const linkedIn = async () => {
    if (isReady(portrait)) {
      // The tab opens within the tap, before the download, so that it is not blocked as a pop-up.
      window.open(linkedInShareUrl(caption, url), '_blank', 'noopener');
      save(portrait);
      setNote('Your 4:5 video is downloading. Attach it to the LinkedIn post that just opened.');
      return;
    }
    if (await start(LINKEDIN_FORMAT)) setNote('Your 4:5 video is ready. Press “Post on LinkedIn” once more to download it and open the post.');
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${caption} ${url}`);
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  };

  return (
    <section className="share" aria-label="Share">
      <h2>Share</h2>
      {canShareFiles && (
        <button className="button button-quiet" type="button" onClick={share} disabled={fetching || isBusy(current)}>
          {fetching ? 'Fetching the video…' : ready ? 'Open share sheet' : current && isBusy(current) ? progressText(current) : `Share the ${FORMATS[format].label.toLowerCase()} video`}
        </button>
      )}
      <div className="row">
        <button className="button button-quiet" type="button" onClick={linkedIn} disabled={isBusy(portrait)}>
          {portrait && isBusy(portrait) ? progressText(portrait) : 'Post on LinkedIn'}
        </button>
        <a className="button button-quiet" href={xShareUrl(caption, url)} target="_blank" rel="noopener noreferrer">
          Post on X
        </a>
        <a className="button button-quiet" href={whatsappShareUrl(caption, url)} target="_blank" rel="noopener noreferrer">
          Send on WhatsApp
        </a>
      </div>
      <div className="caption">
        <p>{caption}</p>
        <button className="link" type="button" onClick={copy}>
          {copied === 'yes' ? 'Copied' : 'Copy caption'}
        </button>
      </div>
      <p className="hint" role="status">
        {copied === 'no' ? 'The browser blocked copying. Select the caption and copy it by hand.' : note}
      </p>
    </section>
  );
}
