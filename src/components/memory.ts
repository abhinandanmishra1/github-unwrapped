// Small things remembered between visits, in localStorage. All of it can be missing.
import type { FormatId } from '../lib/formats';

type Memory = {
  username?: string;
  opponent?: string;
  format?: FormatId;
  sound?: boolean;
  /** Renders on their way, by order and format, so that a refresh finds them again. */
  jobs?: Record<string, { id: string; signature: string; at: number }>;
};

const KEY = 'github-unwrapped';

export function recall(): Memory {
  try {
    const memory: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return typeof memory === 'object' && memory !== null ? memory : {};
  } catch {
    return {};
  }
}

export function remember(changes: Memory): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...recall(), ...changes }));
  } catch {
    // Private windows may refuse.
  }
}
