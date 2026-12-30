'use client';

import { useMemo } from 'react';
import type { FormatId } from '../lib/formats';
import { Battle } from '../video/battle/Battle';
import { BATTLE_FRAMES } from '../video/battle/timing';
import type { BattleProps } from '../video/battle/types';
import { Screen, soundOf } from './Screen';
import type { Music } from './useMusic';

type BattlePreviewProps = Pick<BattleProps, 'a' | 'b' | 'fighters' | 'siteUrl'> & { format: FormatId; muted: boolean; music: Music };

/** Two people's years, as a fight. */
export default function BattlePreview({ a, b, fighters, format, muted, music, siteUrl }: BattlePreviewProps) {
  const inputProps = useMemo((): BattleProps => ({ a, b, fighters, format, siteUrl, ...soundOf(muted, music) }), [a, b, fighters, format, siteUrl, muted, music]);
  return <Screen component={Battle} inputProps={inputProps} format={format} frames={BATTLE_FRAMES} waits={!muted} music={music} still={100} />;
}
