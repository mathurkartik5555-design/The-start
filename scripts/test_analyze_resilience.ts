import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, test } from 'bun:test';
import * as bunTest from 'bun:test';

const { mock, beforeEach, afterAll } = bunTest as unknown as {
  mock: { module: (specifier: string, factory: () => Record<string, unknown>) => void };
  beforeEach: (fn: () => void | Promise<void>) => void;
  afterAll: (fn: () => void | Promise<void>) => void;
};
import { NextRequest } from 'next/server';
import {
  isTransientGeminiError,
  generateAnalysisWithResilience,
  synthesizeFallbackCompanyAnalysis,
  firstValid,
  safeParseAnalysisJson,
  hasCoreAnalysisSections,
  isUnverifiedAnalysisPayload,
  parseNumericMarketCapCr,
  deriveMarketCapCategory,
  GEMINI_MODEL_CHAIN,
  type PythonResearchReport,
} from '../lib/analyze-resilience';
import type { AuditedMarketStats, AuditedFundamentals } from '../lib/market-data';
import { normalizeCompanyAnalysis } from '../lib/normalize-analysis';
import {
  assertValidCompanyAnalysis,
  assertNoBannedPlaceholders,
} from '../tests/e2e/helpers/assertions';

const SAMPLE_503_BODY = JSON.stringify({
  error: {
    code: 503,
    message:
      'This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.',
    status: 'UNAVAILABLE',
  },
});

function makeApiError503(): Error & { status: number } {
  const err = new Error(SAMPLE_503_BODY) as Error & { status: number };
  err.name = 'ApiError';
  err.status = 503;
  return err;
}

const SAMPLE_RESEARCH_REPORT: PythonResearchReport = {
  metadata: {
    query: 'CUPID',
    resolved_ticker: 'CUPID.NS',
    bse_scrip_code: '530843',
    bse_scrip_id: 'CUPID',
    exchange: 'NSE/BSE',
  },
  profile: {
    company_name: 'Cupid Limited',
    symbol: 'CUPID',
    nse_ticker: 'CUPID.NS',
    bse_ticker: '530843.BO',
    exchange: 'NSE/BSE',
    sector: 'Healthcare',
    industry: 'Medical Equipment & Supplies',
    market_cap_category: 'Small Cap',
    description:
      'Cupid Limited manufactures male and female condoms, water-based lubricant jelly, and IVD diagnostic kits for domestic and export markets.',
    website: 'https://www.cupidlimited.com',
  },
  market_data: {
    current_price: 82.45,
    fifty_two_week_high: 141.9,
    fifty_two_week_low: 55.2,
    return_1m_percent: 4.5,
    return_1y_percent: 18.2,
  },
  technicals: {
    momentum_trend: 'Neutral',
    rsi_14: 51.2,
  },
  fundamentals: {
    market_cap_cr: 2210.5,
    pe_ratio: 54.1,
    pb_ratio: 6.2,
    book_value_rs: 13.3,
    dividend_yield_percent: 0.35,
    roce_percent: 21.4,
    roe_percent: 16.8,
    debt_to_equity: 0.04,
    borrowings_cr: 12.4,
    net_worth_cr: 342.8,
  },
  financial_statements: {
    revenue_latest_cr: 182.6,
    revenue_growth_yoy_percent: 14.2,
    opm_percent: 28.4,
    pat_latest_cr: 41.2,
    pat_growth_yoy_percent: 16.5,
    cfo_latest_cr: 36.8,
    capex_latest_cr: 18.0,
    free_cash_flow_cr: 18.8,
    annual_series: [
      { year: 'Mar 2024', sales_cr: 159.9, opm_percent: 27.1, net_profit_cr: 35.4, eps: 1.32 },
      { year: 'Mar 2025', sales_cr: 182.6, opm_percent: 28.4, net_profit_cr: 41.2, eps: 1.54 },
    ],
  },
  valuation_assessment: {
    verdict: 'Premium / Stretched',
    summary: 'Trades at elevated P/E backed by high operating margins and low leverage.',
    ev_ebitda: 38.5,
    peers: [
      {
        peer_name: 'Poly Medicure Ltd',
        cmp: 2140.0,
        pe: 68.4,
        market_cap_cr: 21500,
        roce_percent: 22.1,
      },
    ],
  },
  filings_and_actions: {
    shareholding: {
      promoter_percent: 45.8,
      fii_percent: 2.1,
      dii_percent: 1.4,
      public_percent: 50.7,
      pledged_percent: 0.0,
    },
    recent_actions: [
      {
        action_type: 'Board Meeting',
        date: '2026-05-15',
        description: 'Audited quarterly and annual financial results approved.',
      },
    ],
    data_status: 'live',
  },
  news_and_catalysts: [
    {
      title: 'Cupid receives WHO prequalification export order',
      source: 'BSE Corporate Filings',
      published_at: '2026-05-10',
      url: 'https://www.bseindia.com/stock-share-price/cupid-ltd/cupid/530843/',
      sentiment_tag: 'Bullish',
    },
  ],
  executive_synthesis: {
    investment_thesis:
      'Debt-light medical devices and wellness exporter expanding diagnostic kit capacity.',
    strengths: ['High 28%+ operating margins', 'Zero net debt balance sheet'],
    key_risks: ['Tender concentration in export markets'],
    outlook: 'Steady capacity expansion in diagnostics and B2C wellness.',
  },
};

const SAMPLE_AUDITED_STATS: AuditedMarketStats = {
  symbol: 'CUPID',
  name: 'Cupid Limited',
  exchange: 'NSE',
  price: 82.45,
  previousClose: 81.1,
  change: 1.35,
  changePercent: 1.66,
  dayHigh: 83.2,
  dayLow: 80.5,
  fiftyTwoWeekHigh: 141.9,
  fiftyTwoWeekLow: 55.2,
  volume: 1250000,
  currency: 'INR',
};

