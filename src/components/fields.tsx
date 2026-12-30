'use client';

import type { RefObject } from 'react';
import { normalizeUsername } from '../lib/github/normalize';

export type NameFieldProps = {
  name: string;
  label: string;
  placeholder: string;
  input: RefObject<HTMLInputElement | null>;
  /** The id of the message that says what is wrong with it. */
  error?: string;
  onEdit: () => void;
  enter?: 'go' | 'next';
};

export function NameField({ name, label, placeholder, input, error, onEdit, enter = 'go' }: NameFieldProps) {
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
      />
    </label>
  );
}

export function YearField({ years, defaultYear }: { years: number[]; defaultYear: number }) {
  return (
    <label className="field">
      <span>Year</span>
      <select name="year" defaultValue={years.includes(defaultYear) ? defaultYear : years[0]}>
        {years.map((year) => (
          <option key={year}>{year}</option>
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
