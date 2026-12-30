'use client';

import { useCallback, useEffect, useState, type RefObject } from 'react';
import { normalizeUsername } from '../lib/github/normalize';
import { years as everyYear, yearsFor } from '../lib/params';
import { warmYear } from './lookup';

export type NameFieldProps = {
  name: string;
  label: string;
  placeholder: string;
  input: RefObject<HTMLInputElement | null>;
  /** The id of the message that says what is wrong with it. */
  error?: string;
  onEdit: () => void;
  /** Once they have finished typing. */
  onDone: () => void;
  enter?: 'go' | 'next';
};

export function NameField({ name, label, placeholder, input, error, onEdit, onDone, enter = 'go' }: NameFieldProps) {
  return (
    <label className="field field-name">
      <span>{label}</span>
      <input
        ref={input}
        name={name}
        type="text"
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint={enter}
        aria-invalid={error !== undefined}
        aria-describedby={error}
        onChange={onEdit}
        onBlur={onDone}
      />
    </label>
  );
}

type YearChoice = { year: number; years: number[]; pick: (year: number) => void; look: (names: (string | undefined)[]) => void };

/** The year picked on a form. Once it is known who it is for, only the years they were active in stay. */
export function useYear(all: number[], defaultYear: number): YearChoice {
  const [year, pick] = useState(all.includes(defaultYear) ? defaultYear : all[0]);
  const [years, setYears] = useState(all);
  // The page was exported some time ago: a new year may have begun since.
  useEffect(() => setYears((shown) => (shown === all ? everyYear() : shown)), [all]);
  const look = useCallback(
    async (names: (string | undefined)[]) => {
      const logins = names.flatMap((name) => normalizeUsername(name ?? '') ?? []);
      if (logins.length === 0) return;
      const found = await Promise.all(logins.map((login) => warmYear(login, year)));
      const people = found.flatMap((activeYears) => (activeYears ? [{ activeYears }] : []));
      const offered = people.length > 0 ? yearsFor(people, NaN) : everyYear();
      if (offered.length === 0) return;
      setYears(offered);
      pick((current) => (offered.includes(current) ? current : offered[0]));
      if (!offered.includes(year)) for (const login of logins) void warmYear(login, offered[0]);
    },
    [year],
  );
  return { year, years, pick, look };
}

export function YearField({ year, years, pick }: YearChoice) {
  return (
    <label className="field">
      <span>Year</span>
      <select name="year" value={year} onChange={(event) => pick(Number(event.target.value))}>
        {years.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

/** The username in a field, or what to say when there is none. */
export function readName(input: HTMLInputElement | null, empty: string): { login: string } | { problem: string } {
  const typed = input?.value ?? '';
  const login = normalizeUsername(typed);
  if (login) return { login };
  return { problem: typed.trim() ? 'GitHub usernames have letters, numbers and single hyphens.' : empty };
}