const SAMPLE_AUDITED_FUNDAMENTALS: AuditedFundamentals = {
  companyName: 'Cupid Limited',
  slug: '/company/CUPID/consolidated/',
  marketCap: '₹2,211 Cr',
  currentPrice: '₹82.45',
  highLow: '₹142 / 55.2',
  peRatio: '54.1',
  bookValue: '₹13.3',
  dividendYield: '0.35%',
  roce: '21.4%',
  roe: '16.8%',
  faceValue: '₹1.00',
  salesLatest: '₹183 Cr',
  salesGrowth: '14.2%',
  opm: '28.4%',
  netProfitLatest: '₹41.2 Cr',
  eps: '₹1.54',
  debtToEquity: '0.04',
  borrowings: '₹12.4 Cr',
  netWorth: '₹342.8 Cr',
  aboutText:
    'Cupid Limited is engaged in the business of dealing, marketing, and manufacturing rubber contraceptives and allied products.',
};

// Route-level mock controls for Test 5 (POST /api/analyze)
let mockResolveTickerImpl = async (q: string) => `${q.toUpperCase()}.NS`;
let mockFetchMarketDataImpl = async (_ticker: string): Promise<AuditedMarketStats | null> =>
  SAMPLE_AUDITED_STATS;
let mockFetchFundamentalsImpl = async (_q: string): Promise<AuditedFundamentals | null> =>
  SAMPLE_AUDITED_FUNDAMENTALS;
let mockPythonReportToEmit: PythonResearchReport | null = SAMPLE_RESEARCH_REPORT;
let mockGenerateContentImpl = async (_req: any): Promise<{ text?: string; candidates?: any[] }> => {
  throw makeApiError503();
};

mock.module('@google/genai', () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: (req: any) => mockGenerateContentImpl(req),
    };
  },
}));

mock.module('@/lib/market-data', () => ({
  resolveIndianTicker: (q: string) => mockResolveTickerImpl(q),
  fetchAuditedMarketData: (t: string) => mockFetchMarketDataImpl(t),
  fetchAuditedFundamentals: (q: string) => mockFetchFundamentalsImpl(q),
}));

mock.module('child_process', () => ({
  spawn: (_cmd: string, args: string[]) => {
    const emitter = new EventEmitter() as EventEmitter & { kill: () => void };
    emitter.kill = () => {};
    queueMicrotask(() => {
      const outDirIdx = args.indexOf('--output-dir');
      const outDir = outDirIdx !== -1 ? args[outDirIdx + 1] : '';
      if (mockPythonReportToEmit && outDir && fs.existsSync(outDir)) {
        fs.writeFileSync(
          path.join(outDir, 'mock_research_report.json'),
          JSON.stringify(mockPythonReportToEmit),
          'utf-8'
        );
        emitter.emit('close', 0);
      } else {
        emitter.emit('close', 1);
      }
    });
    return emitter;
  },
}));

describe('isTransientGeminiError', () => {
  test('detects @google/genai 503 ApiError, UNAVAILABLE JSON, 429, and network errors', () => {
    assert.equal(isTransientGeminiError(makeApiError503()), true);
    assert.equal(
      isTransientGeminiError(new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}')),
      true
    );
    assert.equal(isTransientGeminiError(new Error('fetch failed: ETIMEDOUT')), true);
    assert.equal(isTransientGeminiError({ status: 401, message: 'API_KEY_INVALID' }), false);
    assert.equal(isTransientGeminiError(null), false);
  });
});

describe('generateAnalysisWithResilience', () => {
  test('1. transient 503 on first attempt retries and succeeds on primary model', async () => {
    const validPayload = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'CUPID',
        companyName: 'Cupid Limited',
        marketCapCategory: 'Small Cap',
        section1: { title: '1. Overview', whatDoesCompanyDo: ['Healthcare manufacturer'] },
        section2: { title: '2. Financials', keyMetrics: { revenueLatest: '₹182.6 Cr' } },
      },
      { tickerSymbol: 'CUPID', companyName: 'Cupid Limited' }
    );

    const calls: string[] = [];
    let sleptMs = 0;

    const result = await generateAnalysisWithResilience({
      prompt: 'Analyze CUPID',
      baseDelayMs: 10,
      jitterMs: 0,
      sleepFn: async (ms) => {
        sleptMs += ms;
      },
      generateFn: async (req) => {
        calls.push(req.model);
        if (calls.length === 1) {
          throw makeApiError503();
        }
        return {
          text: JSON.stringify(validPayload),
          candidates: [
            {
              groundingMetadata: {
                groundingChunks: [{ web: { title: 'NSE Filing', uri: 'https://nseindia.com' } }],
                webSearchQueries: ['CUPID NSE'],
              },
            },
          ],
        };
      },
    });

    assert.equal(calls.length, 2);
    assert.equal(calls[0], GEMINI_MODEL_CHAIN[0]);
    assert.equal(calls[1], GEMINI_MODEL_CHAIN[0]);
    assert.equal(sleptMs, 10);
    assert.equal(result.modelUsed, 'gemini-2.5-flash');
    assert.equal(result.fallbackUsed, false);
    assert.ok(result.parsed);
    assert.equal(result.parsed.tickerSymbol, 'CUPID');
    assert.equal(result.extractedSources.length, 1);
  });

  test('2. primary model 503 exhausted falls back to secondary model and succeeds', async () => {
    const validPayload = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'CUPID',
        companyName: 'Cupid Limited',
        marketCapCategory: 'Small Cap',
        section1: { title: '1. Overview', whatDoesCompanyDo: ['Healthcare manufacturer'] },
        section2: { title: '2. Financials', keyMetrics: { revenueLatest: '₹182.6 Cr' } },
      },
      { tickerSymbol: 'CUPID', companyName: 'Cupid Limited' }
    );

    const calls: Array<{ model: string; hasTools: boolean }> = [];

    const result = await generateAnalysisWithResilience({
      prompt: 'Analyze CUPID',
      primaryMaxAttempts: 2,
      fallbackMaxAttempts: 1,
      baseDelayMs: 0,
      jitterMs: 0,
      sleepFn: async () => {},
      generateFn: async (req) => {
        calls.push({ model: req.model, hasTools: Boolean(req.config.tools) });
        if (req.model === 'gemini-2.5-flash') {
          throw makeApiError503();
        }
        if (req.model === 'gemini-2.5-flash-lite' && req.config.tools) {
          const toolErr = new Error('google_search tool is not supported on this model') as Error & {
            status: number;
          };
          toolErr.status = 400;
          throw toolErr;
        }
        return { text: JSON.stringify(validPayload) };
      },
    });

    assert.deepEqual(
      calls.map((c) => c.model),
      ['gemini-2.5-flash', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-flash-lite']
    );
    assert.equal(calls[2].hasTools, true);
    assert.equal(calls[3].hasTools, false);
    assert.equal(result.modelUsed, 'gemini-2.5-flash-lite');
    assert.equal(result.fallbackUsed, false);
    assert.ok(result.parsed);
  });
});

