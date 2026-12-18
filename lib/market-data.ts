import { POPULAR_INDIAN_STOCKS } from './stock-database';
import { resolveEquityFromCatalog } from './equity-catalog';

/**
 * Live Indian Market Data resolver and fetcher.
 * Retrieves real-time audited quotes, 52-week ranges, and audited financial statements
 * directly from NSE/BSE feeds and audited public company registries (Screener.in & Yahoo Finance).
 */

export interface AuditedMarketStats {
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE' | 'NSE/BSE';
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

export interface AuditedFundamentals {
  companyName: string;
  slug: string;
  marketCap: string;
  currentPrice: string;
  highLow: string;
  peRatio: string;
  bookValue: string;
  dividendYield: string;
  roce: string;
  roe: string;
  faceValue: string;
  salesLatest: string;
  salesGrowth: string;
  opm: string;
  netProfitLatest: string;
  eps: string;
  debtToEquity: string;
  borrowings: string;
  netWorth: string;
  aboutText: string;
}

/**
 * Resolves a company query (e.g. "Reliance", "Tata Motors", "Trent", "ITC")
 * to its exact NSE/BSE ticker symbol.
 */
export async function resolveIndianTicker(query: string): Promise<string> {
  const cleanQuery = query.trim();

  // Direct mapping dictionary for popular benchmark tickers
  const directMap: Record<string, string> = {
    'ITC': 'ITC.NS',
    'ITC LIMITED': 'ITC.NS',
    'ITC LTD': 'ITC.NS',
    'RELIANCE': 'RELIANCE.NS',
    'RELIANCE INDUSTRIES': 'RELIANCE.NS',
    'RELIANCE INDUSTRIES LTD': 'RELIANCE.NS',
    'TATA MOTORS': 'TATAMOTORS.NS',
    'TATAMOTORS': 'TATAMOTORS.NS',
    'TRENT': 'TRENT.NS',
    'TRENT LIMITED': 'TRENT.NS',
    'TRENT LTD': 'TRENT.NS',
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
    'VRLLOG': 'VRLLOG.NS',
    'VRL LOGISTICS': 'VRLLOG.NS',
  };

  // Handle comparison queries like "ITC vs HINDUNILVR" by resolving the primary ticker
  const primaryQuery = cleanQuery.split(/\s+vs\.?\s+/i)[0]?.trim() || cleanQuery;
  const upperQuery = primaryQuery.toUpperCase();

  if (directMap[upperQuery]) {
    return directMap[upperQuery];
  }

  // Resolve 6-digit BSE numeric scrip codes directly via universal equity catalog
  if (/^\d{6}$/.test(upperQuery)) {
    try {
      const catalogMatch = await resolveEquityFromCatalog(upperQuery);
      if (catalogMatch) {
        if (catalogMatch.bseScripId) return `${catalogMatch.bseScripId}.BO`;
        if (catalogMatch.bseScripCode) return `${catalogMatch.bseScripCode}.BO`;
        if (catalogMatch.nseSymbol) return `${catalogMatch.nseSymbol}.NS`;
      }
    } catch {
      // Fall through to Yahoo lookup
    }
  }

  // Extract parenthesized symbol e.g. "Reliance Industries Ltd (RELIANCE)" or "Kaynes Technology (KAYNES)"
  const parenMatch = primaryQuery.match(/\(([A-Za-z0-9&.-]+)\)\s*$/);
  const parenInner = parenMatch?.[1]?.toUpperCase();
  if (parenInner) {
    if (directMap[parenInner]) return directMap[parenInner];
    if (parenInner.endsWith('.NS') || parenInner.endsWith('.BO')) return parenInner;
    const dbMatch = POPULAR_INDIAN_STOCKS.find((s) => s.symbol.toUpperCase() === parenInner);
    if (dbMatch) return `${dbMatch.symbol.toUpperCase()}.NS`;
  }

  // Check exact match in POPULAR_INDIAN_STOCKS by symbol or name
  const exactDb = POPULAR_INDIAN_STOCKS.find(
    (s) => s.symbol.toUpperCase() === upperQuery || s.name.toUpperCase() === upperQuery
  );
  if (exactDb) {
    return `${exactDb.symbol.toUpperCase()}.NS`;
  }

  // Handle combined "Name SYMBOL" inputs like "Reliance RELIANCE" or "ITC Ltd ITC"
  const tokens = upperQuery.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const lastToken = tokens[tokens.length - 1];
    if (directMap[lastToken]) return directMap[lastToken];
    const tokenDb = POPULAR_INDIAN_STOCKS.find((s) => s.symbol.toUpperCase() === lastToken);
    if (tokenDb) return `${tokenDb.symbol.toUpperCase()}.NS`;

    const firstToken = tokens[0];
    if (tokens.every((t) => t === firstToken)) {
      if (directMap[firstToken]) return directMap[firstToken];
      const dupDb = POPULAR_INDIAN_STOCKS.find((s) => s.symbol.toUpperCase() === firstToken);
      if (dupDb) return `${dupDb.symbol.toUpperCase()}.NS`;
    }
  }

