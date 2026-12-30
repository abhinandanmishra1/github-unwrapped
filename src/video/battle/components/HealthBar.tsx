import { Avatar } from '../../components/Avatar';
import { clipLine } from '../../clipLine';
import type { Fighter } from '../../../lib/battle/fighters';
import type { UnwrappedStats } from '../../../lib/stats/types';
import { fitText } from '../../layout';
import { inkShadow, lineSize } from '../../shinobi/lettering';
import { ink } from '../../shinobi/theme';

const { colors, fonts } = ink;

type HealthBarProps = {
  stats: UnwrappedStats;
  fighter: Fighter;
  /** 0..1 */
  health: number;
  /** The pale part that drains a moment later. */
  trail: number;
  /** Which way it runs: the right-hand one is mirrored. */
  mirrored: boolean;
  width: number;
  scale: number;
};

/** One side of the scoreboard along the top: portrait, name and what is left of their health. */
export function HealthBar({ stats, fighter, health, trail, mirrored, width, scale: s }: HealthBarProps) {
  const portrait = 96 * s;
  const barW = width - portrait - 14 * s;
  const name = fitText(stats.name || stats.login, 22);
  const cut = 16 * s;
  const shape = mirrored ? `polygon(${cut}px 0, 100% 0, calc(100% - ${cut}px) 100%, 0 100%)` : `polygon(0 0, calc(100% - ${cut}px) 0, 100% 100%, ${cut}px 100%)`;
  const fill = (share: number, background: string) => (
    <div style={{ position: 'absolute', top: 0, bottom: 0, [mirrored ? 'right' : 'left']: 0, width: `${Math.max(share, 0) * 100}%`, background }} />
  );
  return (
    <div style={{ width, display: 'flex', flexDirection: mirrored ? 'row-reverse' : 'row', alignItems: 'center', gap: 14 * s, textAlign: mirrored ? 'right' : 'left' }}>
      <div style={{ flexShrink: 0, width: portrait, height: portrait, borderRadius: '50%', padding: 5 * s, background: fighter.colors.glow, boxSizing: 'border-box' }}>
        <Avatar url={stats.avatarUrl} name={stats.name || stats.login} size={portrait - 10 * s} initials={{ background: fighter.colors.cloth, color: colors.cream, fontFamily: fonts.display }} />
      </div>
      <div style={{ width: barW }}>
        <div style={{ ...clipLine(12 * s), fontFamily: fonts.display, fontSize: lineSize(name, barW, 42 * s), lineHeight: 1.25, color: colors.cream, textShadow: inkShadow(s) }}>{name}</div>
        <div style={{ position: 'relative', height: 34 * s, clipPath: shape, background: colors.sumi }}>
          <div style={{ position: 'absolute', inset: 4 * s, clipPath: shape, background: '#3a2630' }}>
            {fill(trail, '#fff0c8')}
            {fill(health, `linear-gradient(180deg, ${fighter.colors.glow}, ${fighter.colors.cloth})`)}
          </div>
        </div>
      </div>
    </div>
  );
}
