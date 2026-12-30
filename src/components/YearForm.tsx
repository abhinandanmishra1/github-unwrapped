'use client';

import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react';
import { profilePath } from '../lib/share';
import { NameField, readName, useYear, YearField } from './fields';
import { warmYear } from './lookup';
import { recall, remember } from './memory';

/** One username, one film. */
export function YearForm({ years, defaultYear }: { years: number[]; defaultYear: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [leaving, startLeaving] = useTransition();
  const choice = useYear(years, defaultYear);

  // Whoever was looked up last.
  useEffect(() => {
    if (input.current && !input.current.value) input.current.value = recall().username ?? '';
    choice.look([input.current?.value]);
  }, []);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const read = readName(input.current, 'Type a GitHub username first.');
    if ('problem' in read) {
      setError(read.problem);
      input.current?.focus();
      return;
    }
    remember({ username: read.login });
    startLeaving(async () => {
      await warmYear(read.login, choice.year);
      window.location.assign(profilePath(read.login, { year: choice.year }));
    });
  };

  return (
    // The video's code is on its way while the name is still being typed.
    <form className="ask" onSubmit={submit} onFocus={() => void import('./Preview').catch(() => {})} noValidate>
      <NameField name="username" label="GitHub username" placeholder="octocat" input={input} error={error ? 'year-error' : undefined} onEdit={() => error && setError('')} onDone={() => choice.look([input.current?.value])} />
      <YearField {...choice} />
      <button className="button button-big" type="submit" disabled={leaving}>
        {leaving ? 'Reading the year…' : 'Make my film'}
      </button>
      <p className="field-error" id="year-error" role="alert">
        {error}
      </p>
    </form>
  );
}
