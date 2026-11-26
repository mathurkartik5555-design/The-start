/**
 * Server-only Universal NSE/BSE Equity Catalog & Live Search Module.
 *
 * Merges official NSE (EQUITY_L.csv + SME_EQUITY_L.csv) and BSE
 * (ListofScripData status=Active) equity registries by ISIN with two-tier
 * in-memory + os.tmpdir() TTL caching, single-flight request deduplication,
 * and live Screener.in / Yahoo Finance search augmentation.
 *
 * NOTE: Uses Node.js built-ins (fs, os, path, child_process) and must only
 * be imported by server-side modules (API routes, lib/market-data, test scripts).
 */

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface EquitySearchItem {
  symbol: string;
  name: string;
  nseSymbol: string | null;
  bseScripCode: string | null;
  bseScripId: string | null;
  isin: string | null;
  exchange: 'NSE' | 'BSE' | 'NSE/BSE';
  sector: string | null;
  industry: string | null;
  marketCapCr: number | null;
  screenerUrl: string | null;
}

export interface EquitySearchResult {
  items: EquitySearchItem[];
  source: 'empty' | 'catalog' | 'catalog+live';
  totalCatalogSize: number;
}

export interface NseRawRow {
  symbol: string;
  name: string;
  series: string;
  isin: string;
}

export interface BseRawRow {
  SCRIP_CD?: string | number;
  Scrip_Name?: string;
  Status?: string;
  GROUP?: string;
  FACE_VALUE?: string;
  ISIN_NUMBER?: string;
  INDUSTRY?: string | null;
  scrip_id?: string;
  Segment?: string;
  NSURL?: string;
  Issuer_Name?: string;
  Mktcap?: string | number;
}

interface CatalogMemoryState {
  items: EquitySearchItem[];
  freshUntil: number;
}

interface CatalogDiskPayload {
  version: 1;
  fetchedAt: number;
  expiresAt?: number;
  partial?: boolean;
  items: EquitySearchItem[];
}

interface ScreenerSearchHit {
  id?: number;
  name?: string;
  url?: string;
}

interface YahooSearchQuote {
  symbol?: string;
  shortname?: string;
  longname?: string;
  quoteType?: string;
  exchange?: string;
  sector?: string;
  industry?: string;
  prevName?: string;
}

const NSE_EQUITY_CSV_URL = 'https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv';
const NSE_SME_EQUITY_CSV_URL = 'https://nsearchives.nseindia.com/content/equities/SME_EQUITY_L.csv';
const BSE_LIST_SCRIP_URL =
  'https://api.bseindia.com/BseIndiaAPI/api/ListofScripData/w?Group=&Scripcode=&industry=&segment=Equity&status=Active';

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const FRESH_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const PARTIAL_TTL_MS = 5 * 60 * 1000; // 5 minutes when only one exchange succeeded
const STALE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days stale fallback
const CATALOG_FETCH_TIMEOUT_MS = 15_000;
const LIVE_SEARCH_TIMEOUT_MS = 5_000;
const LIVE_AUGMENT_THRESHOLD = 5;

const ISIN_REGEX = /^[A-Z]{2}[A-Z0-9]{10}$/;
const SIX_DIGIT_REGEX = /^\d{6}$/;

let memoryCatalog: CatalogMemoryState | null = null;
let inFlightLoad: Promise<EquitySearchItem[]> | null = null;

function isValidIsin(value: string): boolean {
  return ISIN_REGEX.test(value.trim().toUpperCase());
}

function getCatalogCachePath(): string {
  const override = process.env.EQUITY_CATALOG_CACHE_PATH;
  if (override && override.trim().length > 0) {
    return override.trim();
  }
  return path.join(os.tmpdir(), 'financialist-equity-catalog-v1.json');
}

function isBunRuntime(): boolean {
  return typeof (globalThis as { Bun?: unknown }).Bun !== 'undefined';
}

export function _resetCatalogMemoryCacheForTests(): void {
  memoryCatalog = null;
  inFlightLoad = null;
}

export function getEquityCatalogSize(): number {
  return memoryCatalog ? memoryCatalog.items.length : 0;
}

export function clampSearchLimit(limit?: number): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit) || limit <= 0) {
    return 15;
  }
  return Math.min(50, Math.max(1, Math.floor(limit)));
}

/**
 * RFC-4180 quote-aware single-line CSV parser.
 * Handles quoted fields with embedded commas and escaped "" quotes.
 */
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

/**
 * Parses NSE EQUITY_L.csv / SME_EQUITY_L.csv text into typed rows.
 * Handles leading whitespace on headers, blank lines, and disclaimer footers.
 */
