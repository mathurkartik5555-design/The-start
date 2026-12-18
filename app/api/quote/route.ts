import { NextRequest, NextResponse } from 'next/server';
import {
  resolveIndianTicker,
  fetchAuditedMarketData,
  fetchAuditedFundamentals,
  AuditedMarketStats,
} from '@/lib/market-data';

function parseScreenerPrice(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[₹$,\s]/g, '');
  const m = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const num = parseFloat(m[0]);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseHighLow(raw: string | undefined): { high: number | null; low: number | null } {
  if (!raw) return { high: null, low: null };
  const cleaned = raw.replace(/[₹$,\s]/g, '');
  const matches = cleaned.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length < 2) return { high: null, low: null };
  const a = parseFloat(matches[0]);
  const b = parseFloat(matches[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { high: null, low: null };
  return { high: Math.max(a, b), low: Math.min(a, b) };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const ticker = searchParams.get('ticker')?.trim();

    if (!ticker) {
      return NextResponse.json({ error: 'Ticker symbol is required' }, { status: 400 });
    }

    const resolvedSymbol = await resolveIndianTicker(ticker);
    let quote: AuditedMarketStats | null = await fetchAuditedMarketData(resolvedSymbol);

    if (!quote || !(quote.price > 0)) {
      const bareResolved = resolvedSymbol.replace(/\.(NS|BO)$/i, '');
      const fundamentals =
        (await fetchAuditedFundamentals(ticker)) ||
        (bareResolved && bareResolved.toUpperCase() !== ticker.toUpperCase()
          ? await fetchAuditedFundamentals(bareResolved)
          : null);

      const fallbackPrice = parseScreenerPrice(fundamentals?.currentPrice);
      if (fundamentals && fallbackPrice !== null) {
        const range = parseHighLow(fundamentals.highLow);
        const exchange: 'NSE' | 'BSE' =
          /^\d{6}$/.test(ticker) || resolvedSymbol.endsWith('.BO') ? 'BSE' : 'NSE';

        quote = {
          symbol: /^\d{6}$/.test(ticker) ? ticker : bareResolved || ticker.toUpperCase(),
          name: fundamentals.companyName || ticker.toUpperCase(),
          exchange,
          price: Number(fallbackPrice.toFixed(2)),
          previousClose: Number(fallbackPrice.toFixed(2)),
          change: 0,
          changePercent: 0,
          dayHigh: Number(fallbackPrice.toFixed(2)),
          dayLow: Number(fallbackPrice.toFixed(2)),
          fiftyTwoWeekHigh: Number((range.high ?? fallbackPrice).toFixed(2)),
          fiftyTwoWeekLow: Number((range.low ?? fallbackPrice).toFixed(2)),
          volume: 0,
          currency: 'INR',
        };
      }
    }

    if (!quote) {
      return NextResponse.json(
        { error: `Could not retrieve live market quote for ${ticker} on NSE/BSE` },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, quote },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
        },
      }
    );
  } catch (err: any) {
    console.error('Quote fetch error:', err);
    return NextResponse.json({ error: err.message || 'Internal quote error' }, { status: 500 });
  }
}
