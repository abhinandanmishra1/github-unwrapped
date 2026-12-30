'use client';

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { sameLogin } from '../lib/params';
import { battlePath } from '../lib/share';
import { NameField, readName } from './fields';
import { warmYear } from './lookup';
import { recall, remember } from './memory';

/** From one person's year straight into a fight with somebody else's. */
export function ChallengeForm({ login, year, sample }: { login: string; year: number; sample: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [leaving, startLeaving] = useTransition();

  useEffect(() => {
    const { opponent } = recall();
    if (input.current && !input.current.value && opponent && !sameLogin(opponent, login)) input.current.value = opponent;
  }, [login]);

  const warm = () => {
    const read = readName(input.current, '');
    if (!sample && 'login' in read) void warmYear(read.login, year);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const read = readName(input.current, 'Type the username you want to fight.');
    const problem = 'problem' in read ? read.problem : sameLogin(read.login, login) ? 'Pick somebody else: nobody can fight themselves.' : '';
    if (problem || 'problem' in read) {
      setError(problem);
      input.current?.focus();
      return;
    }
    remember({ username: login, opponent: read.login });
    startLeaving(async () => {
      if (!sample) await warmYear(read.login, year);
      window.location.assign(battlePath({ a: login, b: read.login }, { year, sample }));
    });
  };

  return (
    <section className="challenge">
      <h2>Think anyone can beat this?</h2>
      <p>Name somebody. Each month is a round, and whoever made more contributions on more days wins it.</p>
      <form onSubmit={submit} onFocus={() => void import('./BattlePreview').catch(() => {})} noValidate>
        <NameField name="opponent" label="Their username" placeholder="hubot" input={input} error={error ? 'challenge-error' : undefined} onEdit={() => error && setError('')} onDone={warm} />
        <button className="button button-big" type="submit" disabled={leaving}>
          {leaving ? 'Reading both years…' : 'Challenge'}
        </button>
      </form>
      <p className="field-error" id="challenge-error" role="alert">
        {error}
      </p>
    </section>
  );
}
