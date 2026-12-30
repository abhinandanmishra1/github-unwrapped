import type { Metadata } from 'next';
import { YearPage } from '../../components/YearPage';

/** Served for every /u/<name>. */
export const metadata: Metadata = { title: 'A year in code' };

export default function Page() {
  return <YearPage />;
}
