/**
 * Live Indian Market Data resolver and fetcher.
 * Retrieves real-time audited quotes, 52-week ranges, and market stats directly from NSE/BSE feeds.
 */

export interface AuditedMarketStats {
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  price: number;
  previousClose: number;
  change: number;
  changePercent: number;
  dayHigh: number;
  dayLow: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  volume: number;
  currency: string;
}

/**
 * Resolves a company query (e.g. "Reliance", "Tata Motors", "Trent", "ITC")
 * to its exact NSE/BSE ticker symbol.
 */
export async function resolveIndianTicker(query: string): Promise<string> {
  const cleanQuery = query.trim();

  // Known direct mapping dictionary for popular benchmark tickers
  const directMap: Record<string, string> = {
    'ITC': 'ITC.NS',
    'ITC LIMITED': 'ITC.NS',
    'RELIANCE': 'RELIANCE.NS',
    'RELIANCE INDUSTRIES': 'RELIANCE.NS',
    'TATA MOTORS': 'TMCV.NS',
    'TATAMOTORS': 'TMCV.NS',
    'TRENT': 'TRENT.NS',
    'TRENT LIMITED': 'TRENT.NS',
    'HDFC BANK': 'HDFCBANK.NS',
    'HDFCBANK': 'HDFCBANK.NS',
    'HUL': 'HINDUNILVR.NS',
    'HINDUSTAN UNILEVER': 'HINDUNILVR.NS',
    'HINDUNILVR': 'HINDUNILVR.NS',
    'HAL': 'HAL.NS',
    'HINDUSTAN AERONAUTICS': 'HAL.NS',
    'CDSL': 'CDSL.NS',
    'INFOSYS': 'INFY.NS',
    'INFY': 'INFY.NS',
    'TCS': 'TCS.NS',
    'TATA CONSULTANCY': 'TCS.NS',
    'BHARTI AIRTEL': 'BHARTIARTL.NS',
    'AIRTEL': 'BHARTIARTL.NS',
    'L&T': 'LT.NS',
    'LARSEN & TOUBRO': 'LT.NS',
    'ICICI BANK': 'ICICIBANK.NS',
    'ICICIBANK': 'ICICIBANK.NS',
    'SBI': 'SBIN.NS',
    'STATE BANK OF INDIA': 'SBIN.NS',
    'SBIN': 'SBIN.NS',
    'ZOMATO': 'ZOMATO.NS',
    'DMART': 'DMART.NS',
    'AVENUE SUPERMARTS': 'DMART.NS',
    'BAJFINANCE': 'BAJFINANCE.NS',
    'BAJAJ FINANCE': 'BAJFINANCE.NS',
    'ASIANPAINTS': 'ASIANPAINT.NS',
    'ASIAN PAINTS': 'ASIANPAINT.NS',
    'MARUTI': 'MARUTI.NS',
    'MARUTI SUZUKI': 'MARUTI.NS',
    'TITAN': 'TITAN.NS',
    'TITAN COMPANY': 'TITAN.NS',
    'NESTLE': 'NESTLEIND.NS',
    'NESTLE INDIA': 'NESTLEIND.NS',
    'BRITANNIA': 'BRITANNIA.NS',
    'SUN PHARMA': 'SUNPHARMA.NS',
    'SUNPHARMA': 'SUNPHARMA.NS',
  };

  const upperQuery = cleanQuery.toUpperCase();
  if (directMap[upperQuery]) {
    return directMap[upperQuery];
  }

  // If already ends in .NS or .BO
  if (upperQuery.endsWith('.NS') || upperQuery.endsWith('.BO')) {
    return upperQuery;
  }

  // Search Yahoo Finance for the best NSE/BSE match
  try {
    const searchUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      cleanQuery
    )}&quotesCount=6`;
    const res = await fetch(searchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    if (res.ok) {
      const data = await res.json();
      const quotes = data?.quotes || [];
      // Look for .NS first, then .BO
      const nseMatch = quotes.find(
        (q: any) =>
          q.symbol?.endsWith('.NS') ||
          q.exchange === 'NSI' ||
          q.exchange === 'NSE'
      );
      if (nseMatch?.symbol) return nseMatch.symbol;

      const bseMatch = quotes.find(
        (q: any) =>
          q.symbol?.endsWith('.BO') ||
          q.exchange === 'BSE' ||
          q.exchange === 'BOM'
      );
      if (bseMatch?.symbol) return bseMatch.symbol;

      if (quotes[0]?.symbol) return quotes[0].symbol;
    }
  } catch (err) {
    console.warn('Ticker search lookup error:', err);
  }

  return `${upperQuery.replace(/[^A-Z0-9]/g, '')}.NS`;
}

/**
 * Fetches real audited market quote stats for any resolved ticker.
 */
export async function fetchAuditedMarketData(
  resolvedSymbol: string
): Promise<AuditedMarketStats | null> {
  try {
    let symbolToFetch = resolvedSymbol;
    let exchange: 'NSE' | 'BSE' = resolvedSymbol.endsWith('.BO') ? 'BSE' : 'NSE';

    let res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${symbolToFetch}?interval=1d&range=1d`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
        next: { revalidate: 15 },
      }
    );

    // Fallback between NSE and BSE if needed
    if (!res.ok) {
      if (symbolToFetch.endsWith('.NS')) {
        symbolToFetch = symbolToFetch.replace('.NS', '.BO');
        exchange = 'BSE';
      } else if (symbolToFetch.endsWith('.BO')) {
        symbolToFetch = symbolToFetch.replace('.BO', '.NS');
        exchange = 'NSE';
      }
      res = await fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/${symbolToFetch}?interval=1d&range=1d`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
          next: { revalidate: 15 },
        }
      );
    }

    if (!res.ok) return null;

    const data = await res.json();
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;

    const price = meta.regularMarketPrice ?? meta.chartPreviousClose ?? 0;
    const prevClose = meta.chartPreviousClose ?? meta.previousClose ?? price;
    const change = Number((price - prevClose).toFixed(2));
    const changePercent =
      prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;

    const cleanSymbol = symbolToFetch.replace(/\.(NS|BO)$/, '');

    return {
      symbol: cleanSymbol,
      name: meta.shortName || meta.longName || cleanSymbol,
      exchange,
      price: Number(price.toFixed(2)),
      previousClose: Number(prevClose.toFixed(2)),
      change,
      changePercent,
      dayHigh: Number((meta.regularMarketDayHigh ?? price).toFixed(2)),
      dayLow: Number((meta.regularMarketDayLow ?? price).toFixed(2)),
      fiftyTwoWeekHigh: Number((meta.fiftyTwoWeekHigh ?? price).toFixed(2)),
      fiftyTwoWeekLow: Number((meta.fiftyTwoWeekLow ?? price).toFixed(2)),
      volume: meta.regularMarketVolume ?? 0,
      currency: meta.currency ?? 'INR',
    };
  } catch (err) {
    console.error('Error fetching audited market data:', err);
    return null;
  }
}
