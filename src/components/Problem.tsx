import type { ReactNode } from 'react';
import { PASSING, PROBLEM_TITLES } from '../lib/problems';
import type { LookupError } from './lookup';
import { Notice } from './Notice';

/** Why a page could not be made, and what to do about it. */
export function Problem({ error, sample, children }: { error: LookupError; /** Where to see it with made-up data. */ sample?: string; children: (quiet: string) => ReactNode }) {
  const offerSample = error.code === 'missing_token' && sample;
  const retry = PASSING.includes(error.code);
  const text = error.login && error.code === 'not_found' ? `No GitHub user is called ${error.login}. Check the spelling?` : error.message;
  return (
    <Notice title={PROBLEM_TITLES[error.code] ?? 'Something went wrong'} text={text}>
      {offerSample && (
        <a className="button" href={sample}>
          Try it with sample data
        </a>
      )}
      {retry && (
        <button className="button" type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
      )}
      {children(offerSample || retry ? 'button button-quiet' : 'button')}
    </Notice>
  );
}
