import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const sansFont = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const monoFont = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Financialist - Institutional Equity Terminal (NSE / BSE)',
  description:
    'Institutional-grade equity research terminal and 8-dimensional fundamental intelligence engine for Indian listed companies.',
  openGraph: {
    title: 'Financialist - Institutional Equity Terminal',
    description:
      'Institutional-grade equity research terminal and 8-dimensional fundamental intelligence engine for Indian listed companies.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Financialist - Institutional Equity Terminal',
    description: 'Institutional-grade equity research terminal for NSE & BSE listed companies.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`h-full bg-[#09090b] text-zinc-100 antialiased ${sansFont.variable} ${monoFont.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col font-sans bg-[#09090b] text-zinc-100 selection:bg-zinc-800 selection:text-zinc-100"
      >
        {children}
      </body>
    </html>
  );
}