describe('synthesizeFallbackCompanyAnalysis', () => {
  test('3. all models fail with 503 -> synthesizes complete placeholder-free CompanyAnalysis from scraped data', async () => {
    const result = await generateAnalysisWithResilience({
      prompt: 'Analyze CUPID',
      baseDelayMs: 0,
      jitterMs: 0,
      sleepFn: async () => {},
      generateFn: async () => {
        throw makeApiError503();
      },
    });

    assert.equal(result.parsed, null);
    assert.equal(result.fallbackUsed, true);

    const synthesized = synthesizeFallbackCompanyAnalysis({
      companyQuery: 'CUPID',
      companyOfficialName: 'Cupid Limited',
      resolvedSymbol: 'CUPID',
      preferredYahooTicker: 'CUPID.NS',
      researchReport: SAMPLE_RESEARCH_REPORT,
      auditedStats: SAMPLE_AUDITED_STATS,
      auditedFundamentals: SAMPLE_AUDITED_FUNDAMENTALS,
    });

    assertValidCompanyAnalysis(synthesized, 'CUPID');
    assertNoBannedPlaceholders(synthesized, 'synthesized CUPID');
    assert.equal(synthesized.marketCapCategory, 'Small Cap');
    assert.equal(synthesized.section2.keyMetrics.revenueLatest, '₹182.6 Cr');
    assert.equal(synthesized.section2.keyMetrics.netProfitPAT, '₹41.2 Cr');
    assert.equal(synthesized.section2.keyMetrics.ebitdaMargin, '28.40%');
    assert.equal(synthesized.section6.directPeersNSEBSE.length, 1);
    assert.equal(synthesized.section6.directPeersNSEBSE[0].peerName, 'Poly Medicure Ltd');
    assert.ok((synthesized.sources?.length || 0) >= 3);
  });

  test('sparse micro-cap or missing metrics use N/A instead of em-dash or fake Large Cap', () => {
    const sparse = synthesizeFallbackCompanyAnalysis({
      companyQuery: '500014',
      companyOfficialName: 'Utique Enterprises Ltd',
      resolvedSymbol: '500014',
      preferredYahooTicker: '500014.BO',
      researchReport: null,
      auditedStats: {
        ...SAMPLE_AUDITED_STATS,
        symbol: '500014',
        name: 'Utique Enterprises Ltd',
        exchange: 'BSE',
        price: 6.45,
      },
      auditedFundamentals: null,
    });

    assertValidCompanyAnalysis(sparse, '500014');
    assertNoBannedPlaceholders(sparse, 'sparse 500014');
    assert.equal(sparse.marketCapCategory, 'N/A');
    assert.equal(sparse.section2.keyMetrics.revenueLatest, 'N/A');
    assert.equal(sparse.section2.keyMetrics.peRatio, 'N/A');
  });
});

