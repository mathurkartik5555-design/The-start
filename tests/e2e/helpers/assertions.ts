import assert from 'node:assert/strict';
import {
  BANNED_ANALYSIS_PLACEHOLDERS,
  BANNED_SYNTHETIC_SENTIMENT_PATTERNS,
} from '../fixtures/equities';

export function asRecord(val: unknown, label: string): Record<string, unknown> {
  assert.ok(val !== null && typeof val === 'object' && !Array.isArray(val), `${label} must be an object`);
  return val as Record<string, unknown>;
}

export function asArray(val: unknown, label: string): unknown[] {
  assert.ok(Array.isArray(val), `${label} must be an array`);
  return val;
}

export function assertNonEmptyString(val: unknown, label: string): string {
  assert.equal(typeof val, 'string', `${label} must be a string`);
  const s = (val as string).trim();
  assert.ok(s.length > 0, `${label} must be non-empty`);
  return s;
}

export function assertEquitySearchItem(raw: unknown, idx: number): void {
  const item = asRecord(raw, `items[${idx}]`);
  const requiredKeys = [
    'symbol',
    'name',
    'nseSymbol',
    'bseScripCode',
    'bseScripId',
    'isin',
    'exchange',
    'sector',
    'industry',
    'marketCapCr',
    'screenerUrl',
  ];
  for (const key of requiredKeys) {
    assert.ok(key in item, `items[${idx}] missing required EquitySearchItem key '${key}'`);
  }
  assertNonEmptyString(item.symbol, `items[${idx}].symbol`);
  assertNonEmptyString(item.name, `items[${idx}].name`);
  assert.ok(
    item.exchange === 'NSE' || item.exchange === 'BSE' || item.exchange === 'NSE/BSE',
    `items[${idx}].exchange invalid: ${String(item.exchange)}`
  );
  for (const nullableStr of ['nseSymbol', 'bseScripCode', 'bseScripId', 'isin', 'sector', 'industry', 'screenerUrl']) {
    const v = item[nullableStr];
    assert.ok(
      v === null || typeof v === 'string',
      `items[${idx}].${nullableStr} must be string | null, got ${typeof v}`
    );
  }
  assert.ok(
    item.marketCapCr === null || (typeof item.marketCapCr === 'number' && Number.isFinite(item.marketCapCr)),
    `items[${idx}].marketCapCr must be finite number | null`
  );
}

function containsPlaceholderEmDash(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed === '—' || trimmed.toLowerCase() === '—x') {
    return true;
  }
  return /(?:^|\n|\r|\||:\s*)\s*—\s*(?:$|\n|\r|\||x\b)/im.test(text);
}

function checkObjectLeavesForEmDash(val: unknown, pathLabel: string): void {
  if (typeof val === 'string') {
    assert.ok(
      !containsPlaceholderEmDash(val),
      `${pathLabel} contains banned em-dash placeholder '${val.trim()}'`
    );
    return;
  }
  if (Array.isArray(val)) {
    val.forEach((item, idx) => checkObjectLeavesForEmDash(item, `${pathLabel}[${idx}]`));
    return;
  }
  if (val !== null && typeof val === 'object') {
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      checkObjectLeavesForEmDash(v, `${pathLabel}.${k}`);
    }
  }
}

export function assertNoBannedPlaceholders(value: unknown, context: string): void {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  const lower = serialized.toLowerCase();
  for (const banned of BANNED_ANALYSIS_PLACEHOLDERS) {
    assert.ok(
      !lower.includes(banned.toLowerCase()),
      `${context} contains banned placeholder string '${banned}'`
    );
  }
  if (typeof value === 'string') {
    assert.ok(
      !containsPlaceholderEmDash(value),
      `${context} contains banned em-dash placeholder '—'`
    );
  } else {
    checkObjectLeavesForEmDash(value, context);
  }
}

function parseMarketCapCr(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.toUpperCase() === 'N/A' || trimmed === '—') {
      return null;
    }
    const clean = trimmed.replace(/,/g, '');
    const m = clean.match(/-?\d+(?:\.\d+)?/);
    if (!m) return null;
    const num = parseFloat(m[0]);
    if (!Number.isFinite(num)) return null;
    if (/lakh/i.test(clean)) return num / 100;
    return num;
  }
  return null;
}

