import '@fontsource-variable/anek-latin';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'ScorePath', template: '%s | ScorePath' },
  description: 'Find the next best action for your credit score, and check that it worked.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
