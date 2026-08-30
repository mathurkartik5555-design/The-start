import { NextRequest, NextResponse } from 'next/server';
import { resolveIndianTicker, fetchAuditedMarketData } from '@/lib/market-data';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const ticker = searchParams.get('ticker')?.trim();

    if (!ticker) {
      return NextResponse.json({ error: 'Ticker symbol is required' }, { status: 400 });
    }

    const resolvedSymbol = await resolveIndianTicker(ticker);
    const quote = await fetchAuditedMarketData(resolvedSymbol);

    if (!quote) {
      return NextResponse.json(
        { error: `Could not retrieve live market quote for ${ticker} on NSE/BSE` },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, quote });
  } catch (err: any) {
    console.error('Quote fetch error:', err);
    return NextResponse.json({ error: err.message || 'Internal quote error' }, { status: 500 });
  }
}
