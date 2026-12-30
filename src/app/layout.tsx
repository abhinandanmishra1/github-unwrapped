import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/kaisei-tokumin/latin-700.css';
import '@fontsource/reggae-one/latin-400.css';
import { SITE_URL } from '../lib/site';
import './globals.css';

const title = 'GitHub Unwrapped';
const description = 'Enter a GitHub username and see its year as a half-minute ninja film, then challenge somebody else. No sign-in.';

export const metadata: Metadata = {
  title,
  description,
  metadataBase: new URL(SITE_URL),
  openGraph: { title, description, type: 'website', images: [{ url: '/site/og.jpg', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', title, description, images: ['/site/og.jpg'] },
};

export const viewport: Viewport = { themeColor: '#10131f', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
