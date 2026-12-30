import type { Side } from '../../lib/battle/duel';
import type { FighterId } from '../../lib/battle/fighters';
import type { FormatId } from '../../lib/formats';
import type { UnwrappedStats } from '../../lib/stats/types';

export type BattleProps = {
  a: UnwrappedStats;
  b: UnwrappedStats;
  /** Never the same for both: see pairFighters. */
  fighters: Record<Side, FighterId>;
  format: FormatId;
  siteUrl?: string;
  muted?: boolean;
  soundtrack?: string;
};
