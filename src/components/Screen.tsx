'use client';

import { Player, type PlayerRef } from '@remotion/player';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { FORMATS, FPS, type FormatId } from '../lib/formats';
import type { Music } from './useMusic';

type ScreenProps<Props extends Record<string, unknown>> = {
  component: ComponentType<Props>;
  inputProps: Props;
  format: FormatId;
  /** Its length, in frames. */
  frames: number;
  /** Whether it plays with music, which needs a tap first. */
  waits: boolean;
  music: Music;
  /** What to show before it plays. */
  still: number;
  onPlaying: (playing: boolean) => void;
};

/** The video itself, live in the browser from the same code that renders the MP4. */
export function Screen<Props extends Record<string, unknown>>({ component, inputProps, format, frames, waits, music, still, onPlaying }: ScreenProps<Props>) {
  const player = useRef<PlayerRef>(null);
  const [started, setStarted] = useState(false);
  const { width, height } = FORMATS[format];

  useEffect(() => {
    const current = player.current;
    if (!current) return;
    const onPlay = () => {
      setStarted(true);
      onPlaying(true);
    };
    const onRest = () => onPlaying(false);
    current.addEventListener('play', onPlay);
    current.addEventListener('pause', onRest);
    current.addEventListener('ended', onRest);
    // Browsers only allow sound after a tap, so a video with music waits for one.
    if (!waits && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) current.play();
    return () => {
      current.removeEventListener('play', onPlay);
      current.removeEventListener('pause', onRest);
      current.removeEventListener('ended', onRest);
      onRest();
    };
    // Only when the player first appears; the sound toggle must not restart it.
  }, []);

  return (
    <div className="screen" style={{ aspectRatio: `${width} / ${height}`, ['--ratio' as string]: width / height }}>
      <Player
        ref={player}
        component={component}
        inputProps={inputProps}
        durationInFrames={frames}
        fps={FPS}
        compositionWidth={width}
        compositionHeight={height}
        controls
        clickToPlay
        // On, this takes the page's focus as soon as the player appears.
        spaceKeyToPlayOrPause={false}
        doubleClickToFullscreen
        initialFrame={waits ? still : 0}
        acknowledgeRemotionLicense
        style={{ width: '100%', height: '100%' }}
      />
      {!started && (
        <button
          className="play"
          type="button"
          disabled={waits && music.state === 'composing'}
          onClick={(event) => {
            player.current?.seekTo(0);
            player.current?.play(event);
          }}
        >
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
            <path d="M7 4.5v15l13-7.5z" fill="currentColor" />
          </svg>
          {!waits || music.state === 'failed' ? 'Play' : music.state === 'ready' ? 'Play with sound' : 'Composing the music…'}
        </button>
      )}
    </div>
  );
}

/** Silent until their own music is there, rather than starting with somebody else's. */
export function soundOf(muted: boolean, music: Music): { muted: boolean; soundtrack?: string } {
  return !muted && music.state === 'ready' ? { muted: false, soundtrack: music.url } : { muted: true };
}
