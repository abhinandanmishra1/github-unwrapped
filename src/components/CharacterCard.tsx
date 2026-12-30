import { matchCharacter } from '../lib/shinobi/character';
import type { UnwrappedStats } from '../lib/stats/types';

/** Who they are most like, in words only, with the number that decided it. */
export function CharacterCard({ stats, whose }: { stats: UnwrappedStats; whose?: string }) {
  const { name, reason, also } = matchCharacter(stats);
  return (
    <section className="character">
      <h2>{whose ? `${whose} codes like` : 'The Naruto character you code like'}</h2>
      <p className="character-name">{name}</p>
      <p>{reason}</p>
      {also && <p className="hint">With a touch of {also}.</p>}
    </section>
  );
}
