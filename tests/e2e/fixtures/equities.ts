export interface NonPresetEquity {
  query: string;
  nameQuery?: string;
  expectedSymbol: string;
  namePattern: RegExp;
  bseCode?: string;
  exchangePattern: RegExp;
  isBseOnly?: boolean;
  isSparseMicroCap?: boolean;
}

/**
 * Arbitrary NSE/BSE small-cap & micro-cap targets strictly outside any former
 * static POPULAR_INDIAN_STOCKS preset list.
 */
export const NON_PRESET_EQUITIES: Record<string, NonPresetEquity> = {
  CUPID: {
    query: 'CUPID',
    nameQuery: 'Cupid',
    expectedSymbol: 'CUPID',
    namePattern: /cupid/i,
    bseCode: '530843',
    exchangePattern: /NSE/i,
  },
  BALUFORGE: {
    query: 'BALUFORGE',
    nameQuery: 'Balu Forge',
    expectedSymbol: 'BALUFORGE',
    namePattern: /balu\s*forge/i,
    bseCode: '531112',
    exchangePattern: /NSE/i,
  },
  BSE_512361: {
    query: '512361',
    expectedSymbol: '512361',
    namePattern: /cupid\s*breweries/i,
    bseCode: '512361',
    exchangePattern: /BSE/i,
    isBseOnly: true,
  },
  BSE_500014: {
    query: '500014',
    expectedSymbol: '500014',
    namePattern: /utique/i,
    bseCode: '500014',
    exchangePattern: /BSE/i,
    isBseOnly: true,
    isSparseMicroCap: true,
  },
  ANDHRAPET: {
    query: 'ANDHRAPET',
    nameQuery: 'Andhra Petro',
    expectedSymbol: 'ANDHRAPET',
    namePattern: /andhra\s*petro/i,
    bseCode: '500012',
    exchangePattern: /NSE|BSE/i,
  },
};

export const SPECIAL_CHAR_EQUITIES = ['M&M', 'J&KBANK'] as const;

export const INVALID_QUERIES = [
  'ZZZZNONEXISTENT999',
  'ZZZZNOTREAL999',
  'ZZZINVALIDMICRO999',
  'XQZ998877NOTALISTEDCO',
] as const;

export const XSS_PAYLOADS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
] as const;

export const SHELL_INJECTION_PAYLOAD = '; rm -rf /; $(whoami)';

export const BANNED_LANDING_UI_TEXTS = [
  'instant dossier',
  'forensic screener',
  'institutional radar',
  'multi-segment ai',
  'try: itc ltd audit',
  'try: reliance flow',
  'try: trent retail model',
  '8 / 9 (pristine)',
  '6.42 (safe zone)',
  '22.4% (+0.8%)',
] as const;

export const BANNED_COMPARISON_PRESETS = [
  'popular rivalry duels',
  'itc vs hindunilvr',
  'britannia vs nestleind',
  'tcs vs infy',
  'tatamotors vs maruti',
] as const;

export const BANNED_GOVERNANCE_TEXTS = [
  'grade: aaa (fortress quality)',
  '>90% cfo / pat',
  '0.00% pledged',
] as const;

export const BANNED_ANALYSIS_PLACEHOLDERS = [
  '₹... Cr',
  '+...%',
  '...%',
  '...x',
  'Audited Annual',
  'N/Ax',
  '—x',
] as const;

export const BANNED_SYNTHETIC_SENTIMENT_PATTERNS = [
  'remains an institutional favorite',
  'item?id=38000000',
  '-stock.html',
  'outperform nifty 50 benchmark in the current fiscal half',
  'domestic demand & institutional order flow in',
] as const;

export const OLD_QUICK_PILL_SYMBOLS = [
  'ITC',
  'RELIANCE',
  'HDFCBANK',
  'TATAMOTORS',
  'TRENT',
  'CDSL',
] as const;
