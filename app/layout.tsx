import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/lib/theme';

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
  title: 'Financialist — Institutional Equity Terminal (NSE / BSE)',
  description:
    'Institutional-grade fundamental equity research terminal for NSE & BSE listed companies.',
  openGraph: {
    title: 'Financialist — Institutional Equity Terminal',
    description:
      'Institutional-grade fundamental equity research terminal for NSE & BSE listed companies.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Financialist — Institutional Equity Terminal',
    description: 'Institutional-grade equity research terminal for NSE & BSE listed companies.',
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var k='financialist-theme';var t=localStorage.getItem(k);var d=(t==='light'||t==='dark')?t:(window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');var r=document.documentElement;r.dataset.theme=d;r.classList.toggle('dark',d==='dark');r.style.colorScheme=d;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`h-full bg-[var(--bg-canvas)] text-[var(--text-primary)] antialiased ${sansFont.variable} ${monoFont.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col font-sans bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
