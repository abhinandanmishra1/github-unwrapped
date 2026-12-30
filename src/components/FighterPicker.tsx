'use client';

import type { Side } from '../lib/battle/duel';
import { FIGHTER_IDS, FIGHTERS, type FighterId } from '../lib/battle/fighters';

type FighterPickerProps = {
  side: Side;
  /** Said to people who cannot see which side it is on. */
  label: string;
  fighters: Record<Side, FighterId>;
  onChange: (fighters: Record<Side, FighterId>) => void;
};

/** One side's choice of ninja. The other side's is taken: nobody fights themselves. */
export function FighterPicker({ side, label, fighters, onChange }: FighterPickerProps) {
  const picked = FIGHTERS[fighters[side]];
  const taken = fighters[side === 'a' ? 'b' : 'a'];
  return (
    <fieldset className="roster">
      <legend>{label}</legend>
      <div className="roster-grid">
        {FIGHTER_IDS.map((id) => (
          <label key={id} className="fighter" style={{ ['--glow' as string]: FIGHTERS[id].colors.glow }} title={id === taken ? `${FIGHTERS[id].name} is taken` : `${FIGHTERS[id].name} ${FIGHTERS[id].title}`}>
            <input type="radio" name={`fighter-${side}`} value={id} checked={id === fighters[side]} disabled={id === taken} onChange={() => onChange({ ...fighters, [side]: id })} aria-label={`${FIGHTERS[id].name} ${FIGHTERS[id].title}, ${FIGHTERS[id].weaponName.toLowerCase()}`} />
            <img src={`/site/fighters/${id}.svg`} alt="" width={96} height={96} />
          </label>
        ))}
      </div>
      <p className="roster-pick">
        <strong style={{ color: picked.colors.glow }}>
          {picked.name} {picked.title}
        </strong>
        <span>
          {picked.weaponName}, finishing with {picked.ultimate}
        </span>
      </p>
    </fieldset>
  );
}
