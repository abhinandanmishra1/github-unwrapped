import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import '@fontsource/kaisei-tokumin/latin-700.css';
import '@fontsource/reggae-one/latin-400.css';
import { metadataBase } from '../server/site';
import './globals.css';

const title = 'GitHub Unwrapped';
const description = 'Enter a GitHub username and see its year as a 30-second ninja film, then challenge somebody else. No sign-in.';

export async function generateMetadata(): Promise<Metadata> {
  return {
    title,
    description,
    metadataBase: metadataBase(await headers()),
    openGraph: { title, description, type: 'website', images: [{ url: '/site/og.jpg', width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description, images: ['/site/og.jpg'] },
  };
}

export const viewport: Viewport = { themeColor: '#10131f', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
