import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ArbScout AU',
  description: 'Australian bookmaker arbitrage scanner across featured sports markets.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
