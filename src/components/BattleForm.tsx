'use client';

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import type { Side } from '../lib/battle/duel';
import { FIGHTER_IDS, FIGHTERS, type FighterId } from '../lib/battle/fighters';
import { normalizeUsername } from '../lib/github/normalize';
import { sameLogin } from '../lib/params';
import { battlePath } from '../lib/share';
import { NameField, readName, useYear, YearField } from './fields';
import { FighterPicker } from './FighterPicker';
import { warmYear } from './lookup';
import { recall, remember } from './memory';

const SIDES = ['a', 'b'] as const;

/** Two usernames and a ninja each, facing one another. */
export function BattleForm({ years, defaultYear }: { years: number[]; defaultYear: number }) {
  const inputs = { a: useRef<HTMLInputElement>(null), b: useRef<HTMLInputElement>(null) };
  const [fighters, setFighters] = useState<Record<Side, FighterId>>({ a: 'ember', b: 'tide' });
  const [error, setError] = useState<{ side: Side; text: string } | null>(null);
  const [leaving, startLeaving] = useTransition();
  const choice = useYear(years, defaultYear);
  const look = () => choice.look(SIDES.map((side) => inputs[side].current?.value));

  // Whoever the link names, or else whoever fought last.
  useEffect(() => {
    const { username, opponent } = recall();
    const query = new URLSearchParams(window.location.search);
    const names = { a: normalizeUsername(query.get('a') ?? ''), b: normalizeUsername(query.get('b') ?? '') };
    const known = { a: names.a ?? username, b: names.b ?? (names.a ? undefined : opponent) };
    for (const side of SIDES) {
      const input = inputs[side].current;
      if (input && !input.value) input.value = known[side] ?? '';
    }
    // Only for a battle that is really coming: most visitors make their own film first.
    if (names.a || names.b) look();
  }, []);

  const shuffle = () => {
    const a = FIGHTER_IDS[Math.floor(Math.random() * FIGHTER_IDS.length)];
    const others = FIGHTER_IDS.filter((id) => id !== a);
    setFighters({ a, b: others[Math.floor(Math.random() * others.length)] });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const refuse = (side: Side, text: string) => {
      setError({ side, text });
      inputs[side].current?.focus();
    };
    const logins = { a: '', b: '' };
    for (const side of SIDES) {
      const read = readName(inputs[side].current, side === 'a' ? 'Type your GitHub username first.' : 'Type the username you want to fight.');
      if ('problem' in read) return refuse(side, read.problem);
      logins[side] = read.login;
    }
    if (sameLogin(logins.a, logins.b)) return refuse('b', 'Pick somebody else: nobody can fight themselves.');
    remember({ username: logins.a, opponent: logins.b });
    startLeaving(async () => {
      await Promise.all(SIDES.map((side) => warmYear(logins[side], choice.year)));
      window.location.assign(battlePath(logins, { year: choice.year, fighters }));
    });
  };

  const corner = (side: Side) => (
    <div className="corner" data-side={side}>
      <NameField
        name={side === 'a' ? 'username' : 'opponent'}
        label={side === 'a' ? 'Your username' : 'Their username'}
        placeholder={side === 'a' ? 'octocat' : 'hubot'}
        input={inputs[side]}
        error={error?.side === side ? 'battle-error' : undefined}
        onEdit={() => error && setError(null)}
        onDone={look}
        enter={side === 'a' ? 'next' : 'go'}
      />
      <FighterPicker side={side} label={side === 'a' ? 'Your ninja' : 'Their ninja'} fighters={fighters} onChange={setFighters} />
    </div>
  );

  return (
    <form className="arena" onSubmit={submit} onFocus={() => void import('./BattlePreview').catch(() => {})} noValidate>
      {corner('a')}
      <div className="faceoff">
        <div className="faceoff-figures" aria-hidden="true">
          {SIDES.map((side) => (
            <img key={fighters[side]} data-side={side} src={`/site/fighters/${fighters[side]}-full.svg`} alt="" width={250} height={236} style={{ ['--glow' as string]: FIGHTERS[fighters[side]].colors.glow }} />
          ))}
          <span>VS</span>
        </div>
        <div className="faceoff-go">
          <YearField {...choice} />
          <button className="button button-big" type="submit" disabled={leaving}>
            {leaving ? 'Reading both years…' : 'Start the fight'}
          </button>
        </div>
        <p className="field-error" id="battle-error" role="alert">
          {error?.text}
        </p>
        <button className="link" type="button" onClick={shuffle}>
          Shuffle the ninjas
        </button>
      </div>
      {corner('b')}
    </form>
  );
}