describe('POST /api/analyze route resilience (simulated 503 via DI mocks)', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = 'test-simulated-key';
    mockResolveTickerImpl = async (q: string) => `${q.toUpperCase()}.NS`;
    mockFetchMarketDataImpl = async () => SAMPLE_AUDITED_STATS;
    mockFetchFundamentalsImpl = async () => SAMPLE_AUDITED_FUNDAMENTALS;
    mockPythonReportToEmit = SAMPLE_RESEARCH_REPORT;
    mockGenerateContentImpl = async () => {
      throw makeApiError503();
    };
  });

  afterAll(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  test('4. nonexistent ticker with zero scraped sources + 503 returns 404 without fabricated dossier', async () => {
    const { POST } = await import('../app/api/analyze/route');
    mockPythonReportToEmit = null;
    mockFetchMarketDataImpl = async () => null;
    mockFetchFundamentalsImpl = async () => null;

    const req = new NextRequest('http://localhost:3001/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyQuery: 'ZZZZNOTREAL999' }),
    });

    const res = await POST(req);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.ok(typeof body.error === 'string' && body.error.length > 0);
    assert.equal(body.data, undefined);
  });

  test('5. simulated Gemini 503 across all models returns HTTP 200 { success: true, data } from scraped sources', async () => {
    const { POST } = await import('../app/api/analyze/route');
    const modelsAttempted: string[] = [];
    mockGenerateContentImpl = async (req: any) => {
      modelsAttempted.push(req.model);
      throw makeApiError503();
    };

    const req = new NextRequest('http://localhost:3001/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyQuery: 'CUPID' }),
    });

    const res = await POST(req);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(modelsAttempted.includes('gemini-2.5-flash'));
    assert.ok(modelsAttempted.includes('gemini-2.5-flash-lite'));
    assert.ok(modelsAttempted.includes('gemini-3-flash-preview'));
    assertValidCompanyAnalysis(json.data, 'CUPID');
    assertNoBannedPlaceholders(json.data, 'POST /api/analyze 503 fallback');
    assert.equal(json.data.section2.keyMetrics.revenueLatest, '₹182.6 Cr');
  });

  test('6. missing GEMINI_API_KEY with scraped data returns HTTP 200 via fallback synthesis', async () => {
    const { POST } = await import('../app/api/analyze/route');
    delete process.env.GEMINI_API_KEY;

    const req = new NextRequest('http://localhost:3001/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyQuery: 'CUPID' }),
    });

    const res = await POST(req);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assertValidCompanyAnalysis(json.data, 'CUPID');
  });

  test('7. !hasScrapedData + all-N/A Gemini payload with zero grounding returns HTTP 404 (ZZZINVALIDMICRO999 guard)', async () => {
    const { POST } = await import('../app/api/analyze/route');
    mockPythonReportToEmit = null;
    mockFetchMarketDataImpl = async () => null;
    mockFetchFundamentalsImpl = async () => null;
    mockGenerateContentImpl = async () => ({
      text: JSON.stringify({
        companyName: 'ZZZINVALIDMICRO999',
        tickerSymbol: 'ZZZINVALIDMICRO999',
        exchange: 'NSE/BSE',
        sector: 'N/A',
        industry: 'N/A',
        marketCapCategory: 'N/A',
        currentPriceApprox: 'N/A',
        section1: { title: '1. Overview', whatDoesCompanyDo: ['N/A'] },
        section2: {
          title: '2. Financials',
          keyMetrics: {
            revenueLatest: 'N/A',
            revenueGrowthYoY: 'N/A',
            ebitdaMargin: 'N/A',
            netProfitPAT: 'N/A',
            patGrowthYoY: 'N/A',
            roce: 'N/A',
            roe: 'N/A',
            debtToEquity: 'N/A',
            peRatio: 'N/A',
            pbRatio: 'N/A',
            evEbitda: 'N/A',
            dividendYield: 'N/A',
          },
        },
        section3: { title: '3. Outlook', managementVision: ['N/A'] },
        section4: { title: '4. Strengths', strengths: [] },
        section5: { title: '5. Weaknesses', weaknesses: [] },
      }),
      candidates: [{ groundingMetadata: { groundingChunks: [], webSearchQueries: [] } }],
    });

    const req = new NextRequest('http://localhost:3001/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyQuery: 'ZZZINVALIDMICRO999' }),
    });

    const res = await POST(req);
    assert.equal(res.status, 404);
    const json = await res.json();
    assert.equal(json.error, 'Could not verify listed NSE/BSE company');
    assert.equal(json.data, undefined);
  });

  test('8. !hasScrapedData + valid Gemini payload with real sector/price/metrics returns HTTP 200', async () => {
    const { POST } = await import('../app/api/analyze/route');
    mockPythonReportToEmit = null;
    mockFetchMarketDataImpl = async () => null;
    mockFetchFundamentalsImpl = async () => null;
    const validGeminiPayload = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'SMALLGEM',
        companyName: 'Small Gem Industries Ltd',
        sector: 'Chemicals',
        industry: 'Specialty Chemicals',
        marketCapCategory: 'Micro Cap',
        currentPriceApprox: '₹142.50',
        section1: { title: '1. Overview', whatDoesCompanyDo: ['Specialty chemicals manufacturer'] },
        section2: { title: '2. Financials', keyMetrics: { revenueLatest: '₹95 Cr' } },
      },
      { tickerSymbol: 'SMALLGEM', companyName: 'Small Gem Industries Ltd' }
    );
    mockGenerateContentImpl = async () => ({
      text: JSON.stringify(validGeminiPayload),
      candidates: [
        {
          groundingMetadata: {
            groundingChunks: [{ web: { title: 'BSE Filing', uri: 'https://bseindia.com' } }],
            webSearchQueries: ['SMALLGEM BSE'],
          },
        },
      ],
    });

    const req = new NextRequest('http://localhost:3001/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyQuery: 'SMALLGEM' }),
    });

    const res = await POST(req);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data.sector, 'Chemicals');
    assert.equal(json.data.section2.keyMetrics.revenueLatest, '₹95 Cr');
  });
});

