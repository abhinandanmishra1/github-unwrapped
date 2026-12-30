'use client';

import { useEffect } from 'react';
import { getRivals, type Rivals } from '../lib/battle/rivals';
import { normalizeUsername } from '../lib/github/normalize';
import { parseYear, sameLogin, yearsFor } from '../lib/params';
import { BAD_USERNAME } from '../lib/problems';
import { battlePath } from '../lib/share';
import { namesIn, useAddress } from './address';
import { BattleStudio } from './BattleStudio';
import { findYear, LookupError, useFound } from './lookup';
import { Notice } from './Notice';
import { Problem } from './Problem';

function loginsIn(address: URL): { a: string; b: string } | null {
  const [a, b] = namesIn(address).map(normalizeUsername);
  return a && b ? { a, b } : null;
}

async function read(address: URL): Promise<Rivals> {
  const { searchParams: query } = address;
  const logins = loginsIn(address);
  if (!logins) throw new LookupError(BAD_USERNAME, 'invalid_username');
  if (sameLogin(logins.a, logins.b)) throw new LookupError('A battle needs two different usernames.', 'same_person');
  const year = parseYear(query.get('year'));
  if (typeof year !== 'number') throw new LookupError(`${year.error}.`, 'invalid_year');
  return getRivals(findYear, logins, { year, sample: query.get('sample') === '1', fighters: { a: query.get('fa'), b: query.get('fb') } });
}

/** Two people's years as a fight, at /vs/<a>/<b>. */
export function BattlePage() {
  const address = useAddress();
  // Changing a fighter changes the link too, but asks for nobody new.
  const wanted = address && `${address.pathname}?year=${address.searchParams.get('year') ?? ''}&sample=${address.searchParams.get('sample') ?? ''}`;
  const found = useFound(wanted, () => read(address!));
  const rivals = found.state === 'found' ? found.value : null;
  useEffect(() => {
    if (rivals) document.title = `${rivals.a.name} vs ${rivals.b.name}, ${rivals.a.year}`;
  }, [rivals]);

  if (!address || found.state === 'looking') return <Notice title="Reading both years" text="Counting every contribution the two of them made on GitHub." busy />;
  if (found.state === 'failed') {
    const logins = loginsIn(address);
    const year = parseYear(address.searchParams.get('year'));
    return (
      <Problem error={found.error} sample={logins && typeof year === 'number' ? battlePath(logins, { year, sample: true }) : undefined}>
        {(className) => (
          <a className={className} href={`/${logins ? `?${new URLSearchParams(logins)}` : ''}#battle`}>
            Change the usernames
          </a>
        )}
      </Problem>
    );
  }
  const { a, b, fighters } = found.value;
  return <BattleStudio key={`${a.login}:${b.login}:${a.year}`} a={a} b={b} initialFighters={fighters} years={yearsFor([a, b], a.year)} />;
}