export function assertValidCompanyAnalysis(raw: unknown, expectedSymbolHint?: string): Record<string, unknown> {
  const data = asRecord(raw, 'CompanyAnalysis');
  const ticker = assertNonEmptyString(data.tickerSymbol, 'CompanyAnalysis.tickerSymbol');
  assertNonEmptyString(data.companyName, 'CompanyAnalysis.companyName');
  assert.ok(
    data.exchange === 'NSE' || data.exchange === 'BSE' || data.exchange === 'NSE/BSE',
    `Unexpected exchange: ${String(data.exchange)}`
  );
  assert.ok(
    data.marketCapCategory === 'Large Cap' ||
      data.marketCapCategory === 'Mid Cap' ||
      data.marketCapCategory === 'Small Cap' ||
      data.marketCapCategory === 'Micro Cap' ||
      data.marketCapCategory === 'N/A',
    `Unexpected marketCapCategory: ${String(data.marketCapCategory)}`
  );

  if (expectedSymbolHint) {
    assert.equal(
      ticker.toUpperCase(),
      expectedSymbolHint.toUpperCase(),
      `Expected tickerSymbol '${expectedSymbolHint}', got '${ticker}'`
    );
  }

  for (let i = 1; i <= 8; i++) {
    asRecord(data[`section${i}`], `CompanyAnalysis.section${i}`);
  }

  const section1 = asRecord(data.section1, 'section1');
  if (data.currentPriceApprox !== undefined) {
    const priceStr = assertNonEmptyString(data.currentPriceApprox, 'CompanyAnalysis.currentPriceApprox');
    assert.notEqual(priceStr, '—', 'CompanyAnalysis.currentPriceApprox must not be em-dash');
    assert.notEqual(priceStr.toLowerCase(), '—x', 'CompanyAnalysis.currentPriceApprox must not be —x');
  }
  if (section1.currentPriceApprox !== undefined) {
    const s1Price = assertNonEmptyString(section1.currentPriceApprox, 'section1.currentPriceApprox');
    assert.notEqual(s1Price, '—', 'section1.currentPriceApprox must not be em-dash');
    assert.notEqual(s1Price.toLowerCase(), '—x', 'section1.currentPriceApprox must not be —x');
  }

  const section2 = asRecord(data.section2, 'section2');
  const km = asRecord(section2.keyMetrics, 'section2.keyMetrics');
  const metricKeys = [
    'revenueLatest',
    'revenueGrowthYoY',
    'ebitdaMargin',
    'netProfitPAT',
    'patGrowthYoY',
    'roce',
    'roe',
    'debtToEquity',
    'peRatio',
    'pbRatio',
  ];
  for (const key of metricKeys) {
    const v = km[key];
    assert.equal(typeof v, 'string', `keyMetrics.${key} must be string`);
    assert.notEqual((v as string).trim(), '', `keyMetrics.${key} must not be empty string (use 'N/A')`);
    assert.notEqual((v as string).trim(), '—', `keyMetrics.${key} must use 'N/A' rather than em-dash '—'`);
  }

  if (data.marketCapCategory === 'Large Cap') {
    const rawMcap = data.marketCapCr ?? data.marketCap ?? km.marketCap;
    if (rawMcap !== undefined) {
      const mcapCr = parseMarketCapCr(rawMcap);
      assert.ok(
        mcapCr !== null && mcapCr >= 20_000,
        `marketCapCategory 'Large Cap' invalid for marketCap=${String(rawMcap)}`
      );
    } else if (
      km.revenueLatest === 'N/A' &&
      km.netProfitPAT === 'N/A' &&
      km.peRatio === 'N/A' &&
      (data.currentPriceApprox === undefined || data.currentPriceApprox === 'N/A')
    ) {
      assert.fail('marketCapCategory must not silently default to Large Cap when financials and price are N/A');
    }
  }

  assertNoBannedPlaceholders(data, 'CompanyAnalysis');
  return data;
}