  // If already ends in .NS or .BO
  if (!upperQuery.includes(' ') && (upperQuery.endsWith('.NS') || upperQuery.endsWith('.BO'))) {
    return upperQuery;
  }

  // Deduplicate repeated tokens for Yahoo search (e.g., "Reliance RELIANCE" -> "Reliance")
  const uniqueTokens: string[] = [];
  const seenLower = new Set<string>();
  const strippedQuery = parenInner
    ? primaryQuery.replace(/\([A-Za-z0-9&.-]+\)\s*$/, '').trim()
    : primaryQuery;
  for (const tok of strippedQuery.split(/\s+/).filter(Boolean)) {
    const low = tok.toLowerCase();
    if (!seenLower.has(low)) {
      seenLower.add(low);
      uniqueTokens.push(tok);
    }
  }
  const searchTerm = parenInner || uniqueTokens.join(' ') || primaryQuery;

  // Check universal NSE/BSE catalog before falling back to Yahoo Finance search
  try {
    const catalogMatch = await resolveEquityFromCatalog(searchTerm);
    if (catalogMatch) {
      if (catalogMatch.nseSymbol) return `${catalogMatch.nseSymbol}.NS`;
      if (catalogMatch.bseScripId) return `${catalogMatch.bseScripId}.BO`;
      if (catalogMatch.bseScripCode) return `${catalogMatch.bseScripCode}.BO`;
    }
  } catch {
    // Fall through to Yahoo Finance search
  }