export function parseNseEquityCsv(csvText: string): NseRawRow[] {
  if (!csvText || !csvText.trim()) return [];

  const cleanedText = csvText.replace(/^\uFEFF/, '');
  const rawLines = cleanedText.split(/\r?\n/);

  let headerIdx = -1;
  let symIdx = -1;
  let nameIdx = -1;
  let seriesIdx = -1;
  let isinIdx = -1;

  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i].trim();
    if (!line) continue;
    const cols = parseCsvLine(line).map((c) => c.trim().toUpperCase());
    const foundSym = cols.indexOf('SYMBOL');
    const foundIsin = cols.indexOf('ISIN NUMBER');
    if (foundSym !== -1 && foundIsin !== -1) {
      headerIdx = i;
      symIdx = foundSym;
      nameIdx = cols.indexOf('NAME OF COMPANY');
      seriesIdx = cols.indexOf('SERIES');
      isinIdx = foundIsin;
      break;
    }
  }

  if (headerIdx === -1) return [];
  if (nameIdx === -1) nameIdx = 1;
  if (seriesIdx === -1) seriesIdx = 2;

  const rows: NseRawRow[] = [];
  const seenIsins = new Set<string>();

  for (let i = headerIdx + 1; i < rawLines.length; i += 1) {
    const line = rawLines[i].trim();
    if (!line) continue;

    const cols = parseCsvLine(rawLines[i]);
    if (cols.length < 7) continue;

    const symbol = (cols[symIdx] ?? '').trim().toUpperCase();
    const name = (cols[nameIdx] ?? '').trim();
    const series = (cols[seriesIdx] ?? '').trim().toUpperCase();
    const isin = (cols[isinIdx] ?? '').trim().toUpperCase();

    if (!symbol || !name || !isValidIsin(isin)) continue;
    if (seenIsins.has(isin)) continue;
    seenIsins.add(isin);

    rows.push({ symbol, name, series, isin });
  }

  return rows;
}

function parseMarketCapCr(raw: string | number | undefined): number | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return null;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Merges NSE and active BSE equity registries by 12-character ISIN,
 * preserving NSE-only, BSE-only, and active BSE rows without ISINs.
 */
export function mergeNseAndBseCatalogs(
  nseRows: NseRawRow[],
  bseRows: BseRawRow[]
): EquitySearchItem[] {
  const merged = new Map<string, EquitySearchItem>();
  const nseSymbolToKey = new Map<string, string>();

  for (const row of nseRows) {
    const symbol = row.symbol.trim().toUpperCase();
    const name = row.name.trim();
    const isinUpper = row.isin.trim().toUpperCase();
    const validIsin = isValidIsin(isinUpper) ? isinUpper : null;
    if (!symbol || !name) continue;

    const key = validIsin ?? `NSE:${symbol}`;
    if (merged.has(key)) continue;

    merged.set(key, {
      symbol,
      name,
      nseSymbol: symbol,
      bseScripCode: null,
      bseScripId: null,
      isin: validIsin,
      exchange: 'NSE',
      sector: null,
      industry: null,
      marketCapCr: null,
      screenerUrl: null,
    });
    if (!nseSymbolToKey.has(symbol)) {
      nseSymbolToKey.set(symbol, key);
    }
  }

  for (const row of bseRows) {
    if (row.Status && row.Status.trim().toLowerCase() !== 'active') {
      continue;
    }

    const bseScripCode = String(row.SCRIP_CD ?? '').trim() || null;
    const rawScripId = String(row.scrip_id ?? '').trim().toUpperCase();
    const bseScripId = rawScripId || null;
    const scripName = (row.Scrip_Name ?? '').trim();
    const issuerName = (row.Issuer_Name ?? '').trim();
    const displayName = scripName || issuerName || bseScripId || bseScripCode || '';
    if (!bseScripCode && !bseScripId) continue;
    if (!displayName) continue;

    const isinUpper = (row.ISIN_NUMBER ?? '').trim().toUpperCase();
    const validIsin = isValidIsin(isinUpper) ? isinUpper : null;
    const marketCapCr = parseMarketCapCr(row.Mktcap);
    const rawIndustry = typeof row.INDUSTRY === 'string' ? row.INDUSTRY.trim() : '';
    const industry = rawIndustry.length > 0 ? rawIndustry : null;

    let targetKey: string | undefined;
    if (validIsin && merged.has(validIsin)) {
      targetKey = validIsin;
    } else if (!validIsin && bseScripId && nseSymbolToKey.has(bseScripId)) {
      const candidateKey = nseSymbolToKey.get(bseScripId);
      if (candidateKey) {
        const candidate = merged.get(candidateKey);
        if (candidate && !candidate.bseScripCode) {
          targetKey = candidateKey;
        }
      }
    }

    if (targetKey) {
      const existing = merged.get(targetKey);
      if (existing) {
        existing.bseScripCode = bseScripCode || existing.bseScripCode;
        existing.bseScripId = bseScripId || existing.bseScripId;
        existing.exchange = existing.nseSymbol ? 'NSE/BSE' : 'BSE';
        if (marketCapCr !== null) {
          existing.marketCapCr = marketCapCr;
        }
        if (!existing.industry && industry) {
          existing.industry = industry;
        }
        if (!existing.name && displayName) {
          existing.name = displayName;
        }
        if (!existing.symbol) {
          existing.symbol = existing.nseSymbol ?? bseScripId ?? bseScripCode ?? displayName;
        }
        continue;
      }
    }

    const fallbackKey = validIsin ?? `BSE:${bseScripCode ?? bseScripId}`;
    if (merged.has(fallbackKey)) continue;

    merged.set(fallbackKey, {
      symbol: bseScripId ?? bseScripCode ?? displayName,
      name: displayName,
      nseSymbol: null,
      bseScripCode,
      bseScripId,
      isin: validIsin,
      exchange: 'BSE',
      sector: null,
      industry,
      marketCapCr,
      screenerUrl: null,
    });
  }

  return Array.from(merged.values());
}

function normalizeCompanyNameTokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9&]+/)
    .filter(Boolean);
}

function stripCorporateSuffix(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(limited|ltd|private|pvt)\b\.?/g, ' ')
    .replace(/[^a-z0-9&\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface NormalizedSearchQuery {
  trimmed: string;
  normUpper: string;
  normLower: string;
  queryTokens: string[];
  strippedQuery: string;
  strippedQueryTokens: string[];
  hasAlnum: boolean;
}

function normalizeSearchQuery(query: string): NormalizedSearchQuery {
  const trimmed = typeof query === 'string' ? query.trim() : '';
  const normUpper = trimmed
    .toUpperCase()
    .replace(/^(NSE|BSE):/, '')
    .replace(/\.(NS|BO)$/, '')
    .trim();
  const normLower = trimmed
    .toLowerCase()
    .replace(/^(nse|bse):/, '')
    .replace(/\.(ns|bo)$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const queryTokens = normalizeCompanyNameTokens(normLower);
  const strippedQuery = stripCorporateSuffix(normLower);
  const strippedQueryTokens = strippedQuery
    ? normalizeCompanyNameTokens(strippedQuery)
    : [];
  const hasAlnum = /[A-Z0-9]/.test(normUpper);

  return {
    trimmed,
    normUpper,
    normLower,
    queryTokens,
    strippedQuery,
    strippedQueryTokens,
    hasAlnum,
  };
}

function isOrderedPrefixMatch(nameWords: string[], queryTokens: string[]): boolean {
  if (queryTokens.length === 0) return false;
  let wordPos = 0;
  for (const token of queryTokens) {
    let matched = false;
    while (wordPos < nameWords.length) {
      if (nameWords[wordPos].startsWith(token)) {
        matched = true;
        wordPos += 1;
        break;
      }
      wordPos += 1;
    }
    if (!matched) return false;
  }
  return true;
}

function isUnorderedPrefixMatch(nameWords: string[], queryTokens: string[]): boolean {
  if (queryTokens.length === 0) return false;
  const used = new Set<number>();
  for (const token of queryTokens) {
    let matched = false;
    for (let i = 0; i < nameWords.length; i += 1) {
      if (!used.has(i) && nameWords[i].startsWith(token)) {
        used.add(i);
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }
  return true;
}

function scoreCatalogItem(
  item: EquitySearchItem,
  trimmedLength: number,
  normUpper: string,
  normLower: string,
  queryTokens: string[],
  strippedQuery: string = '',
  strippedQueryTokens: string[] = []
): number {
  if (!normUpper || !normLower || !/[A-Z0-9]/.test(normUpper)) return 0;

  const nseSym = item.nseSymbol ? item.nseSymbol.toUpperCase() : '';
  const bseId = item.bseScripId ? item.bseScripId.toUpperCase() : '';
  const sym = item.symbol.toUpperCase();
  const bseCode = item.bseScripCode ? item.bseScripCode.trim() : '';
  const isin = item.isin ? item.isin.toUpperCase() : '';
  const nameLower = item.name.toLowerCase().replace(/\s+/g, ' ').trim();

  // Tier 1: Exact Identifier / Unstripped Name Match
  if (nseSym && nseSym === normUpper) return 1000;
  if (bseId && bseId === normUpper) return 980;
  if (!nseSym && !bseId && sym === normUpper) return 975;
  if (bseCode && bseCode === normUpper) return 960;
  if (isin && isin === normUpper) return 940;
  if (nameLower === normLower) return 920;

  // Tier 1b: Exact Company Name Match after Corporate Suffix Normalization ("Ltd" vs "Limited", "Pvt" vs "Private")
  const itemStrippedName = stripCorporateSuffix(item.name);
  if (strippedQuery && itemStrippedName && itemStrippedName === strippedQuery) {
    return 910;
  }

  // Tier 2: Symbol / Code Prefix Match
  if (nseSym && nseSym.startsWith(normUpper)) return 820;
  if (bseId && bseId.startsWith(normUpper)) return 810;
  if (!nseSym && !bseId && sym.startsWith(normUpper)) return 805;
  if (bseCode && bseCode.startsWith(normUpper)) return 800;

  if (strippedQuery && strippedQuery !== normLower && !strippedQuery.includes(' ')) {
    const strippedUpper = strippedQuery.toUpperCase();
    if (nseSym && nseSym === strippedUpper) return 795;
    if (bseId && bseId === strippedUpper) return 790;
    if (bseCode && bseCode === strippedUpper) return 785;
  }

  // Tier 3: Company Name Prefix Match
  if (nameLower.startsWith(normLower)) return 720;
  if (strippedQuery && itemStrippedName && itemStrippedName.startsWith(strippedQuery)) {
    return 710;
  }

  // 1-character queries stop at exact & prefix tiers to avoid noisy matches
  if (trimmedLength < 2) return 0;

  const nameWords = normalizeCompanyNameTokens(item.name);

  // Tier 4: Word-Start Company Name Match
  if (queryTokens.length > 0) {
    if (isOrderedPrefixMatch(nameWords, queryTokens)) return 660;
    if (queryTokens.length > 1 && isUnorderedPrefixMatch(nameWords, queryTokens)) return 650;
  }
  if (queryTokens.length === 1 && nameWords.some((w) => w.startsWith(normLower))) {
    return 640;
  }

  if (strippedQueryTokens.length > 0 && strippedQuery !== normLower) {
    const itemStrippedWords = itemStrippedName
      ? normalizeCompanyNameTokens(itemStrippedName)
      : nameWords;
    if (isOrderedPrefixMatch(itemStrippedWords, strippedQueryTokens)) return 630;
    if (
      strippedQueryTokens.length > 1 &&
      isUnorderedPrefixMatch(itemStrippedWords, strippedQueryTokens)
    ) {
      return 620;
    }
    if (
      strippedQueryTokens.length === 1 &&
      itemStrippedWords.some((w) => w.startsWith(strippedQuery))
    ) {
      return 610;
    }
  }

  // Tier 5: Symbol Substring Match
  if (
    (nseSym && nseSym.includes(normUpper)) ||
    (bseId && bseId.includes(normUpper)) ||
    sym.includes(normUpper) ||
    (bseCode && bseCode.includes(normUpper))
  ) {
    return 500;
  }

  // Tier 6: Company Name Substring Match
  if (nameLower.includes(normLower)) return 400;
  if (queryTokens.length > 1 && queryTokens.every((t) => nameLower.includes(t))) {
    return 380;
  }
  if (strippedQuery && itemStrippedName && itemStrippedName.includes(strippedQuery)) {
    return 370;
  }
  if (
    strippedQueryTokens.length > 1 &&
    strippedQuery !== normLower &&
    itemStrippedName &&
    strippedQueryTokens.every((t) => itemStrippedName.includes(t))
  ) {
    return 360;
  }

  return 0;
}

function exchangePriority(exchange: EquitySearchItem['exchange']): number {
  if (exchange === 'NSE/BSE') return 2;
  if (exchange === 'NSE') return 1;
  return 0;
}

function compareScoredItems(
  a: { item: EquitySearchItem; score: number },
  b: { item: EquitySearchItem; score: number }
): number {
  if (b.score !== a.score) return b.score - a.score;

  const exDiff = exchangePriority(b.item.exchange) - exchangePriority(a.item.exchange);
  if (exDiff !== 0) return exDiff;

  const mcapA = a.item.marketCapCr ?? -1;
  const mcapB = b.item.marketCapCr ?? -1;
  if (mcapB !== mcapA) return mcapB - mcapA;

  if (a.item.symbol.length !== b.item.symbol.length) {
    return a.item.symbol.length - b.item.symbol.length;
  }

  if (a.item.name.length !== b.item.name.length) {
    return a.item.name.length - b.item.name.length;
  }

  const symCmp = a.item.symbol.localeCompare(b.item.symbol);
  if (symCmp !== 0) return symCmp;

  return a.item.name.localeCompare(b.item.name);
}

/**
 * Deterministically ranks matching equities from the given catalog.
 */
export function rankCatalogItems(
  catalog: EquitySearchItem[],
  query: string,
  limit: number = 15
): EquitySearchItem[] {
  const norm = normalizeSearchQuery(query);
  if (!norm.trimmed || catalog.length === 0 || !norm.normUpper || !norm.hasAlnum) {
    return [];
  }

  const clampedLimit = clampSearchLimit(limit);
  const scored: Array<{ item: EquitySearchItem; score: number }> = [];
  for (const item of catalog) {
    const score = scoreCatalogItem(
      item,
      norm.trimmed.length,
      norm.normUpper,
      norm.normLower,
      norm.queryTokens,
      norm.strippedQuery,
      norm.strippedQueryTokens
    );
    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort(compareScoredItems);
  return scored.slice(0, clampedLimit).map((entry) => entry.item);
}

async function fetchNseCsvUrl(url: string): Promise<NseRawRow[]> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': BROWSER_USER_AGENT,
      Accept: 'text/csv,text/plain,*/*',
      Referer: 'https://www.nseindia.com/',
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(CATALOG_FETCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`NSE CSV fetch failed (${res.status}) for ${url}`);
  }
  const text = await res.text();
  return parseNseEquityCsv(text);
}

async function fetchNseCatalog(): Promise<{ rows: NseRawRow[]; ok: boolean }> {
  const [mainRes, smeRes] = await Promise.allSettled([
    fetchNseCsvUrl(NSE_EQUITY_CSV_URL),
    fetchNseCsvUrl(NSE_SME_EQUITY_CSV_URL),
  ]);

  const rows: NseRawRow[] = [];
  const seen = new Set<string>();

  if (mainRes.status === 'fulfilled') {
    for (const row of mainRes.value) {
      if (!seen.has(row.isin)) {
        seen.add(row.isin);
        rows.push(row);
      }
    }
  }
  if (smeRes.status === 'fulfilled') {
    for (const row of smeRes.value) {
      if (!seen.has(row.isin)) {
        seen.add(row.isin);
        rows.push(row);
      }
    }
  }

  return { rows, ok: mainRes.status === 'fulfilled' && rows.length > 0 };
}

function fetchBseViaNodeSubprocess(): Promise<BseRawRow[]> {
  const nodeScript = [
    `fetch(${JSON.stringify(BSE_LIST_SCRIP_URL)}, {`,
    `  headers: {`,
    `    'User-Agent': ${JSON.stringify(BROWSER_USER_AGENT)},`,
    `    'Referer': 'https://www.bseindia.com/',`,
    `    'Accept': 'application/json, text/plain, */*'`,
    `  },`,
    `  signal: AbortSignal.timeout(18000)`,
    `}).then(async (r) => {`,
    `  if (!r.ok) { process.stderr.write('HTTP ' + r.status); process.exit(1); }`,
    `  process.stdout.write(await r.text());`,
    `}).catch((err) => {`,
    `  process.stderr.write(String(err));`,
    `  process.exit(1);`,
    `});`,
  ].join('\n');

  return new Promise((resolve, reject) => {
    execFile(
      'node',
      ['-e', nodeScript],
      { maxBuffer: 20 * 1024 * 1024, timeout: 20_000 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(`Node BSE fallback failed: ${stderr || error.message}`));
          return;
        }
        try {
          const parsed: unknown = JSON.parse(stdout);
          if (!Array.isArray(parsed)) {
            reject(new Error('BSE ListofScripData JSON was not an array'));
            return;
          }
          resolve(parsed as BseRawRow[]);
        } catch (parseErr) {
          reject(parseErr instanceof Error ? parseErr : new Error(String(parseErr)));
        }
      }
    );
  });
}

async function fetchBseCatalog(): Promise<{ rows: BseRawRow[]; ok: boolean }> {
  try {
    const res = await fetch(BSE_LIST_SCRIP_URL, {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Referer: 'https://www.bseindia.com/',
        Accept: 'application/json, text/plain, */*',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(CATALOG_FETCH_TIMEOUT_MS),
    });

    if (res.ok) {
      const data: unknown = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return { rows: data as BseRawRow[], ok: true };
      }
    }

    // Bun's BoringSSL TLS fingerprint receives HTTP 403 from api.bseindia.com;
    // delegate via Node.js OpenSSL TLS stack when running under Bun.
    if (isBunRuntime() && res.status === 403) {
      const rows = await fetchBseViaNodeSubprocess();
      return { rows, ok: rows.length > 0 };
    }
  } catch (err) {
    if (isBunRuntime()) {
      try {
        const rows = await fetchBseViaNodeSubprocess();
        return { rows, ok: rows.length > 0 };
      } catch {
        // Fall through to partial/stale degradation
      }
    }
    console.warn('BSE catalog fetch failed:', err);
  }

  return { rows: [], ok: false };
}

function isValidCatalogItem(item: unknown): item is EquitySearchItem {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  if (typeof candidate.symbol !== 'string' || candidate.symbol.trim().length === 0) {
    return false;
  }
  if (typeof candidate.name !== 'string' || candidate.name.trim().length === 0) {
    return false;
  }
  if (
    candidate.exchange !== 'NSE' &&
    candidate.exchange !== 'BSE' &&
    candidate.exchange !== 'NSE/BSE'
  ) {
    return false;
  }
  if (
    candidate.nseSymbol !== null &&
    candidate.nseSymbol !== undefined &&
    typeof candidate.nseSymbol !== 'string'
  ) {
    return false;
  }
  if (
    candidate.bseScripCode !== null &&
    candidate.bseScripCode !== undefined &&
    typeof candidate.bseScripCode !== 'string'
  ) {
    return false;
  }
  if (
    candidate.bseScripId !== null &&
    candidate.bseScripId !== undefined &&
    typeof candidate.bseScripId !== 'string'
  ) {
    return false;
  }
  if (
    candidate.isin !== null &&
    candidate.isin !== undefined &&
    typeof candidate.isin !== 'string'
  ) {
    return false;
  }
  return true;
}

async function readDiskCache(): Promise<{
  items: EquitySearchItem[];
  freshUntil: number;
  isFresh: boolean;
  isWithinStale: boolean;
} | null> {
  const cachePath = getCatalogCachePath();
  try {
    const raw = await fs.promises.readFile(cachePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CatalogDiskPayload>;
    if (
      parsed?.version !== 1 ||
      typeof parsed.fetchedAt !== 'number' ||
      !Number.isFinite(parsed.fetchedAt) ||
      !Array.isArray(parsed.items) ||
      parsed.items.length === 0 ||
      !parsed.items.every(isValidCatalogItem)
    ) {
      return null;
    }

    const now = Date.now();
    const freshUntil =
      typeof parsed.expiresAt === 'number'
        ? parsed.expiresAt
        : parsed.fetchedAt + (parsed.partial ? PARTIAL_TTL_MS : FRESH_TTL_MS);
    const staleUntil = parsed.fetchedAt + STALE_TTL_MS;

    return {
      items: parsed.items,
      freshUntil,
      isFresh: now < freshUntil,
      isWithinStale: now < staleUntil,
    };
  } catch {
    return null;
  }
}

async function writeDiskCache(
  items: EquitySearchItem[],
  fetchedAt: number,
  expiresAt: number,
  partial: boolean
): Promise<void> {
  if (items.length === 0) return;
  const cachePath = getCatalogCachePath();
  const tmpPath = `${cachePath}.${process.pid}.${Date.now()}.tmp`;
  const payload: CatalogDiskPayload = {
    version: 1,
    fetchedAt,
    expiresAt,
    partial,
    items,
  };

  try {
    await fs.promises.mkdir(path.dirname(cachePath), { recursive: true });
    await fs.promises.writeFile(tmpPath, JSON.stringify(payload), 'utf8');
    await fs.promises.rename(tmpPath, cachePath);
  } catch {
    try {
      await fs.promises.unlink(tmpPath);
    } catch {
      // Ignore cleanup failures
    }
  }
}

async function loadCatalog(): Promise<EquitySearchItem[]> {
  const now = Date.now();
  if (memoryCatalog && memoryCatalog.items.length > 0 && now < memoryCatalog.freshUntil) {
    return memoryCatalog.items;
  }

  if (inFlightLoad) {
    return inFlightLoad;
  }

  const currentPromise = (async () => {
    const disk = await readDiskCache();
    if (disk && disk.isFresh) {
      memoryCatalog = {
        items: disk.items,
        freshUntil: disk.freshUntil,
      };
      return disk.items;
    }

    const staleFallback = disk && disk.isWithinStale ? disk.items : null;

    const [nseResult, bseResult] = await Promise.all([
      fetchNseCatalog(),
      fetchBseCatalog(),
    ]);

    if (nseResult.ok || bseResult.ok) {
      const merged = mergeNseAndBseCatalogs(nseResult.rows, bseResult.rows);
      if (merged.length > 0) {
        const fetchedAt = Date.now();
        const isPartial = !(nseResult.ok && bseResult.ok);
        const ttl = isPartial ? PARTIAL_TTL_MS : FRESH_TTL_MS;
        const expiresAt = fetchedAt + ttl;

        memoryCatalog = {
          items: merged,
          freshUntil: expiresAt,
        };
        await writeDiskCache(merged, fetchedAt, expiresAt, isPartial);
        return merged;
      }
    }

    if (staleFallback && staleFallback.length > 0) {
      memoryCatalog = {
        items: staleFallback,
        freshUntil: Date.now() + PARTIAL_TTL_MS,
      };
      return staleFallback;
    }

    return [];
  })().finally(() => {
    if (inFlightLoad === currentPromise) {
      inFlightLoad = null;
    }
  });

  inFlightLoad = currentPromise;
  return currentPromise;
}

async function fetchLiveScreenerSearch(query: string): Promise<ScreenerSearchHit[]> {
  try {
    const url = `https://www.screener.in/api/company/search/?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'application/json, text/plain, */*',
        Referer: 'https://www.screener.in/',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(LIVE_SEARCH_TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const data: unknown = await res.json();
    return Array.isArray(data) ? (data as ScreenerSearchHit[]) : [];
  } catch {
    return [];
  }
}

async function fetchLiveYahooSearch(query: string): Promise<YahooSearchQuote[]> {
  try {
    const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
      query
    )}&quotesCount=10&newsCount=0`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'application/json, text/plain, */*',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(LIVE_SEARCH_TIMEOUT_MS),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { quotes?: unknown };
    return Array.isArray(data?.quotes) ? (data.quotes as YahooSearchQuote[]) : [];
  } catch {
    return [];
  }
}

function cloneItem(item: EquitySearchItem): EquitySearchItem {
  return { ...item };
}

function findMatchingItem(
  pool: EquitySearchItem[],
  slugOrSymbol: string,
  nameCandidate?: string
): EquitySearchItem | undefined {
  const upper = slugOrSymbol.toUpperCase();
  if (upper) {
    if (SIX_DIGIT_REGEX.test(upper)) {
      const byCode = pool.find((item) => item.bseScripCode === upper);
      if (byCode) return byCode;
    }
    const bySym = pool.find(
      (item) =>
        item.nseSymbol?.toUpperCase() === upper ||
        item.bseScripId?.toUpperCase() === upper ||
        item.symbol.toUpperCase() === upper
    );
    if (bySym) return bySym;
  }

  if (nameCandidate) {
    const cleanTarget = stripCorporateSuffix(nameCandidate);
    if (cleanTarget.length >= 3) {
      const byName = pool.find(
        (item) => stripCorporateSuffix(item.name) === cleanTarget
      );
      if (byName) return byName;
    }
  }

  return undefined;
}

async function augmentWithLiveSearch(
  catalog: EquitySearchItem[],
  catalogMatches: EquitySearchItem[],
  query: string,
  limit: number
): Promise<{ items: EquitySearchItem[]; liveUsed: boolean }> {
  const norm = normalizeSearchQuery(query);
  if (!norm.normUpper || !norm.hasAlnum) {
    return { items: catalogMatches, liveUsed: false };
  }

  const [screenerRes, yahooRes] = await Promise.allSettled([
    fetchLiveScreenerSearch(query),
    fetchLiveYahooSearch(query),
  ]);

  const screenerHits = screenerRes.status === 'fulfilled' ? screenerRes.value : [];
  const yahooQuotes = yahooRes.status === 'fulfilled' ? yahooRes.value : [];

  if (screenerHits.length === 0 && yahooQuotes.length === 0) {
    return { items: catalogMatches, liveUsed: false };
  }

  const workingPool: EquitySearchItem[] = catalogMatches.map(cloneItem);
  const liveSynthesized = new Set<EquitySearchItem>();
  const liveMatchedCatalog = new Set<EquitySearchItem>();
  let enrichedOrAdded = false;

  const ensureCatalogMatchInPool = (
    slugOrSymbol: string,
    nameCandidate?: string
  ): EquitySearchItem | undefined => {
    const inPool = findMatchingItem(workingPool, slugOrSymbol, nameCandidate);
    if (inPool) return inPool;

    const inFullCatalog = findMatchingItem(catalog, slugOrSymbol, nameCandidate);
    if (inFullCatalog) {
      const cloned = cloneItem(inFullCatalog);
      workingPool.push(cloned);
      liveMatchedCatalog.add(cloned);
      enrichedOrAdded = true;
      return cloned;
    }
    return undefined;
  };

  for (const hit of screenerHits) {
    const hitUrl = typeof hit.url === 'string' ? hit.url.trim() : '';
    const hitName = typeof hit.name === 'string' ? hit.name.trim() : '';
    if (!hitUrl || !hitName) continue;

    const slugMatch = hitUrl.match(/\/company\/([^/]+)\//);
    const slug = slugMatch?.[1]?.toUpperCase() ?? '';
    if (!slug) continue;

    const fullScreenerUrl = hitUrl.startsWith('http')
      ? hitUrl
      : `https://www.screener.in${hitUrl}`;

    const existing = ensureCatalogMatchInPool(slug, hitName);
    if (existing) {
      if (!existing.screenerUrl) {
        existing.screenerUrl = fullScreenerUrl;
        enrichedOrAdded = true;
      }
      continue;
    }

    const isBseCodeSlug = SIX_DIGIT_REGEX.test(slug);
    const created: EquitySearchItem = {
      symbol: slug,
      name: hitName,
      nseSymbol: isBseCodeSlug ? null : slug,
      bseScripCode: isBseCodeSlug ? slug : null,
      bseScripId: null,
      isin: null,
      exchange: isBseCodeSlug ? 'BSE' : 'NSE',
      sector: null,
      industry: null,
      marketCapCr: null,
      screenerUrl: fullScreenerUrl,
    };
    workingPool.push(created);
    liveSynthesized.add(created);
    enrichedOrAdded = true;
  }

  for (const quote of yahooQuotes) {
    if (quote.quoteType && quote.quoteType !== 'EQUITY') continue;
    const rawSym = (quote.symbol ?? '').trim().toUpperCase();
    const rawExchange = (quote.exchange ?? '').trim().toUpperCase();
    const isNse = rawSym.endsWith('.NS') || rawExchange === 'NSI' || rawExchange === 'NSE';
    const isBse = rawSym.endsWith('.BO') || rawExchange === 'BSE' || rawExchange === 'BOM';
    if (!isNse && !isBse) continue;

    const bareSymbol = rawSym.replace(/\.(NS|BO)$/, '');
    if (!bareSymbol) continue;

    const quoteName = (quote.longname || quote.shortname || bareSymbol).trim();
    const sector = typeof quote.sector === 'string' && quote.sector.trim() ? quote.sector.trim() : null;
    const industry =
      typeof quote.industry === 'string' && quote.industry.trim() ? quote.industry.trim() : null;

    const existing = ensureCatalogMatchInPool(bareSymbol, quoteName);
    if (existing) {
      if (!existing.sector && sector) {
        existing.sector = sector;
        enrichedOrAdded = true;
      }
      if (!existing.industry && industry) {
        existing.industry = industry;
        enrichedOrAdded = true;
      }
      if (isNse && !existing.nseSymbol) {
        existing.nseSymbol = bareSymbol;
        if (existing.exchange === 'BSE') {
          existing.exchange = 'NSE/BSE';
        }
        enrichedOrAdded = true;
      }
      if (isBse && !existing.bseScripId && !SIX_DIGIT_REGEX.test(bareSymbol)) {
        existing.bseScripId = bareSymbol;
        if (existing.exchange === 'NSE') {
          existing.exchange = 'NSE/BSE';
        }
        enrichedOrAdded = true;
      }
      continue;
    }

    const created: EquitySearchItem = {
      symbol: bareSymbol,
      name: quoteName,
      nseSymbol: isNse ? bareSymbol : null,
      bseScripCode: null,
      bseScripId: isBse && !SIX_DIGIT_REGEX.test(bareSymbol) ? bareSymbol : null,
      isin: null,
      exchange: isNse ? 'NSE' : 'BSE',
      sector,
      industry,
      marketCapCr: null,
      screenerUrl: null,
    };
    workingPool.push(created);
    liveSynthesized.add(created);
    enrichedOrAdded = true;
  }

  if (!enrichedOrAdded) {
    return { items: catalogMatches, liveUsed: false };
  }

  const scored: Array<{ item: EquitySearchItem; score: number }> = [];
  for (const item of workingPool) {
    let score = scoreCatalogItem(
      item,
      norm.trimmed.length,
      norm.normUpper,
      norm.normLower,
      norm.queryTokens,
      norm.strippedQuery,
      norm.strippedQueryTokens
    );
    if (score === 0) {
      if (liveMatchedCatalog.has(item)) {
        score = 320;
      } else if (liveSynthesized.has(item)) {
        score = 300;
      }
    }
    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort(compareScoredItems);
  return {
    items: scored.slice(0, clampSearchLimit(limit)).map((entry) => entry.item),
    liveUsed: true,
  };
}

/**
 * Searches the universal NSE/BSE catalog (and live Screener/Yahoo when < 5
 * local hits exist for queries >= 2 characters). Empty queries immediately
 * return { items: [], source: 'empty', totalCatalogSize } with zero presets.
 */
export async function searchEquities(
  query: string,
  limit?: number
): Promise<EquitySearchResult> {
  const norm = normalizeSearchQuery(query);
  if (!norm.trimmed) {
    return {
      items: [],
      source: 'empty',
      totalCatalogSize: getEquityCatalogSize(),
    };
  }

  const clampedLimit = clampSearchLimit(limit);
  const catalog = await loadCatalog();
  if (!norm.normUpper || !norm.hasAlnum) {
    return {
      items: [],
      source: 'catalog',
      totalCatalogSize: catalog.length,
    };
  }

  const catalogMatches = rankCatalogItems(catalog, norm.trimmed, clampedLimit);

  if (norm.trimmed.length >= 2 && catalogMatches.length < LIVE_AUGMENT_THRESHOLD) {
    const augmented = await augmentWithLiveSearch(
      catalog,
      catalogMatches,
      norm.trimmed,
      clampedLimit
    );
    return {
      items: augmented.items,
      source: augmented.liveUsed ? 'catalog+live' : 'catalog',
      totalCatalogSize: catalog.length,
    };
  }

  return {
    items: catalogMatches,
    source: 'catalog',
    totalCatalogSize: catalog.length,
  };
}

function findExactIdentifierMatch(
  catalog: EquitySearchItem[],
  candidate: string
): EquitySearchItem | null {
  const norm = candidate
    .trim()
    .toUpperCase()
    .replace(/^(NSE|BSE):/, '')
    .replace(/\.(NS|BO)$/, '')
    .trim();
  if (!norm) return null;

  const exactNse = catalog.find((item) => item.nseSymbol?.toUpperCase() === norm);
  if (exactNse) return exactNse;

  const exactBseId = catalog.find((item) => item.bseScripId?.toUpperCase() === norm);
  if (exactBseId) return exactBseId;

  const exactBseCode = catalog.find((item) => item.bseScripCode === norm);
  if (exactBseCode) return exactBseCode;

  const exactIsin = catalog.find((item) => item.isin?.toUpperCase() === norm);
  if (exactIsin) return exactIsin;

  return null;
}

/**
 * Resolves user or UI equity queries — including .NS/.BO suffixes, NSE:/BSE:
 * prefixes, "Company (SYMBOL)", "A vs B", duplicated tokens, 6-digit BSE codes,
 * and ISINs — to a canonical EquitySearchItem or null if unresolvable.
 */
export async function resolveEquityFromCatalog(
  query: string
): Promise<EquitySearchItem | null> {
  const raw = typeof query === 'string' ? query.trim() : '';
  if (!raw) return null;

  // Handle comparison queries like "CUPID vs BALUFORGE" by taking primary leg
  const primary = raw.split(/\s+vs\.?\s+/i)[0]?.trim() || raw;

  // Extract parenthesized symbol/code e.g. "Cupid Ltd (CUPID)" or "Company (512361)"
  const parenMatch = primary.match(/\(([A-Za-z0-9&.-]+)\)\s*$/);
  const parenInner = parenMatch?.[1]?.trim() ?? '';

  const catalog = await loadCatalog();

  if (parenInner) {
    const parenExact = findExactIdentifierMatch(catalog, parenInner);
    if (parenExact) return parenExact;
  }

  const directExact = findExactIdentifierMatch(catalog, primary);
  if (directExact) return directExact;

  // Check half-repeated concatenated symbols e.g. "RELIANCERELIANCE"
  const upperPrimary = primary
    .toUpperCase()
    .replace(/^(NSE|BSE):/, '')
    .replace(/\.(NS|BO)$/, '')
    .trim();
  if (
    !upperPrimary.includes(' ') &&
    upperPrimary.length >= 4 &&
    upperPrimary.length % 2 === 0
  ) {
    const half = upperPrimary.length / 2;
    const firstHalf = upperPrimary.slice(0, half);
    if (firstHalf === upperPrimary.slice(half)) {
      const halfExact = findExactIdentifierMatch(catalog, firstHalf);
      if (halfExact) return halfExact;
    }
  }

  // Handle combined "Company Name SYMBOL" or duplicated "RELIANCE RELIANCE"
  const strippedParen = parenInner
    ? primary.replace(/\([A-Za-z0-9&.-]+\)\s*$/, '').trim()
    : primary;
  const rawTokens = strippedParen.split(/\s+/).filter(Boolean);
  if (rawTokens.length > 1) {
    const lastToken = rawTokens[rawTokens.length - 1];
    const lastExact = findExactIdentifierMatch(catalog, lastToken);
    if (lastExact) return lastExact;
  }

  // Deduplicate repeated tokens before running ranked + live search
  const uniqueTokens: string[] = [];
  const seenLower = new Set<string>();
  for (const tok of rawTokens) {
    const low = tok.toLowerCase();
    if (!seenLower.has(low)) {
      seenLower.add(low);
      uniqueTokens.push(tok);
    }
  }

  const cleanSearchTerm = uniqueTokens.join(' ') || primary;
  const searchTermNoPrefix = cleanSearchTerm
    .replace(/^(NSE|BSE):/i, '')
    .replace(/\.(NS|BO)$/i, '')
    .trim();

  if (!searchTermNoPrefix) return null;

  const res = await searchEquities(searchTermNoPrefix, 5);
  return res.items[0] ?? null;
}