export function assertValidPythonReport(raw: unknown, expectedSymbolHint?: string): Record<string, unknown> {
  const report = asRecord(raw, 'CompanyResearchReport');
  const metadata = asRecord(report.metadata, 'metadata');
  const profile = asRecord(report.profile, 'profile');
  const marketData = asRecord(report.market_data, 'market_data');
  const fundamentals = asRecord(report.fundamentals, 'fundamentals');
  const financials = asRecord(report.financial_statements, 'financial_statements');
  const valuation = asRecord(report.valuation_assessment, 'valuation_assessment');
  const filings = asRecord(report.filings_and_actions, 'filings_and_actions');
  asArray(report.news_and_catalysts, 'news_and_catalysts');
  asRecord(report.executive_synthesis, 'executive_synthesis');

  assertNonEmptyString(metadata.resolved_ticker, 'metadata.resolved_ticker');
  const symbol = assertNonEmptyString(profile.symbol, 'profile.symbol');
  assertNonEmptyString(profile.company_name, 'profile.company_name');
  assert.ok(
    profile.market_cap_category === 'Large Cap' ||
      profile.market_cap_category === 'Mid Cap' ||
      profile.market_cap_category === 'Small Cap' ||
      profile.market_cap_category === 'Micro Cap' ||
      profile.market_cap_category === 'N/A',
    `Invalid profile.market_cap_category: ${String(profile.market_cap_category)}`
  );

  if (expectedSymbolHint) {
    assert.ok(
      symbol.toUpperCase().includes(expectedSymbolHint.toUpperCase()) ||
        String(metadata.bse_scrip_code || '') === expectedSymbolHint ||
        String(metadata.resolved_ticker || '').toUpperCase().includes(expectedSymbolHint.toUpperCase()),
      `Resolved symbol '${symbol}' / '${String(metadata.resolved_ticker)}' does not match '${expectedSymbolHint}'`
    );
  }

  for (const optFloat of ['current_price', 'previous_close', 'fifty_two_week_high', 'fifty_two_week_low']) {
    const val = marketData[optFloat];
    assert.ok(
      val === null || val === undefined || (typeof val === 'number' && Number.isFinite(val)),
      `market_data.${optFloat} must be number | null`
    );
  }

  for (const optFloat of ['market_cap_cr', 'pe_ratio', 'pb_ratio', 'roce_percent', 'roe_percent', 'debt_to_equity']) {
    const val = fundamentals[optFloat];
    assert.ok(
      val === null || val === undefined || (typeof val === 'number' && Number.isFinite(val)),
      `fundamentals.${optFloat} must be number | null`
    );
  }

  const mcapCr = fundamentals.market_cap_cr;
  if (mcapCr === null || mcapCr === undefined) {
    assert.equal(
      profile.market_cap_category,
      'N/A',
      `Null/missing market_cap_cr must classify as 'N/A', got '${String(profile.market_cap_category)}'`
    );
  } else if (typeof mcapCr === 'number') {
    if (mcapCr < 500) {
      assert.equal(
        profile.market_cap_category,
        'Micro Cap',
        `market_cap_cr (${mcapCr}) < 500 must classify as 'Micro Cap', got '${String(profile.market_cap_category)}'`
      );
    } else if (mcapCr < 5000) {
      assert.equal(
        profile.market_cap_category,
        'Small Cap',
        `market_cap_cr (${mcapCr}) in [500,5000) must classify as 'Small Cap', got '${String(profile.market_cap_category)}'`
      );
    } else if (mcapCr < 20000) {
      assert.equal(
        profile.market_cap_category,
        'Mid Cap',
        `market_cap_cr (${mcapCr}) in [5000,20000) must classify as 'Mid Cap', got '${String(profile.market_cap_category)}'`
      );
    } else {
      assert.equal(
        profile.market_cap_category,
        'Large Cap',
        `market_cap_cr (${mcapCr}) >= 20000 must classify as 'Large Cap', got '${String(profile.market_cap_category)}'`
      );
    }
  }

  for (const optFloat of ['revenue_latest_cr', 'pat_latest_cr']) {
    const val = financials[optFloat];
    assert.ok(
      val === null || val === undefined || (typeof val === 'number' && Number.isFinite(val)),
      `financial_statements.${optFloat} must be number | null`
    );
  }

  asArray(valuation.peers, 'valuation_assessment.peers');
  if (filings.shareholding !== null && filings.shareholding !== undefined) {
    const sh = asRecord(filings.shareholding, 'filings_and_actions.shareholding');
    for (const field of ['promoter_percent', 'fii_percent', 'dii_percent', 'public_percent', 'pledged_percent']) {
      const v = sh[field];
      assert.ok(
        v === null || v === undefined || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100),
        `filings_and_actions.shareholding.${field} must be number in [0,100] | null, got ${String(v)}`
      );
    }
  }

  return report;
}

export function assertValidSentimentResponse(raw: unknown, expectedTicker: string): Record<string, unknown> {
  const data = asRecord(raw, 'SentimentApiResponse');
  assert.equal(data.success, true, 'sentiment.success must be true');
  assertNonEmptyString(data.ticker, 'sentiment.ticker');
  assert.equal(
    String(data.ticker).toUpperCase(),
    expectedTicker.toUpperCase(),
    `Expected sentiment.ticker '${expectedTicker}', got '${String(data.ticker)}'`
  );

  const overallScore = data.overallScore;
  assert.equal(typeof overallScore, 'number', 'overallScore must be a number');
  assert.ok(
    (overallScore as number) >= 0 && (overallScore as number) <= 100,
    `overallScore out of range [0,100]: ${String(overallScore)}`
  );

  assert.ok(
    data.netSentiment === 'Bullish' || data.netSentiment === 'Bearish' || data.netSentiment === 'Neutral',
    `Invalid netSentiment: ${String(data.netSentiment)}`
  );

  const items = asArray(data.items, 'sentiment.items');
  assert.equal(data.signalCount, items.length, 'signalCount must match items.length');

  const sources = asRecord(data.sources, 'sentiment.sources');
  const requiredPlatforms = ['reddit', 'x', 'youtube', 'hackernews', 'polymarket', 'web'];
  for (const key of requiredPlatforms) {
    const p = asRecord(sources[key], `sources.${key}`);
    const pItems = asArray(p.items, `sources.${key}.items`);
    assert.equal(p.count, pItems.length, `sources.${key}.count must equal items.length`);
    if (pItems.length === 0) {
      assert.notEqual(
        p.status,
        'ok',
        `sources.${key} has 0 items so status must not be 'ok' (got '${String(p.status)}')`
      );
    }
  }

  const serialized = JSON.stringify(data).toLowerCase();
  for (const pattern of BANNED_SYNTHETIC_SENTIMENT_PATTERNS) {
    assert.ok(
      !serialized.includes(pattern.toLowerCase()),
      `Sentiment response contains fabricated boilerplate '${pattern}'`
    );
  }

  return data;
}
