import Link from 'next/link';
import type { ReactNode } from 'react';
import { REPO, REPO_URL } from '../lib/repo';
import { Petals } from './Petals';

/** The village around every page. `scenic` leaves the sky to the page itself. */
export function World({ scenic = false, action, children }: { scenic?: boolean; action?: ReactNode; children: ReactNode }) {
  return (
    <div className="world">
      {!scenic && <div className="sky" aria-hidden="true" />}
      <Petals />
      <header className="top page">
        <Link className="wordmark" href="/">
          GitHub Unwrapped
        </Link>
        <nav aria-label="Main">
          {action ?? (
            <Link className="nav-link" href="/#battle">
              Battle
            </Link>
          )}
          <RepoLink />
        </nav>
      </header>
      {children}
      <footer className="foot page">
        <p>
          Unofficial fan-made theme. Not affiliated with or endorsed by the Naruto rights holders. Not made by or affiliated with GitHub. The code is at <a href={REPO_URL}>{REPO}</a>.
        </p>
      </footer>
    </div>
  );
}

function RepoLink() {
  return (
    <a className="nav-link" href={REPO_URL} aria-label="Source on GitHub">
      {/* A branch leaving the trunk */}
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <circle cx="6" cy="5" r="2.6" />
        <circle cx="6" cy="19" r="2.6" />
        <circle cx="18" cy="8" r="2.6" />
        <path d="M6 7.600v8.800M18 10.600c0 4-6 3-10.500 6" />
      </svg>
      <span className="wide-only">Source on GitHub</span>
    </a>
  );
}
