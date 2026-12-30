import type { ReactNode } from 'react';
import { World } from './World';

/** A page with one thing to say: an error, or that something is on its way. */
export function Notice({ title, text, busy = false, children }: { title: string; text: string; busy?: boolean; children?: ReactNode }) {
  return (
    <World>
      <main className="notice page" aria-busy={busy}>
        <h1>{title}</h1>
        <p>{text}</p>
        {busy && <div className="bar bar-busy" role="progressbar" aria-label={title} />}
        {children && <div className="row">{children}</div>}
      </main>
    </World>
  );
}
