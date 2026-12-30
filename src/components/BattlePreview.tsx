'use client';

import { useMemo } from 'react';
import type { FormatId } from '../lib/formats';
import { SITE_URL } from '../lib/site';
import { Battle } from '../video/battle/Battle';
import { BATTLE_FRAMES } from '../video/battle/timing';
import type { BattleProps } from '../video/battle/types';
import { Screen, soundOf } from './Screen';
import type { Music } from './useMusic';

type BattlePreviewProps = Pick<BattleProps, 'a' | 'b' | 'fighters'> & { format: FormatId; muted: boolean; music: Music; onPlaying: (playing: boolean) => void };

/** Two people's years, as a fight. */
export default function BattlePreview({ a, b, fighters, format, muted, music, onPlaying }: BattlePreviewProps) {
  const inputProps = useMemo((): BattleProps => ({ a, b, fighters, format, siteUrl: SITE_URL, ...soundOf(muted, music) }), [a, b, fighters, format, muted, music]);
  return <Screen component={Battle} inputProps={inputProps} format={format} frames={BATTLE_FRAMES} waits={!muted} music={music} still={100} onPlaying={onPlaying} />;
}
