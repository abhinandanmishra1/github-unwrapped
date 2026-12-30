'use client';

import { useMemo } from 'react';
import type { FormatId } from '../lib/formats';
import type { UnwrappedStats } from '../lib/stats/types';
import { YEAR_FRAMES } from '../video/timeline';
import { Unwrapped, type UnwrappedProps } from '../video/Unwrapped';
import { Screen, soundOf } from './Screen';
import type { Music } from './useMusic';

type PreviewProps = { stats: UnwrappedStats; format: FormatId; muted: boolean; music: Music; siteUrl?: string };

/** One person's year. */
export default function Preview({ stats, format, muted, music, siteUrl }: PreviewProps) {
  const inputProps = useMemo((): UnwrappedProps => ({ stats, format, siteUrl, ...soundOf(muted, music) }), [stats, format, siteUrl, muted, music]);
  return <Screen component={Unwrapped} inputProps={inputProps} format={format} frames={YEAR_FRAMES} waits={!muted} music={music} still={75} />;
}
