'use client';

import { useEffect } from 'react';
import { normalizeUsername } from '../lib/github/normalize';
import { parseYear, yearsFor } from '../lib/params';
import { BAD_USERNAME } from '../lib/problems';
import { sampleStats } from '../lib/sample';
import { profilePath } from '../lib/share';
import type { UnwrappedStats } from '../lib/stats/types';
import { namesIn, useAddress } from './address';
import { findYear, LookupError, useFound } from './lookup';
import { Notice } from './Notice';
import { PreviewStudio } from './PreviewStudio';
import { Problem } from './Problem';

async function read(address: URL): Promise<UnwrappedStats> {
  const login = normalizeUsername(namesIn(address)[0] ?? '');
  if (!login) throw new LookupError(BAD_USERNAME, 'invalid_username');
  const year = parseYear(address.searchParams.get('year'));
  if (typeof year !== 'number') throw new LookupError(`${year.error}.`, 'invalid_year');
  return address.searchParams.get('sample') === '1' ? sampleStats(year, login) : findYear(login, year);
}

/** One person's year, at /u/<name>. */
export function YearPage() {
  const address = useAddress();
  const found = useFound(address?.href ?? null, () => read(address!));
  const stats = found.state === 'found' ? found.value : null;
  useEffect(() => {
    if (stats) document.title = `${stats.name}’s ${stats.year} in code`;
  }, [stats]);

  if (!address || found.state === 'looking') return <Notice title="Reading the year" text="Counting every contribution, streak and language on GitHub." busy />;
  if (found.state === 'failed') {
    const login = normalizeUsername(namesIn(address)[0] ?? '');
    const year = parseYear(address.searchParams.get('year'));
    return (
      <Problem error={found.error} sample={login && typeof year === 'number' ? profilePath(login, { year, sample: true }) : undefined}>
        {(className) => (
          <a className={className} href="/">
            Enter another username
          </a>
        )}
      </Problem>
    );
  }
  return <PreviewStudio key={`${found.value.login}:${found.value.year}`} stats={found.value} years={yearsFor([found.value], found.value.year)} />;
}