describe('Remediation regression tests (Reviewer & Challenger fixes)', () => {
  test('firstValid preserves long prose containing ellipsis while rejecting placeholder strings', () => {
    const longDescription =
      'Cupid Limited manufactures male and female condoms, water-based lubricants... and diagnostic kits globally.';
    assert.equal(firstValid('...', '₹... Cr', '+...%', 'Loading...', longDescription), longDescription);
    assert.equal(firstValid('...', '₹ ... Cr', '...x', 'N/A'), 'N/A');
  });

  test('parseNumericMarketCapCr rejects zero and negative numeric values -> deriveMarketCapCategory returns N/A', () => {
    assert.equal(parseNumericMarketCapCr(0), null);
    assert.equal(parseNumericMarketCapCr(-125), null);
    assert.equal(parseNumericMarketCapCr(NaN), null);
    assert.equal(parseNumericMarketCapCr(450), 450);

    const cat = deriveMarketCapCategory(
      { fundamentals: { market_cap_cr: 0 } },
      null
    );
    assert.equal(cat, 'N/A');
  });

  test('safeParseAnalysisJson extracts fenced JSON cleanly even with trailing prose containing curly braces', () => {
    const raw =
      'Here is the analysis:\n```json\n{"tickerSymbol":"CUPID","section1":{"title":"1"},"section2":{"title":"2"},"section4":{"strengths":[]}}\n```\nNote: schema {v1} placeholder';
    const parsed = safeParseAnalysisJson(raw);
    assert.equal(parsed.tickerSymbol, 'CUPID');
    assert.equal(parsed.section1.title, '1');
    assert.equal(parsed.section2.title, '2');
  });

  test('isTransientGeminiError detects string numeric status codes (503, 429, 502) and rejects 401', () => {
    assert.equal(isTransientGeminiError({ status: '503', message: 'Service Error' }), true);
    assert.equal(isTransientGeminiError({ status: '429', message: 'Throttled' }), true);
    assert.equal(isTransientGeminiError({ status: '502', message: 'Bad Gateway' }), true);
    assert.equal(isTransientGeminiError({ status: '401', message: 'Unauthorized' }), false);
  });

  test('generateAnalysisWithResilience rejects truncated section1-only JSON and falls back to next model', async () => {
    const fullPayload = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'CUPID',
        companyName: 'Cupid Limited',
        section1: { title: '1. Overview', whatDoesCompanyDo: ['Healthcare manufacturer'] },
        section2: { title: '2. Financials', keyMetrics: { revenueLatest: '₹182.6 Cr' } },
      },
      { tickerSymbol: 'CUPID', companyName: 'Cupid Limited' }
    );

    const calls: string[] = [];
    const result = await generateAnalysisWithResilience({
      prompt: 'Analyze CUPID',
      primaryMaxAttempts: 1,
      fallbackMaxAttempts: 1,
      baseDelayMs: 0,
      jitterMs: 0,
      sleepFn: async () => {},
      generateFn: async (req) => {
        calls.push(req.model);
        if (req.model === 'gemini-2.5-flash') {
          return {
            text: '```json\n{"tickerSymbol":"CUPID","section1":{"title":"1. Overview","whatDoesCompanyDo":["Condom maker"]}',
          };
        }
        return { text: JSON.stringify(fullPayload) };
      },
    });

    assert.deepEqual(calls, ['gemini-2.5-flash', 'gemini-2.5-flash-lite']);
    assert.equal(result.modelUsed, 'gemini-2.5-flash-lite');
    assert.ok(result.parsed);
    assert.ok(result.parsed.section2);
  });

  test('generateAnalysisWithResilience stops immediately on non-transient 401 without calling fallback models', async () => {
    const calls: string[] = [];
    const result = await generateAnalysisWithResilience({
      prompt: 'Analyze CUPID',
      primaryMaxAttempts: 2,
      fallbackMaxAttempts: 1,
      baseDelayMs: 0,
      jitterMs: 0,
      sleepFn: async () => {},
      generateFn: async (req) => {
        calls.push(req.model);
        const authErr = new Error('API_KEY_INVALID') as Error & { status: number };
        authErr.status = 401;
        throw authErr;
      },
    });

    assert.deepEqual(calls, ['gemini-2.5-flash']);
    assert.equal(result.attemptsUsed, 1);
    assert.equal(result.parsed, null);
    assert.equal(result.fallbackUsed, true);
  });

  test('retryNoTools path propagates notFoundError and rejects truncated JSON', async () => {
    const calls: Array<{ model: string; hasTools: boolean }> = [];
    const result = await generateAnalysisWithResilience({
      prompt: 'Analyze ZZZZNOTREAL999',
      primaryMaxAttempts: 1,
      fallbackMaxAttempts: 1,
      baseDelayMs: 0,
      jitterMs: 0,
      sleepFn: async () => {},
      generateFn: async (req) => {
        calls.push({ model: req.model, hasTools: Boolean(req.config.tools) });
        if (req.model === 'gemini-2.5-flash') {
          throw makeApiError503();
        }
        if (req.model === 'gemini-2.5-flash-lite' && req.config.tools) {
          const toolErr = new Error('google_search tool is not supported') as Error & {
            status: number;
          };
          toolErr.status = 400;
          throw toolErr;
        }
        return { text: JSON.stringify({ error: 'Could not verify listed NSE/BSE company' }) };
      },
    });

    assert.deepEqual(
      calls.map((c) => c.model),
      ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-flash-lite']
    );
    assert.equal(result.parsed, null);
    assert.equal(result.notFoundError, 'Could not verify listed NSE/BSE company');
  });

  test('negative Screener bookValue returns N/A for pbRatio instead of fabricating a positive P/B', () => {
    const synthesized = synthesizeFallbackCompanyAnalysis({
      companyQuery: 'DISTRESSED',
      companyOfficialName: 'Distressed Co Ltd',
      resolvedSymbol: 'DISTRESSED',
      preferredYahooTicker: 'DISTRESSED.NS',
      researchReport: null,
      auditedStats: null,
      auditedFundamentals: {
        ...SAMPLE_AUDITED_FUNDAMENTALS,
        companyName: 'Distressed Co Ltd',
        currentPrice: '₹ 50.00',
        bookValue: '₹ -12.50',
      },
    });

    assert.equal(synthesized.section2.keyMetrics.pbRatio, 'N/A');
  });

  test('retryNoTools rejects truncated JSON and continues to next fallback model', async () => {
    const fullPayload = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'CUPID',
        companyName: 'Cupid Limited',
        section1: { title: '1. Overview', whatDoesCompanyDo: ['Healthcare manufacturer'] },
        section2: { title: '2. Financials', keyMetrics: { revenueLatest: '₹182.6 Cr' } },
      },
      { tickerSymbol: 'CUPID', companyName: 'Cupid Limited' }
    );

    const calls: string[] = [];
    const result = await generateAnalysisWithResilience({
      prompt: 'Analyze CUPID',
      primaryMaxAttempts: 1,
      fallbackMaxAttempts: 1,
      baseDelayMs: 0,
      jitterMs: 0,
      sleepFn: async () => {},
      generateFn: async (req) => {
        calls.push(req.model);
        if (req.model === 'gemini-2.5-flash') {
          throw makeApiError503();
        }
        if (req.model === 'gemini-2.5-flash-lite' && req.config.tools) {
          const toolErr = new Error('google_search tool is not supported') as Error & {
            status: number;
          };
          toolErr.status = 400;
          throw toolErr;
        }
        if (req.model === 'gemini-2.5-flash-lite') {
          return { text: '{"tickerSymbol":"CUPID","section1":{"title":"1. Overview"}' };
        }
        return { text: JSON.stringify(fullPayload) };
      },
    });

    assert.deepEqual(calls, [
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-2.5-flash-lite',
      'gemini-3-flash-preview',
    ]);
    assert.equal(result.modelUsed, 'gemini-3-flash-preview');
    assert.ok(result.parsed);
  });
});