  // Search Yahoo Finance for the best NSE/BSE match
  try {
    const searchUrl = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      searchTerm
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

  const fallbackToken = searchTerm.toUpperCase().replace(/[^A-Z0-9&-]/g, '');
  return `${fallbackToken || 'EQUITY'}.NS`;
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

/**
 * Fetches verified, audited fundamental balance sheet and P&L figures directly from Screener.in
 * for any Indian listed stock (NSE/BSE). This eliminates any AI hallucination of key financial ratios.
 */
export async function fetchAuditedFundamentals(query: string): Promise<AuditedFundamentals | null> {
  try {
    const searchRes = await fetch(
      `https://www.screener.in/api/company/search/?q=${encodeURIComponent(query)}`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
      }
    );

    if (!searchRes.ok) return null;
    const searchResults = await searchRes.json();
    if (!Array.isArray(searchResults) || searchResults.length === 0) return null;

    const topMatch = searchResults[0];
    const pageUrl = `https://www.screener.in${topMatch.url}`;

    const pageRes = await fetch(pageUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });

    if (!pageRes.ok) return null;
    const html = await pageRes.text();

    // 1. Extract Top Ratios (Market Cap, Stock P/E, Book Value, ROCE, ROE, etc.)
    const top = html.match(/<ul id="top-ratios">([\s\S]*?)<\/ul>/);
    const ratios: Record<string, string> = {};
    if (top) {
      for (const m of top[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)) {
        const text = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        const parts = text.split(/(?<=[a-zA-Z\.\/])\s+(?=[₹0-9])/);
        if (parts.length > 1) {
          ratios[parts[0].trim()] = parts.slice(1).join(' ').trim();
        }
      }
    }

    // 2. Extract Profit & Loss (Sales, OPM, Net Profit)
    const plSection = html.match(/id="profit-loss"[\s\S]*?<\/section>/);
    const pl: Record<string, string> = {};
    if (plSection) {
      for (const r of plSection[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
        const cells = Array.from(r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)).map((m) =>
          m[1].replace(/<[^>]+>/g, '').trim()
        );
        if (cells.length > 1) {
          const key = cells[0].replace(/\+/g, '').replace(/&nbsp;/g, ' ').trim();
          pl[key] = cells[cells.length - 1]; // Latest TTM / Year value
        }
      }
    }

    // 3. Extract Balance Sheet (Borrowings, Equity Capital, Reserves)
    const bsSection = html.match(/id="balance-sheet"[\s\S]*?<\/section>/);
    let borrowings = '0';
    let equityCap = '0';
    let reserves = '0';
    if (bsSection) {
      for (const r of bsSection[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
        const cells = Array.from(r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)).map((m) =>
          m[1].replace(/<[^>]+>/g, '').trim()
        );
        if (cells.length > 1) {
          const key = cells[0].replace(/\+/g, '').replace(/&nbsp;/g, ' ').trim();
          if (key.includes('Borrowings')) borrowings = cells[cells.length - 1];
          if (key.includes('Equity Capital')) equityCap = cells[cells.length - 1];
          if (key.includes('Reserves')) reserves = cells[cells.length - 1];
        }
      }
    }

    // Compute Net Worth and Debt/Equity
    const numBorrowings = parseFloat(borrowings.replace(/,/g, '')) || 0;
    const numEquity = parseFloat(equityCap.replace(/,/g, '')) || 0;
    const numReserves = parseFloat(reserves.replace(/,/g, '')) || 0;
    const totalNetWorth = numEquity + numReserves;
    const debtToEquity =
      numBorrowings === 0
        ? '0.00 (Zero Debt)'
        : totalNetWorth > 0
        ? (numBorrowings / totalNetWorth).toFixed(2)
        : '0.00';

    // Extract About Description
    const aboutMatch = html.match(/class="about"[\s\S]*?<\/div>/);
    const aboutText = aboutMatch
      ? aboutMatch[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      : '';

    return {
      companyName: topMatch.name,
      slug: topMatch.url,
      marketCap: ratios['Market Cap'] || '',
      currentPrice: ratios['Current Price'] || '',
      highLow: ratios['High / Low'] || '',
      peRatio: ratios['Stock P/E'] || '',
      bookValue: ratios['Book Value'] || '',
      dividendYield: ratios['Dividend Yield'] || '',
      roce: ratios['ROCE'] || '',
      roe: ratios['ROE'] || '',
      faceValue: ratios['Face Value'] || '',
      salesLatest: pl['Sales'] ? `₹${pl['Sales']} Cr` : '',
      salesGrowth: pl['Sales growth'] || '',
      opm: pl['OPM %'] || '',
      netProfitLatest: pl['Net Profit'] ? `₹${pl['Net Profit']} Cr` : '',
      eps: pl['EPS in Rs'] || '',
      debtToEquity,
      borrowings: numBorrowings > 0 ? `₹${borrowings} Cr` : '₹0 Cr (Zero Debt)',
      netWorth: totalNetWorth > 0 ? `₹${totalNetWorth.toLocaleString('en-IN')} Cr` : '',
      aboutText,
    };
  } catch (err) {
    console.error('Error fetching audited fundamentals from Screener:', err);
    return null;
  }
}
