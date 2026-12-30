import type { Metadata } from 'next';
import { BattlePage } from '../../components/BattlePage';

/** Served for every /vs/<a>/<b>. */
export const metadata: Metadata = { title: 'A battle between two years' };

export default function Page() {
  return <BattlePage />;
}
