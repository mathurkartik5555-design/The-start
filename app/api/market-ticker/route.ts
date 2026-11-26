import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export interface MarketIndexItem {
  symbol: string;
  name: string;
  value: string;
  change: string;
  percent: string;
  isPositive: boolean;
  prefix?: string;
  asOf?: string;
}

interface TickerFeedConfig {
  symbol: string;
  name: string;
  yahooSymbol: string;
  prefix?: string;
  decimals: number;
  locale: 'en-IN' | 'en-US';
}

const YAHOO_FEEDS: TickerFeedConfig[] = [
  { symbol: 'NIFTY 50', name: 'Nifty 50', yahooSymbol: '^NSEI', decimals: 2, locale: 'en-IN' },
  { symbol: 'SENSEX', name: 'BSE Sensex', yahooSymbol: '^BSESN', decimals: 2, locale: 'en-IN' },
  { symbol: 'BANK NIFTY', name: 'Bank Nifty', yahooSymbol: '^NSEBANK', decimals: 2, locale: 'en-IN' },
  { symbol: 'USD/INR', name: 'Indian Rupee', yahooSymbol: 'INR=X', prefix: '₹', decimals: 2, locale: 'en-IN' },
  { symbol: 'NIFTY IT', name: 'Nifty IT Index', yahooSymbol: '^CNXIT', decimals: 2, locale: 'en-IN' },
  { symbol: 'INDIA VIX', name: 'Volatility Index', yahooSymbol: '^INDIAVIX', decimals: 2, locale: 'en-IN' },
  { symbol: 'BRENT CRUDE', name: 'Oil (bbl)', yahooSymbol: 'BZ=F', prefix: '$', decimals: 2, locale: 'en-US' },
  { symbol: 'GOLD (COMEX)', name: 'Gold ($/oz)', yahooSymbol: 'GC=F', prefix: '$', decimals: 2, locale: 'en-US' },
];

async function fetchYahooTicker(feed: TickerFeedConfig): Promise<MarketIndexItem | null> {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      feed.yahooSymbol
    )}?interval=1d&range=5d`;

    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
      cache: 'no-store',
    });

    if (!res.ok) return null;

    const json = await res.json();
    const result = json?.chart?.result?.[0];
    const meta = result?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number') return null;

    const price: number = meta.regularMarketPrice;
    const timestamps: number[] = Array.isArray(result?.timestamp) ? result.timestamp : [];
    const rawCloses: (number | null)[] = Array.isArray(result?.indicators?.quote?.[0]?.close)
      ? result.indicators.quote[0].close
      : [];

    const validBars: { ts: number; close: number }[] = [];
    for (let i = 0; i < rawCloses.length; i++) {
      const c = rawCloses[i];
      if (typeof c === 'number' && !Number.isNaN(c)) {
        validBars.push({ ts: timestamps[i] ?? 0, close: c });
      }
    }

    let prevClose: number = meta.chartPreviousClose ?? meta.previousClose ?? price;
    if (validBars.length >= 2) {
      const marketTimeSec = typeof meta.regularMarketTime === 'number' ? meta.regularMarketTime : 0;
      const lastBarDate = validBars[validBars.length - 1].ts
        ? new Date(validBars[validBars.length - 1].ts * 1000).toISOString().slice(0, 10)
        : '';
      const marketDate = marketTimeSec
        ? new Date(marketTimeSec * 1000).toISOString().slice(0, 10)
        : '';

      if (marketDate && lastBarDate && marketDate > lastBarDate) {
        prevClose = validBars[validBars.length - 1].close;
      } else {
        prevClose = validBars[validBars.length - 2].close;
      }
    }

    const diff = price - prevClose;
    const pct = prevClose > 0 ? (diff / prevClose) * 100 : 0;
    const isPositive = diff >= 0;

    const formattedValue = price.toLocaleString(feed.locale, {
      minimumFractionDigits: feed.decimals,
      maximumFractionDigits: feed.decimals,
    });

    const formattedChange = `${isPositive ? '+' : ''}${diff.toFixed(feed.decimals)}`;
    const formattedPct = `${isPositive ? '+' : ''}${pct.toFixed(2)}%`;

    const asOf =
      typeof meta.regularMarketTime === 'number'
        ? new Date(meta.regularMarketTime * 1000).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            timeZone: 'Asia/Kolkata',
          })
        : undefined;

    return {
      symbol: feed.symbol,
      name: feed.name,
      value: formattedValue,
      change: formattedChange,
      percent: formattedPct,
      isPositive,
      prefix: feed.prefix,
      asOf,
    };
  } catch (err) {
    console.warn(`Live ticker fetch failed for ${feed.symbol}:`, err);
    return null;
  }
}

async function fetchNseFiiDii(): Promise<MarketIndexItem[]> {
  try {
    const res = await fetch('https://www.nseindia.com/api/fiidiiTradeReact', {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'application/json',
        Referer: 'https://www.nseindia.com/reports/fii-dii',
      },
      cache: 'no-store',
    });

    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];

    const items: MarketIndexItem[] = [];
    for (const row of data) {
      const cat = String(row?.category || '').toUpperCase();
      const netNum = parseFloat(String(row?.netValue ?? '').replace(/,/g, ''));
      if (Number.isNaN(netNum)) continue;

      const isPositive = netNum >= 0;
      const absFormatted = Math.abs(netNum).toLocaleString('en-IN', {
        maximumFractionDigits: 0,
      });
      const signedValue = `${isPositive ? '+' : '-'}₹${absFormatted} Cr`;
      const shortDate = row?.date ? String(row.date).slice(0, 6).replace('-', ' ') : 'Latest';

      if (cat.includes('DII')) {
        items.push({
          symbol: 'DII NET',
          name: 'Domestic Institutional Flow',
          value: signedValue,
          change: isPositive ? 'Buy' : 'Sell',
          percent: shortDate,
          isPositive,
          asOf: row?.date,
        });
      } else if (cat.includes('FII') || cat.includes('FPI')) {
        items.push({
          symbol: 'FII/FPI NET',
          name: 'Foreign Institutional Flow',
          value: signedValue,
          change: isPositive ? 'Buy' : 'Sell',
          percent: shortDate,
          isPositive,
          asOf: row?.date,
        });
      }
    }

    return items;
  } catch (err) {
    console.warn('NSE FII/DII fetch failed:', err);
    return [];
  }
}

export async function GET() {
  try {
    const [yahooItems, fiiDiiItems] = await Promise.all([
      Promise.all(YAHOO_FEEDS.map(fetchYahooTicker)),
      fetchNseFiiDii(),
    ]);

    const items: MarketIndexItem[] = [
      ...yahooItems.filter((item): item is MarketIndexItem => item !== null),
      ...fiiDiiItems,
    ];

    return NextResponse.json(
      {
        success: items.length > 0,
        updatedAt: new Date().toISOString(),
        items,
      },
      {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  } catch (err: any) {
    console.error('Market ticker API error:', err);
    return NextResponse.json(
      { success: false, updatedAt: new Date().toISOString(), items: [] },
      { status: 500 }
    );
  }
}