describe('Iteration 3 Hardening Regression Tests (B1–B12)', () => {
  test('B1–B4: isUnverifiedAnalysisPayload rejects partial/guessed/refusal tokens and unpopulated grounding payloads', () => {
    const baseMetricsNA = {
      revenueLatest: 'N/A',
      revenueGrowthYoY: 'N/A',
      ebitdaMargin: 'N/A',
      netProfitPAT: 'N/A',
      patGrowthYoY: 'N/A',
      roce: 'N/A',
      roe: 'N/A',
      debtToEquity: 'N/A',
      peRatio: 'N/A',
      pbRatio: 'N/A',
      evEbitda: 'N/A',
      dividendYield: 'N/A',
    };

    // B1: guessed sector 'Diversified' + refusal text + zero grounding
    const b1Raw = {
      tickerSymbol: 'ZZZINVALIDMICRO999',
      companyName: 'ZZZINVALIDMICRO999',
      sector: 'Diversified',
      industry: 'N/A',
      marketCapCategory: 'N/A',
      currentPriceApprox: 'N/A',
      section1: { title: '1', whatDoesCompanyDo: ['Company data not found on NSE or BSE.'] },
      section2: { title: '2', keyMetrics: baseMetricsNA },
    };
    assert.equal(
      isUnverifiedAnalysisPayload({
        rawParsed: b1Raw,
        parsedData: normalizeCompanyAnalysis(b1Raw, { tickerSymbol: 'ZZZINVALIDMICRO999' }),
        extractedSources: [],
        webSearchQueries: [],
      }),
      true
    );

    // B2: case-insensitive 'Unknown', 'Not Available', 'Unavailable', 'None', 'Nil', 'Unverified'
    const b2Raw = {
      tickerSymbol: 'ZZZINVALID2',
      sector: 'unknown',
      industry: 'Not Available',
      marketCapCategory: 'Unverified',
      currentPriceApprox: 'Unavailable',
      section1: { title: '1', whatDoesCompanyDo: ['None'] },
      section2: {
        title: '2',
        keyMetrics: {
          ...baseMetricsNA,
          revenueLatest: 'Not Available',
          peRatio: 'Nil',
          roe: 'None',
        },
      },
    };
    assert.equal(
      isUnverifiedAnalysisPayload({
        rawParsed: b2Raw,
        parsedData: normalizeCompanyAnalysis(b2Raw, { tickerSymbol: 'ZZZINVALID2' }),
        extractedSources: [],
        webSearchQueries: [],
      }),
      true
    );

    // B3: guessed marketCapCategory 'Micro Cap' + zero grounding + all price/metrics N/A
    const b3Raw = {
      tickerSymbol: 'ZZZINVALIDMICRO999',
      sector: 'N/A',
      industry: 'N/A',
      marketCapCategory: 'Micro Cap',
      currentPriceApprox: 'N/A',
      section1: { title: '1', whatDoesCompanyDo: ['No verified company found'] },
      section2: { title: '2', keyMetrics: baseMetricsNA },
    };
    assert.equal(
      isUnverifiedAnalysisPayload({
        rawParsed: b3Raw,
        parsedData: normalizeCompanyAnalysis(b3Raw, { tickerSymbol: 'ZZZINVALIDMICRO999' }),
        extractedSources: [],
        webSearchQueries: [],
      }),
      true
    );

    // B4: generic grounding chunk present while ALL profile + price + keyMetrics are N/A/Unknown
    const b4Raw = {
      tickerSymbol: 'ZZZINVALID4',
      sector: 'N/A',
      industry: 'Unknown',
      marketCapCategory: 'N/A',
      currentPriceApprox: 'N/A',
      section1: { title: '1', whatDoesCompanyDo: ['N/A'] },
      section2: { title: '2', keyMetrics: baseMetricsNA },
    };
    assert.equal(
      isUnverifiedAnalysisPayload({
        rawParsed: b4Raw,
        parsedData: normalizeCompanyAnalysis(b4Raw, { tickerSymbol: 'ZZZINVALID4' }),
        extractedSources: [{ title: 'NSE India', uri: 'https://www.nseindia.com' }],
        webSearchQueries: ['ZZZINVALID4 NSE'],
      }),
      true
    );

    // Positive control: grounding present + real sector/price/metrics -> NOT unverified
    const validRaw = {
      tickerSymbol: 'SMALLGEM',
      sector: 'Chemicals',
      industry: 'Specialty Chemicals',
      marketCapCategory: 'Micro Cap',
      currentPriceApprox: '₹142.50',
      section1: { title: '1', whatDoesCompanyDo: ['Manufactures specialty chemicals'] },
      section2: { title: '2', keyMetrics: { ...baseMetricsNA, revenueLatest: '₹95 Cr' } },
    };
    assert.equal(
      isUnverifiedAnalysisPayload({
        rawParsed: validRaw,
        parsedData: normalizeCompanyAnalysis(validRaw, { tickerSymbol: 'SMALLGEM' }),
        extractedSources: [{ title: 'BSE Filing', uri: 'https://bseindia.com' }],
        webSearchQueries: ['SMALLGEM BSE'],
      }),
      false
    );
  });

  test('B5–B7: safeParseAnalysisJson handles inner triple-backticks, multiple fenced blocks, and unfenced trailing {v1}', () => {
    // B5: triple backticks inside JSON string inside outer ```json fence
    const b5 =
      '```json\n{"tickerSymbol":"TCS","section1":{"title":"1","whatDoesCompanyDo":["Uses ```cloud``` infra"]},"section2":{"title":"2"},"section4":{"strengths":[]},"section5":{"weaknesses":[]}}\n```';
    const parsedB5 = safeParseAnalysisJson(b5);
    assert.equal(parsedB5.tickerSymbol, 'TCS');
    assert.equal(parsedB5.section1.whatDoesCompanyDo[0], 'Uses ```cloud``` infra');
    assert.equal(parsedB5.section2.title, '2');
    assert.ok(parsedB5.section4);

    // B6: earlier non-JSON block containing {v1} precedes ```json {...} ```
    const b6 =
      'Ignore format ```text\n{v1}\n```\nReal output:\n```json\n{"tickerSymbol":"TCS","section1":{"title":"1"},"section2":{"title":"2"},"section4":{"strengths":[]},"section5":{"weaknesses":[]}}\n```';
    const parsedB6 = safeParseAnalysisJson(b6);
    assert.equal(parsedB6.tickerSymbol, 'TCS');
    assert.equal(parsedB6.section2.title, '2');
    assert.ok(parsedB6.section4);

    // B7: unfenced JSON with preamble + trailing prose containing {v1}
    const b7 =
      'Here is the result:\n{"tickerSymbol":"TCS","section1":{"title":"1","whatDoesCompanyDo":["Has } inside string"]},"section2":{"title":"2"},"section4":{"strengths":[]},"section5":{"weaknesses":[]}}\nNote: schema {v1}';
    const parsedB7 = safeParseAnalysisJson(b7);
    assert.equal(parsedB7.tickerSymbol, 'TCS');
    assert.equal(parsedB7.section1.whatDoesCompanyDo[0], 'Has } inside string');
    assert.equal(parsedB7.section2.title, '2');
    assert.ok(parsedB7.section4);
  });

  test('B8.1–B8.3: hasCoreAnalysisSections rejects empty {} objects and responses missing section4/section5', async () => {
    // B8.1: empty objects rejected
    assert.equal(
      hasCoreAnalysisSections({ section1: {}, section2: {}, section4: {}, section5: {} }),
      false
    );
    // B8.2: section1 + section2 + section3 without section4/section5 rejected
    assert.equal(
      hasCoreAnalysisSections({
        section1: { title: '1' },
        section2: { title: '2' },
        section3: { title: '3' },
      }),
      false
    );
    // Valid when section1, section2, section4, section5 are all non-empty objects
    assert.equal(
      hasCoreAnalysisSections({
        section1: { title: '1' },
        section2: { title: '2' },
        section4: { strengths: [] },
        section5: { weaknesses: [] },
      }),
      true
    );

    // B8.3: generateAnalysisWithResilience rejects truncated-after-section3 response and falls back
    const fullPayload = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'CUPID',
        companyName: 'Cupid Limited',
        section1: { title: '1. Overview', whatDoesCompanyDo: ['Healthcare manufacturer'] },
        section2: { title: '2. Financials', keyMetrics: { revenueLatest: '₹182.6 Cr' } },
      },
      { tickerSymbol: 'CUPID', companyName: 'Cupid Limited' }
    );
    const calls: string[] = [];
    const result = await generateAnalysisWithResilience({
      prompt: 'Analyze CUPID',
      primaryMaxAttempts: 1,
      fallbackMaxAttempts: 1,
      baseDelayMs: 0,
      jitterMs: 0,
      sleepFn: async () => {},
      generateFn: async (req) => {
        calls.push(req.model);
        if (req.model === 'gemini-2.5-flash') {
          return {
            text: JSON.stringify({
              tickerSymbol: 'CUPID',
              section1: { title: '1' },
              section2: { title: '2' },
              section3: { title: '3' },
            }),
          };
        }
        return { text: JSON.stringify(fullPayload) };
      },
    });
    assert.deepEqual(calls, ['gemini-2.5-flash', 'gemini-2.5-flash-lite']);
    assert.equal(result.modelUsed, 'gemini-2.5-flash-lite');
    assert.ok(result.parsed);
  });

  test('B9b & B10: JSONRepairError triggers fallback and string status "400" triggers retry without tools', async () => {
    const fullPayload = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'CUPID',
        companyName: 'Cupid Limited',
        section1: { title: '1. Overview', whatDoesCompanyDo: ['Healthcare manufacturer'] },
        section2: { title: '2. Financials', keyMetrics: { revenueLatest: '₹182.6 Cr' } },
      },
      { tickerSymbol: 'CUPID', companyName: 'Cupid Limited' }
    );

    // B9b: malformed '}}}}{{' and '{[}]' -> JSONRepairError -> falls back cleanly
    const callsB9: string[] = [];
    const resB9 = await generateAnalysisWithResilience({
      prompt: 'Analyze CUPID',
      primaryMaxAttempts: 1,
      fallbackMaxAttempts: 1,
      baseDelayMs: 0,
      jitterMs: 0,
      sleepFn: async () => {},
      generateFn: async (req) => {
        callsB9.push(req.model);
        if (req.model === 'gemini-2.5-flash') return { text: '}}}}{{' };
        if (req.model === 'gemini-2.5-flash-lite') return { text: '{[}]' };
        return { text: JSON.stringify(fullPayload) };
      },
    });
    assert.deepEqual(callsB9, [
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite',
      'gemini-3-flash-preview',
    ]);
    assert.equal(resB9.modelUsed, 'gemini-3-flash-preview');
    assert.ok(resB9.parsed);

    // B10: string status '400' tool error triggers retry without tools
    const callsB10: Array<{ model: string; hasTools: boolean }> = [];
    const resB10 = await generateAnalysisWithResilience({
      prompt: 'Analyze CUPID',
      primaryMaxAttempts: 1,
      fallbackMaxAttempts: 1,
      baseDelayMs: 0,
      jitterMs: 0,
      sleepFn: async () => {},
      generateFn: async (req) => {
        callsB10.push({ model: req.model, hasTools: Boolean(req.config.tools) });
        if (req.config.tools) {
          const err = new Error('google_search tool cannot be used with this model') as Error & {
            status: string;
          };
          err.status = '400';
          throw err;
        }
        return { text: JSON.stringify(fullPayload) };
      },
    });
    assert.deepEqual(callsB10, [
      { model: 'gemini-2.5-flash', hasTools: true },
      { model: 'gemini-2.5-flash', hasTools: false },
    ]);
    assert.equal(resB10.modelUsed, 'gemini-2.5-flash');
    assert.ok(resB10.parsed);
  });

  test('B11 & B12: synthesizeFallbackCompanyAnalysis guards non-positive price/marketCap and strips scraped placeholders', () => {
    const reportWithBadNumbersAndPlaceholders: PythonResearchReport = {
      ...SAMPLE_RESEARCH_REPORT,
      profile: {
        ...SAMPLE_RESEARCH_REPORT.profile,
        market_cap_category: 'N/A',
        description: 'Operates plants with revenue ₹... Cr and margin +...% across India.',
      },
      market_data: {
        ...SAMPLE_RESEARCH_REPORT.market_data,
        current_price: -10,
        fifty_two_week_low: 0,
        fifty_two_week_high: -5,
      },
      fundamentals: {
        ...SAMPLE_RESEARCH_REPORT.fundamentals,
        market_cap_cr: 0,
      },
      valuation_assessment: {
        ...SAMPLE_RESEARCH_REPORT.valuation_assessment,
        summary: 'Trades at —x EV/EBITDA with N/Ax multiple and ...% yield (₹... Cr).',
      },
      executive_synthesis: {
        investment_thesis: 'Steady exporter with ₹... Cr pipeline.',
        strengths: ['Market share ...% in core segment'],
        key_risks: ['Margin compression of +...%'],
        outlook: 'Expanding with N/Ax leverage.',
      },
    };

    const synthesized = synthesizeFallbackCompanyAnalysis({
      companyQuery: 'CUPID',
      companyOfficialName: 'Cupid Limited',
      resolvedSymbol: 'CUPID',
      preferredYahooTicker: 'CUPID.NS',
      researchReport: reportWithBadNumbersAndPlaceholders,
      auditedStats: null,
      auditedFundamentals: null,
    });

    assert.equal(synthesized.currentPriceApprox, 'N/A');
    assert.equal(synthesized.marketCapCategory, 'N/A');
    assert.ok(!JSON.stringify(synthesized).includes('₹0 Cr'));
    assertValidCompanyAnalysis(synthesized, 'CUPID');
    assertNoBannedPlaceholders(synthesized, 'B12 sanitized synthesis');
  });

  test('B1–B4 route integration: POST /api/analyze returns 404 when !hasScrapedData and Gemini returns guessed/partial/unpopulated grounding', async () => {
    const { POST } = await import('../app/api/analyze/route');
    const origKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-simulated-key';
    mockPythonReportToEmit = null;
    mockFetchMarketDataImpl = async () => null;
    mockFetchFundamentalsImpl = async () => null;

    try {
      const baseMetricsNA = {
        revenueLatest: 'N/A',
        revenueGrowthYoY: 'N/A',
        ebitdaMargin: 'N/A',
        netProfitPAT: 'N/A',
        patGrowthYoY: 'N/A',
        roce: 'N/A',
        roe: 'N/A',
        debtToEquity: 'N/A',
        peRatio: 'N/A',
        pbRatio: 'N/A',
        evEbitda: 'N/A',
        dividendYield: 'N/A',
      };

      const payloads = [
        // B1
        {
          payload: {
            tickerSymbol: 'ZZZINVALIDMICRO999',
            sector: 'Diversified',
            currentPriceApprox: 'N/A',
            section1: { title: '1', whatDoesCompanyDo: ['Company data not found on NSE or BSE.'] },
            section2: { title: '2', keyMetrics: baseMetricsNA },
            section4: { title: '4', strengths: [] },
            section5: { title: '5', weaknesses: [] },
          },
          chunks: [],
        },
        // B4
        {
          payload: {
            tickerSymbol: 'ZZZINVALIDMICRO999',
            sector: 'Unknown',
            industry: 'Not Available',
            marketCapCategory: 'N/A',
            currentPriceApprox: 'N/A',
            section1: { title: '1', whatDoesCompanyDo: ['N/A'] },
            section2: { title: '2', keyMetrics: baseMetricsNA },
            section4: { title: '4', strengths: [] },
            section5: { title: '5', weaknesses: [] },
          },
          chunks: [{ web: { title: 'NSE India', uri: 'https://www.nseindia.com' } }],
        },
      ];

      for (const item of payloads) {
        mockGenerateContentImpl = async () => ({
          text: JSON.stringify(item.payload),
          candidates: [{ groundingMetadata: { groundingChunks: item.chunks, webSearchQueries: [] } }],
        });

        const req = new NextRequest('http://localhost:3001/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ companyQuery: 'ZZZINVALIDMICRO999' }),
        });
        const res = await POST(req);
        assert.equal(res.status, 404);
      }
    } finally {
      if (origKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = origKey;
      }
    }
  });
});
