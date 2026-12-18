import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface ResolvedEquityTopic {
  topic: string;
  companyName: string;
  ticker: string;
}

/**
 * Lightweight symbol-to-issuer disambiguation map for ambiguous short NSE tickers
 * (e.g., TCS, HAL, TRENT, ITC, SBIN) that otherwise collide with English words or acronyms.
 * Extended at runtime by the live NSE/BSE catalog cache when available on disk.
 */
const EQUITY_DISAMBIGUATION_ALIASES: ReadonlyArray<{
  symbol: string;
  name: string;
}> = [
  { symbol: 'TCS', name: 'Tata Consultancy Services Ltd' },
  { symbol: 'RELIANCE', name: 'Reliance Industries Ltd' },
  { symbol: 'HAL', name: 'Hindustan Aeronautics Ltd' },
  { symbol: 'INFY', name: 'Infosys Ltd' },
  { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd' },
  { symbol: 'ITC', name: 'ITC Limited' },
  { symbol: 'TRENT', name: 'Trent Ltd' },
  { symbol: 'SBIN', name: 'State Bank of India' },
  { symbol: 'BHARTIARTL', name: 'Bharti Airtel Ltd' },
  { symbol: 'TATAMOTORS', name: 'Tata Motors Ltd' },
  { symbol: 'HINDUNILVR', name: 'Hindustan Unilever Ltd' },
  { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd' },
  { symbol: 'LT', name: 'Larsen & Toubro Ltd' },
  { symbol: 'BEL', name: 'Bharat Electronics Ltd' },
  { symbol: 'CDSL', name: 'Central Depository Services Ltd' },
  { symbol: 'BSE', name: 'BSE Limited' },
  { symbol: 'TITAN', name: 'Titan Company Ltd' },
  { symbol: 'MARUTI', name: 'Maruti Suzuki India Ltd' },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance Ltd' },
  { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical Industries Ltd' },
  { symbol: 'WIPRO', name: 'Wipro Ltd' },
  { symbol: 'ASIANPAINT', name: 'Asian Paints Ltd' },
  { symbol: 'NTPC', name: 'NTPC Ltd' },
  { symbol: 'ONGC', name: 'Oil & Natural Gas Corp Ltd' },
  { symbol: 'COALINDIA', name: 'Coal India Ltd' },
  { symbol: 'M&M', name: 'Mahindra & Mahindra Ltd' },
];

interface CachedCatalogEntry {
  symbol?: string;
  nseSymbol?: string | null;
  bseScripCode?: string | null;
  name?: string;
}

let cachedDiskAliases: CachedCatalogEntry[] | null = null;
let cachedDiskAt = 0;

function readDiskCatalogEntries(): CachedCatalogEntry[] {
  const now = Date.now();
  if (cachedDiskAliases && now - cachedDiskAt < 5 * 60 * 1000) {
    return cachedDiskAliases;
  }
  try {
    const cachePath =
      process.env.EQUITY_CATALOG_CACHE_PATH?.trim() ||
      path.join(os.tmpdir(), 'financialist-equity-catalog-v1.json');
    if (!fs.existsSync(cachePath)) {
      cachedDiskAliases = [];
      cachedDiskAt = now;
      return [];
    }
    const raw = fs.readFileSync(cachePath, 'utf-8');
    const parsed = JSON.parse(raw) as { items?: CachedCatalogEntry[] };
    cachedDiskAliases = Array.isArray(parsed?.items) ? parsed.items : [];
    cachedDiskAt = now;
    return cachedDiskAliases;
  } catch {
    cachedDiskAliases = [];
    cachedDiskAt = now;
    return [];
  }
}

function findAliasMatch(
  cleanTicker: string,
  cleanProvidedCompany?: string
): { symbol: string; name: string } | null {
  if (cleanTicker) {
    const exact = EQUITY_DISAMBIGUATION_ALIASES.find(
      (entry) => entry.symbol.toUpperCase() === cleanTicker
    );
    if (exact) return exact;
  }

  if (cleanProvidedCompany) {
    const lowerProvided = cleanProvidedCompany.toLowerCase();
    const byName = EQUITY_DISAMBIGUATION_ALIASES.find(
      (entry) =>
        entry.name.toLowerCase() === lowerProvided ||
        entry.name.toLowerCase().startsWith(lowerProvided) ||
        lowerProvided.startsWith(entry.name.toLowerCase())
    );
    if (byName) return byName;
  }

  const diskEntries = readDiskCatalogEntries();
  if (diskEntries.length > 0) {
    if (cleanTicker) {
      const diskBySym = diskEntries.find(
        (entry) =>
          entry &&
          typeof entry === 'object' &&
          (entry.symbol?.toUpperCase() === cleanTicker ||
            entry.nseSymbol?.toUpperCase() === cleanTicker ||
            entry.bseScripCode === cleanTicker) &&
          typeof entry.name === 'string' &&
          entry.name.trim().length > 0
      );
      if (diskBySym && diskBySym.symbol && diskBySym.name) {
        return { symbol: diskBySym.symbol, name: diskBySym.name };
      }
    }

    if (cleanProvidedCompany) {
      const lowerProvided = cleanProvidedCompany.toLowerCase();
      const diskByName = diskEntries.find(
        (entry) =>
          entry &&
          typeof entry === 'object' &&
          typeof entry.name === 'string' &&
          (entry.name.toLowerCase() === lowerProvided ||
            entry.name.toLowerCase().startsWith(lowerProvided) ||
            lowerProvided.startsWith(entry.name.toLowerCase()))
      );
      if (diskByName && diskByName.symbol && diskByName.name) {
        return { symbol: diskByName.symbol, name: diskByName.name };
      }
    }
  }

  return null;
}

/**
 * Resolves an Indian equity ticker and optional company name into a disambiguated
 * search topic tailored for multi-platform social and financial sentiment extraction.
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
  const matchedStock = findAliasMatch(cleanTicker, cleanProvidedCompany);

  if (matchedStock) {
    const finalCompanyName = cleanProvidedCompany || matchedStock.name;
    const resolvedTicker = /^\d{6}$/.test(cleanTicker) ? cleanTicker : matchedStock.symbol;
    return {
      topic: `${finalCompanyName} stock`,
      companyName: finalCompanyName,
      ticker: resolvedTicker,
    };
  }

  if (cleanProvidedCompany && cleanProvidedCompany.toLowerCase() !== cleanTicker.toLowerCase()) {
    return {
      topic: `${cleanProvidedCompany} stock`,
      companyName: cleanProvidedCompany,
      ticker: cleanTicker || 'UNKNOWN',
    };
  }

  if (cleanTicker) {
    return {
      topic: `${cleanTicker} stock share price India`,
      companyName: cleanTicker,
      ticker: cleanTicker,
    };
  }

  return {
    topic: 'Indian stock market',
    companyName: 'Nifty 50',
    ticker: 'NIFTY',
  };
}
