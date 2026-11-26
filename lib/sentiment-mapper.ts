import { POPULAR_INDIAN_STOCKS } from './stock-database';

export interface ResolvedEquityTopic {
  topic: string;
  companyName: string;
  ticker: string;
}

/**
 * Resolves an Indian equity ticker and optional company name into a disambiguated
 * search topic tailored for multi-platform social and financial sentiment extraction.
 *
 * Bare tickers like TCS, HAL, TRENT, ITC, RELIANCE often conflict with dictionary words,
 * technical acronyms, or non-financial public figures. Mapping to `${companyName} stock`
 * maximizes relevance across Reddit, X, YouTube, Hacker News, Polymarket, and web search.
 */
export function resolveEquityTopic(
  ticker: string,
  companyName?: string
): ResolvedEquityTopic {
  const cleanTicker = (ticker || '')
    .trim()
    .replace(/^\$/, '')
    .replace(/\.(NS|BO)$/i, '')
    .toUpperCase();

  const cleanProvidedCompany = companyName?.trim();

  // 1. Try to find an exact match in the curated Indian equities database by symbol
  let matchedStock = POPULAR_INDIAN_STOCKS.find(
    (stock) => stock.symbol.toUpperCase() === cleanTicker
  );

  // 2. If not found by symbol but company name provided, try matching by company name
  if (!matchedStock && cleanProvidedCompany) {
    const lowerProvided = cleanProvidedCompany.toLowerCase();
    matchedStock = POPULAR_INDIAN_STOCKS.find(
      (stock) =>
        stock.name.toLowerCase() === lowerProvided ||
        stock.name.toLowerCase().startsWith(lowerProvided) ||
        lowerProvided.startsWith(stock.name.toLowerCase())
    );
  }

  if (matchedStock) {
    const finalCompanyName = cleanProvidedCompany || matchedStock.name;
    // Disambiguate with "stock" (e.g., "Reliance Industries Ltd stock")
    const topic = `${finalCompanyName} stock`;
    return {
      topic,
      companyName: finalCompanyName,
      ticker: matchedStock.symbol,
    };
  }

  // 3. If company name was explicitly provided even if ticker wasn't found in database
  if (cleanProvidedCompany && cleanProvidedCompany.toLowerCase() !== cleanTicker.toLowerCase()) {
    return {
      topic: `${cleanProvidedCompany} stock`,
      companyName: cleanProvidedCompany,
      ticker: cleanTicker || 'UNKNOWN',
    };
  }

  // 4. Fallback for custom / unlisted tickers without explicit company name
  if (cleanTicker) {
    return {
      topic: `${cleanTicker} stock share price India`,
      companyName: cleanTicker,
      ticker: cleanTicker,
    };
  }

  // 5. Default fallback
  return {
    topic: 'Indian stock market',
    companyName: 'Nifty 50',
    ticker: 'NIFTY',
  };
}
