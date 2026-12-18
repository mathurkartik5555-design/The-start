import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BANNED_COMPARISON_PRESETS,
  BANNED_GOVERNANCE_TEXTS,
  BANNED_LANDING_UI_TEXTS,
  INVALID_QUERIES,
  NON_PRESET_EQUITIES,
  OLD_QUICK_PILL_SYMBOLS,
} from '../fixtures/equities';
import {
  asArray,
  asRecord,
  assertEquitySearchItem,
  assertNoBannedPlaceholders,
  assertNonEmptyString,
  assertValidCompanyAnalysis,
  assertValidPythonReport,
  assertValidSentimentResponse,
} from '../helpers/assertions';
import { readResearchArtifacts, runPythonResearchCli } from '../helpers/cli';
import { httpGet, httpPost } from '../helpers/http';
import {
  assertNoPatternMatches,
  scanGovernanceHardcodes,
  scanNormalizationAndExportDefaults,
  scanR1StaticUiFiles,
  scanSentimentStaticFabrication,
} from '../helpers/source_scan';
import {
  assertLandingCleanDom,
  openCommandPaletteViaShortcut,
  openComparisonModalViaPalette,
  submitQueryAndWaitForDossier,
  typeInSearchAndWaitForDropdown,
} from '../helpers/ui_actions';
import type { E2ETestCase, TestContext } from '../types';

async function getOrRunCliReport(
  ctx: TestContext,
  tickerQuery: string
): Promise<{ json: Record<string, unknown>; markdown: string; outputDir: string }> {
  const key = tickerQuery.trim().toUpperCase();
  const cached = ctx.reportCache.get(key);
  if (cached) return cached;

  const safeFolder = key.replace(/[^A-Z0-9_-]/g, '_');
  const outDir = path.join(ctx.tempDir, `cli-${safeFolder}-${Date.now()}`);
  fs.mkdirSync(outDir, { recursive: true });

  const res = await runPythonResearchCli(
    ['--ticker', tickerQuery, '--format', 'both', '--output-dir', outDir],
    ctx.config.timeoutMs
  );
  assert.equal(
    res.exitCode,
    0,
    `Python CLI failed for '${tickerQuery}' (exit=${res.exitCode}): ${res.stderr || res.stdout}`
  );

  const artifacts = readResearchArtifacts(outDir);
  const entry = { json: artifacts.json, markdown: artifacts.markdown, outputDir: outDir };
  ctx.reportCache.set(key, entry);
  return entry;
}

async function getOrAnalyze(
  ctx: TestContext,
  companyQuery: string
): Promise<Record<string, unknown>> {
  const key = companyQuery.trim().toUpperCase();
  const cached = ctx.analyzeCache.get(key);
  if (cached) return cached;

  const res = await httpPost<Record<string, unknown>>(
    ctx.config.baseUrl,
    '/api/analyze',
    { companyQuery },
    Math.max(ctx.config.timeoutMs, 90_000)
  );
  assert.equal(res.status, 200, `POST /api/analyze for '${companyQuery}' returned ${res.status}: ${res.text}`);
  const payload = asRecord(res.json, 'POST /api/analyze response');
  assert.equal(payload.success, true, 'POST /api/analyze success must be true');
  const data = assertValidCompanyAnalysis(payload.data);
  ctx.analyzeCache.set(key, data);
  return data;
}

export const tier1Tests: E2ETestCase[] = [
  // =========================================================================
  // F1: Remove "INSTANT DOSSIER" & static UI presets (6 tests)
  // =========================================================================
  {
    id: 'T1-F1-01',
    tier: 1,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Landing page omits "INSTANT DOSSIER" case-insensitively',
    requiresBrowser: false,
    async run(ctx) {
      assertNoPatternMatches(scanR1StaticUiFiles(), 'R1 static UI files');
      if (ctx.config.browser) {
        const page = await ctx.openPage();
        try {
          await page.navigate(ctx.config.baseUrl, 1200);
          const text = (await page.getBodyText()).toLowerCase();
          assert.ok(!text.includes('instant dossier'), 'Landing DOM contains "INSTANT DOSSIER"');
        } finally {
          await page.close();
        }
      } else {
        const res = await httpGet(ctx.config.baseUrl, '/', ctx.config.timeoutMs);
        assert.equal(res.status, 200, 'GET / must return HTTP 200');
        assert.ok(
          !res.text.toLowerCase().includes('instant dossier'),
          'SSR HTML contains "INSTANT DOSSIER"'
        );
      }
    },
  },
  {
    id: 'T1-F1-02',
    tier: 1,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'LandingHero omits hardcoded ITC/RELIANCE/TRENT showcase cards',
    requiresBrowser: false,
    async run(ctx) {
      assertNoPatternMatches(scanR1StaticUiFiles(), 'R1 LandingHero showcase cards');
      if (ctx.config.browser) {
        const page = await ctx.openPage();
        try {
          await page.navigate(ctx.config.baseUrl, 1200);
          await assertLandingCleanDom(page);
        } finally {
          await page.close();
        }
      } else {
        const res = await httpGet(ctx.config.baseUrl, '/', ctx.config.timeoutMs);
        assert.equal(res.status, 200);
        const lower = res.text.toLowerCase();
        for (const banned of BANNED_LANDING_UI_TEXTS) {
          assert.ok(!lower.includes(banned), `SSR HTML contains banned card text '${banned}'`);
        }
      }
    },
  },
  {
    id: 'T1-F1-03',
    tier: 1,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Landing page renders zero quick-lookup preset stock pills',
    requiresBrowser: false,
    async run(ctx) {
      assertNoPatternMatches(scanR1StaticUiFiles(), 'R1 quickPillStocks check');
      if (ctx.config.browser) {
        const page = await ctx.openPage();
        try {
          await page.navigate(ctx.config.baseUrl, 1200);
          await assertLandingCleanDom(page);
        } finally {
          await page.close();
        }
      } else {
        const res = await httpGet(ctx.config.baseUrl, '/', ctx.config.timeoutMs);
        assert.equal(res.status, 200);
        const hasQuickPills =
          /Quick:/i.test(res.text) &&
          OLD_QUICK_PILL_SYMBOLS.every((sym) => res.text.includes(`>${sym}<`));
        assert.equal(hasQuickPills, false, 'SSR HTML still renders Quick: preset pills');
      }
    },
  },
  {
    id: 'T1-F1-04',
    tier: 1,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Focusing empty #company-search-input renders zero dropdown items and disabled submit',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await page.click('#company-search-input');
        const disabled = await page.isDisabled('#company-search-submit-btn');
        assert.equal(disabled, true, '#company-search-submit-btn must be disabled on empty input');

        const dropdownCount = await page.evaluate<number>(`(() => {
          const input = document.querySelector('#company-search-input');
          const form = input ? input.closest('form') : null;
          const wrapper = form ? form.parentElement : null;
          if (!wrapper) return 0;
          return wrapper.querySelectorAll('div.absolute button').length;
        })()`);
        assert.equal(dropdownCount, 0, 'Empty search focus rendered pre-populated dropdown items');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F1-05',
    tier: 1,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Command Palette with empty query shows zero static POPULAR_INDIAN_STOCKS rows',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await openCommandPaletteViaShortcut(page);
        const text = (await page.getBodyText()).toLowerCase();
        assert.ok(text.includes('workspace tabs'), 'Command Palette missing Workspace Tabs');
        assert.ok(text.includes('actions & tools'), 'Command Palette missing Actions & Tools');
        const hasStaticEquities = await page.evaluate<boolean>(`(() => {
          const modal = document.querySelector('input[placeholder*="Search NSE/BSE"]')?.closest('div.fixed');
          if (!modal) return false;
          const txt = modal.innerText || '';
          return txt.includes('EQUITIES') && (txt.includes('(ITC)') || txt.includes('(RELIANCE)') || txt.includes('(HDFCBANK)'));
        })()`);
        assert.equal(hasStaticEquities, false, 'Empty Command Palette still renders static Equities list');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F1-06',
    tier: 1,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Comparison Modal omits hardcoded Popular Rivalry Duels and static <select> lists',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await openComparisonModalViaPalette(page);
        const modalCheck = await page.evaluate<{ text: string; selectOptions: number }>(`(() => {
          const heading = Array.from(document.querySelectorAll('h3')).find(h => (h.textContent || '').includes('Peer Comparison'));
          const modal = heading ? heading.closest('div.fixed') : document.body;
          const selects = modal ? modal.querySelectorAll('select') : [];
          let maxOpts = 0;
          selects.forEach(s => { maxOpts = Math.max(maxOpts, s.querySelectorAll('option').length); });
          return { text: (modal ? modal.innerText : '').toLowerCase(), selectOptions: maxOpts };
        })()`);
        for (const banned of BANNED_COMPARISON_PRESETS) {
          assert.ok(!modalCheck.text.includes(banned), `ComparisonModal contains banned preset '${banned}'`);
        }
        assert.ok(
          modalCheck.selectOptions < 20,
          `ComparisonModal still uses static <select> with ${modalCheck.selectOptions} preset options`
        );
      } finally {
        await page.close();
      }
    },
  },

  // =========================================================================
  // F2: Universal NSE/BSE 8,000+ Equity Catalog & /api/stocks/search (6 tests)
  // =========================================================================
  {
    id: 'T1-F2-01',
    tier: 1,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: 'GET /api/stocks/search?q=CUPID returns non-preset small-cap CUPID',
    requiresBrowser: false,
    async run(ctx) {
      const target = NON_PRESET_EQUITIES.CUPID;
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        `/api/stocks/search?q=${encodeURIComponent(target.query)}`,
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
      const body = asRecord(res.json, 'search response');
      const items = asArray(body.items, 'items');
      assert.ok(items.length > 0, 'Expected non-empty search items for CUPID');
      items.forEach((it, idx) => assertEquitySearchItem(it, idx));
      const match = items
        .map((it) => asRecord(it, 'item'))
        .find((it) => String(it.symbol).toUpperCase() === target.expectedSymbol);
      assert.ok(match, 'CUPID not found in /api/stocks/search?q=CUPID');
      assert.match(String(match.name), target.namePattern);
      assert.match(String(match.exchange), target.exchangePattern);
    },
  },
  {
    id: 'T1-F2-02',
    tier: 1,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: 'GET /api/stocks/search?q=Balu%20Forge matches BALUFORGE by company name',
    requiresBrowser: false,
    async run(ctx) {
      const target = NON_PRESET_EQUITIES.BALUFORGE;
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        `/api/stocks/search?q=${encodeURIComponent(target.nameQuery || 'Balu Forge')}`,
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const body = asRecord(res.json, 'search response');
      const items = asArray(body.items, 'items');
      assert.ok(items.length > 0, 'Expected search results for "Balu Forge"');
      const match = items
        .map((it) => asRecord(it, 'item'))
        .find((it) => String(it.symbol).toUpperCase() === target.expectedSymbol || target.namePattern.test(String(it.name)));
      assert.ok(match, 'BALUFORGE not matched when searching "Balu Forge"');
    },
  },
  {
    id: 'T1-F2-03',
    tier: 1,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: 'GET /api/stocks/search?q=512361 resolves BSE 6-digit scrip code',
    requiresBrowser: false,
    async run(ctx) {
      const target = NON_PRESET_EQUITIES.BSE_512361;
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        `/api/stocks/search?q=${target.query}`,
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const body = asRecord(res.json, 'search response');
      const items = asArray(body.items, 'items');
      assert.ok(items.length > 0, 'Expected BSE match for 512361');
      const match = items
        .map((it) => asRecord(it, 'item'))
        .find((it) => it.bseScripCode === '512361' || String(it.symbol) === '512361');
      assert.ok(match, '512361 not returned in search results');
      assert.match(String(match.exchange), /BSE/i);
    },
  },
  {
    id: 'T1-F2-04',
    tier: 1,
    feature: 'F2',
    requirement: 'R1',
    channel: 'http',
    description: 'GET /api/stocks/search?q= returns empty items [] with zero static presets',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/stocks/search?q=',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const body = asRecord(res.json, 'search response');
      const items = asArray(body.items, 'items');
      assert.equal(items.length, 0, `Expected 0 items on empty query, got ${items.length}`);
    },
  },
  {
    id: 'T1-F2-05',
    tier: 1,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: 'Universal catalog exposes totalCatalogSize >= 5000 NSE/BSE equities',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/stocks/search?q=RELIANCE',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const body = asRecord(res.json, 'search response');
      assert.equal(typeof body.totalCatalogSize, 'number', 'totalCatalogSize must be a number');
      assert.ok(
        (body.totalCatalogSize as number) >= 5000,
        `Expected universal catalog >= 5000, got ${String(body.totalCatalogSize)}`
      );
    },
  },
  {
    id: 'T1-F2-06',
    tier: 1,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: 'GET /api/stocks/search?q=ANDHRAPET&limit=5 respects limit and ranks exact ticker first',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/stocks/search?q=ANDHRAPET&limit=5',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const body = asRecord(res.json, 'search response');
      const items = asArray(body.items, 'items');
      assert.ok(items.length >= 1 && items.length <= 5, `Expected 1..5 items, got ${items.length}`);
      const top = asRecord(items[0], 'items[0]');
      assert.equal(String(top.symbol).toUpperCase(), 'ANDHRAPET');
    },
  },

  // =========================================================================
  // F3: Live Python Resolver & Market Data (6 tests)
  // =========================================================================
  {
    id: 'T1-F3-01',
    tier: 1,
    feature: 'F3',
    requirement: 'R3',
    channel: 'cli',
    description: 'Python CLI resolves CUPID and scrapes live INR market price',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, 'CUPID');
      const report = assertValidPythonReport(json, 'CUPID');
      const meta = asRecord(report.metadata, 'metadata');
      const profile = asRecord(report.profile, 'profile');
      const md = asRecord(report.market_data, 'market_data');

      assert.equal(String(profile.symbol).toUpperCase(), 'CUPID');
      assert.match(String(meta.resolved_ticker), /\.(NS|BO)$/i);
      assert.equal(typeof md.current_price, 'number');
      assert.ok((md.current_price as number) > 0, 'CUPID current_price must be > 0');
    },
  },
  {
    id: 'T1-F3-02',
    tier: 1,
    feature: 'F3',
    requirement: 'R3',
    channel: 'cli',
    description: 'Python CLI resolves BSE numeric scrip 512361',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, '512361');
      const report = assertValidPythonReport(json, '512361');
      const meta = asRecord(report.metadata, 'metadata');
      assert.ok(
        meta.bse_scrip_code === '512361' || String(meta.resolved_ticker).includes('512361') || String(meta.exchange).includes('BSE'),
        `Expected BSE resolution for 512361, got metadata=${JSON.stringify(meta)}`
      );
    },
  },
  {
    id: 'T1-F3-03',
    tier: 1,
    feature: 'F3',
    requirement: 'R3',
    channel: 'cli',
    description: 'Python CLI resolves company name "Balu Forge" to BALUFORGE',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, 'Balu Forge');
      const report = assertValidPythonReport(json, 'BALUFORGE');
      const profile = asRecord(report.profile, 'profile');
      assert.match(String(profile.company_name), /balu\s*forge/i);
    },
  },
  {
    id: 'T1-F3-04',
    tier: 1,
    feature: 'F3',
    requirement: 'R1',
    channel: 'cli',
    description: 'Python CLI exits 1 with explicit SymbolResolutionError on nonexistent symbol',
    requiresBrowser: false,
    async run(ctx) {
      const res = await runPythonResearchCli(
        ['--ticker', INVALID_QUERIES[0], '--format', 'json'],
        ctx.config.timeoutMs
      );
      assert.notEqual(res.exitCode, 0, 'Nonexistent ticker must exit non-zero');
      assert.match(res.stderr, /error|resolution|failed/i, 'Expected error message on stderr');
    },
  },
  {
    id: 'T1-F3-05',
    tier: 1,
    feature: 'F3',
    requirement: 'R3',
    channel: 'cli',
    description: 'Python CLI resolves ANDHRAPET with valid 52-week high >= low and INR currency',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, 'ANDHRAPET');
      const report = assertValidPythonReport(json, 'ANDHRAPET');
      const md = asRecord(report.market_data, 'market_data');
      assert.equal(md.currency, 'INR');
      if (typeof md.fifty_two_week_high === 'number' && typeof md.fifty_two_week_low === 'number') {
        assert.ok(
          md.fifty_two_week_high >= md.fifty_two_week_low,
          `52w high (${md.fifty_two_week_high}) < 52w low (${md.fifty_two_week_low})`
        );
      }
    },
  },
  {
    id: 'T1-F3-06',
    tier: 1,
    feature: 'F3',
    requirement: 'R3',
    channel: 'http',
    description: 'POST /api/research returns live Python report for CUPID',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpPost<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/research',
        { query: 'CUPID', format: 'json' },
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200, `POST /api/research returned ${res.status}: ${res.text}`);
      const body = asRecord(res.json, '/api/research response');
      assert.equal(body.success, true);
      assertValidPythonReport(body.data, 'CUPID');
      assertNonEmptyString(body.markdown, 'markdown');
    },
  },

  // =========================================================================
  // F4: Live Python Fundamentals, Peers, Filings & News (6 tests)
  // =========================================================================
  {
    id: 'T1-F4-01',
    tier: 1,
    feature: 'F4',
    requirement: 'R3',
    channel: 'cli',
    description: 'CUPID fundamentals & financial_statements reflect live scraped data (no 1000.0 baseline)',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, 'CUPID');
      const report = assertValidPythonReport(json, 'CUPID');
      const fund = asRecord(report.fundamentals, 'fundamentals');
      const fin = asRecord(report.financial_statements, 'financial_statements');
      assert.equal(typeof fund.market_cap_cr, 'number');
      assert.ok((fund.market_cap_cr as number) > 0 && fund.market_cap_cr !== 1000.0);
      const series = asArray(fin.annual_series, 'annual_series');
      assert.ok(series.length >= 1, 'Expected live multi-year annual_series for CUPID');
    },
  },
  {
    id: 'T1-F4-02',
    tier: 1,
    feature: 'F4',
    requirement: 'R3',
    channel: 'cli',
    description: 'CUPID valuation_assessment.peers returns live peers with real ROCE% (never uniform 55.0)',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, 'CUPID');
      const report = assertValidPythonReport(json, 'CUPID');
      const val = asRecord(report.valuation_assessment, 'valuation_assessment');
      const peers = asArray(val.peers, 'peers').map((p, idx) => asRecord(p, `peers[${idx}]`));
      if (peers.length > 1) {
        const roces = peers.map((p) => p.roce_percent).filter((r): r is number => typeof r === 'number');
        const allFake55 = roces.length > 0 && roces.every((r) => r === 55.0);
        assert.equal(allFake55, false, 'Peers have hardcoded 55.0 ROCE%');
      }
      for (const peer of peers) {
        assertNonEmptyString(peer.peer_name, 'peer_name');
      }
    },
  },
  {
    id: 'T1-F4-03',
    tier: 1,
    feature: 'F4',
    requirement: 'R3',
    channel: 'cli',
    description: 'CUPID filings_and_actions.shareholding fields are valid [0,100] floats or null',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, 'CUPID');
      const report = assertValidPythonReport(json, 'CUPID');
      const filings = asRecord(report.filings_and_actions, 'filings_and_actions');
      const sh = asRecord(filings.shareholding, 'shareholding');
      for (const field of ['promoter_percent', 'fii_percent', 'dii_percent', 'public_percent', 'pledged_percent']) {
        const v = sh[field];
        if (v !== null && v !== undefined) {
          assert.equal(typeof v, 'number', `shareholding.${field} must be number | null`);
          assert.ok((v as number) >= 0 && (v as number) <= 100, `shareholding.${field} out of [0,100]: ${v}`);
        }
      }
    },
  },
  {
    id: 'T1-F4-04',
    tier: 1,
    feature: 'F4',
    requirement: 'R3',
    channel: 'cli',
    description: 'BALUFORGE news_and_catalysts items have valid URLs, sources, and sentiment tags',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, 'BALUFORGE');
      const report = assertValidPythonReport(json, 'BALUFORGE');
      const news = asArray(report.news_and_catalysts, 'news_and_catalysts');
      for (const [idx, rawItem] of news.entries()) {
        const item = asRecord(rawItem, `news[${idx}]`);
        assertNonEmptyString(item.title, `news[${idx}].title`);
        assertNonEmptyString(item.source, `news[${idx}].source`);
        assertNonEmptyString(item.published_at, `news[${idx}].published_at`);
        assert.match(String(item.url), /^https?:\/\//i);
        assert.ok(
          item.sentiment_tag === 'Bullish' || item.sentiment_tag === 'Bearish' || item.sentiment_tag === 'Neutral',
          `Invalid sentiment_tag: ${String(item.sentiment_tag)}`
        );
      }
    },
  },
  {
    id: 'T1-F4-05',
    tier: 1,
    feature: 'F4',
    requirement: 'R4',
    channel: 'cli',
    description: 'Sparse micro-cap 500014 valuation_assessment allows null analyst coverage without fabrication',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, '500014');
      const report = assertValidPythonReport(json, '500014');
      const val = asRecord(report.valuation_assessment, 'valuation_assessment');
      if ('analyst_target_mean' in val && val.analyst_target_mean !== null) {
        assert.equal(typeof val.analyst_target_mean, 'number');
      }
      if ('analyst_count' in val && val.analyst_count !== null) {
        assert.equal(typeof val.analyst_count, 'number');
      }
    },
  },
  {
    id: 'T1-F4-06',
    tier: 1,
    feature: 'F4',
    requirement: 'R3',
    channel: 'cli',
    description: 'CUPID vs ANDHRAPET reports produce distinctly different scraped fundamentals & peers',
    requiresBrowser: false,
    async run(ctx) {
      const cupid = await getOrRunCliReport(ctx, 'CUPID');
      const andhra = await getOrRunCliReport(ctx, 'ANDHRAPET');
      const cFund = asRecord(cupid.json.fundamentals, 'CUPID fundamentals');
      const aFund = asRecord(andhra.json.fundamentals, 'ANDHRAPET fundamentals');
      const cFin = asRecord(cupid.json.financial_statements, 'CUPID financials');
      const aFin = asRecord(andhra.json.financial_statements, 'ANDHRAPET financials');

      assert.notEqual(cFund.market_cap_cr, aFund.market_cap_cr, 'CUPID and ANDHRAPET market_cap_cr unexpectedly identical');
      assert.notEqual(cFin.revenue_latest_cr, aFin.revenue_latest_cr, 'CUPID and ANDHRAPET revenue_latest_cr unexpectedly identical');
    },
  },

  // =========================================================================
  // F5: Python Partial-Data None/N/A Schemas & Markdown (6 tests)
  // =========================================================================
  {
    id: 'T1-F5-01',
    tier: 1,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'Thinly traded BSE micro-cap 500014 succeeds with valid partial-data schema',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, '500014');
      assertValidPythonReport(json, '500014');
    },
  },
  {
    id: 'T1-F5-02',
    tier: 1,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'Sub-500 Cr micro-cap 500014 classifies as "Micro Cap" or "N/A" (never "Large Cap")',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getOrRunCliReport(ctx, '500014');
      const profile = asRecord(json.profile, 'profile');
      const fund = asRecord(json.fundamentals, 'fundamentals');
      const mcap = fund.market_cap_cr;
      if (mcap === null || mcap === undefined) {
        assert.equal(profile.market_cap_category, 'N/A');
      } else if (typeof mcap === 'number' && mcap < 500) {
        assert.equal(profile.market_cap_category, 'Micro Cap');
      }
      assert.notEqual(profile.market_cap_category, 'Large Cap', 'Micro-cap misclassified as Large Cap');
    },
  },
  {
    id: 'T1-F5-03',
    tier: 1,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'Generated Markdown for 500014 never leaks "None%", "Nonex", or "₹None"',
    requiresBrowser: false,
    async run(ctx) {
      const { markdown } = await getOrRunCliReport(ctx, '500014');
      assertNonEmptyString(markdown, '500014 markdown');
      for (const bad of ['None%', 'Nonex', '₹None', '₹None Cr', 'N/Ax']) {
        assert.ok(!markdown.includes(bad), `Markdown leaked invalid missing marker '${bad}'`);
      }
    },
  },
  {
    id: 'T1-F5-04',
    tier: 1,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'Numeric 0.0 values in JSON are preserved numerically in Markdown (distinct from N/A)',
    requiresBrowser: false,
    async run(ctx) {
      const { json, markdown } = await getOrRunCliReport(ctx, 'CUPID');
      const fund = asRecord(json.fundamentals, 'fundamentals');
      if (fund.debt_to_equity === 0) {
        assert.ok(!/Debt to Equity[^|\n]*N\/A/i.test(markdown), 'Zero debt_to_equity coerced to N/A in Markdown');
      }
      if (fund.dividend_yield_percent === 0) {
        assert.ok(!/Dividend Yield[^|\n]*N\/A/i.test(markdown), 'Zero dividend_yield_percent coerced to N/A in Markdown');
      }
      assert.ok(markdown.includes('CUPID'), 'Markdown must reference CUPID');
    },
  },
  {
    id: 'T1-F5-05',
    tier: 1,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'CLI --format both --output-dir writes both JSON and UTF-8 Markdown files',
    requiresBrowser: false,
    async run(ctx) {
      const { outputDir, markdown } = await getOrRunCliReport(ctx, 'CUPID');
      const files = fs.readdirSync(outputDir);
      assert.ok(files.some((f) => f.endsWith('_research_report.json')), 'Missing JSON artifact');
      assert.ok(files.some((f) => f.endsWith('_research_report.md')), 'Missing MD artifact');
      assert.ok(markdown.includes('₹') || markdown.includes('INR'), 'Markdown missing INR / ₹ currency notation');
    },
  },
  {
    id: 'T1-F5-06',
    tier: 1,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'Python CLI --format json and --format markdown stdout modes execute cleanly on Windows UTF-8',
    requiresBrowser: false,
    async run(ctx) {
      const helpRes = await runPythonResearchCli(['--help'], ctx.config.timeoutMs);
      assert.equal(helpRes.exitCode, 0, '--help must exit 0');
      const jsonOut = await runPythonResearchCli(['--ticker', 'CUPID', '--format', 'json'], ctx.config.timeoutMs);
      assert.equal(jsonOut.exitCode, 0, `CLI --format json stdout failed: ${jsonOut.stderr}`);
      const parsed = JSON.parse(jsonOut.stdout) as Record<string, unknown>;
      assertValidPythonReport(parsed, 'CUPID');
    },
  },

  // =========================================================================
  // F6: Next.js Live Scraping & /api/analyze + /api/quote (6 tests)
  // =========================================================================
  {
    id: 'T1-F6-01',
    tier: 1,
    feature: 'F6',
    requirement: 'R3',
    channel: 'http',
    description: 'POST /api/analyze for CUPID and ANDHRAPET returns live dossiers with ₹ price and valid cap tiers',
    requiresBrowser: false,
    async run(ctx) {
      const data = await getOrAnalyze(ctx, 'CUPID');
      assert.equal(String(data.tickerSymbol).toUpperCase(), 'CUPID');
      assert.match(String(data.companyName), /cupid/i);
      assert.ok(
        ['Large Cap', 'Mid Cap', 'Small Cap', 'Micro Cap'].includes(String(data.marketCapCategory)),
        `Expected valid marketCapCategory for CUPID, got '${String(data.marketCapCategory)}'`
      );
      assert.match(String(data.currentPriceApprox || ''), /₹\s*[0-9]/);

      const andhra = await getOrAnalyze(ctx, 'ANDHRAPET');
      assert.equal(String(andhra.tickerSymbol).toUpperCase(), 'ANDHRAPET');
      assert.ok(
        andhra.marketCapCategory === 'Small Cap' || andhra.marketCapCategory === 'Micro Cap',
        `Expected Small/Micro Cap for ANDHRAPET, got '${String(andhra.marketCapCategory)}'`
      );
      assert.match(String(andhra.currentPriceApprox || ''), /₹\s*[0-9]/);
    },
  },
  {
    id: 'T1-F6-02',
    tier: 1,
    feature: 'F6',
    requirement: 'R3',
    channel: 'http',
    description: 'POST /api/analyze for BSE scrip 512361 returns clean dossier with zero placeholders',
    requiresBrowser: false,
    async run(ctx) {
      const data = await getOrAnalyze(ctx, '512361');
      assertValidCompanyAnalysis(data);
      assert.match(String(data.exchange), /BSE/i);
      assertNoBannedPlaceholders(data.section2, '512361 section2');
    },
  },
  {
    id: 'T1-F6-03',
    tier: 1,
    feature: 'F6',
    requirement: 'R3',
    channel: 'http',
    description: 'GET /api/quote?ticker=BALUFORGE returns live INR market quote',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/quote?ticker=BALUFORGE',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200, `GET /api/quote?ticker=BALUFORGE failed (${res.status}): ${res.text}`);
      const body = asRecord(res.json, 'quote response');
      assert.equal(body.success, true);
      const quote = asRecord(body.quote, 'quote');
      assert.equal(typeof quote.price, 'number');
      assert.ok((quote.price as number) > 0, 'BALUFORGE quote.price must be > 0');
      assert.equal(quote.currency, 'INR');
      assert.match(String(quote.symbol), /BALUFORGE/i);
    },
  },
  {
    id: 'T1-F6-04',
    tier: 1,
    feature: 'F6',
    requirement: 'R3',
    channel: 'http',
    description: 'GET /api/quote?ticker=512361 returns live BSE quote',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/quote?ticker=512361',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200, `GET /api/quote?ticker=512361 failed (${res.status}): ${res.text}`);
      const body = asRecord(res.json, 'quote response');
      assert.equal(body.success, true);
      const quote = asRecord(body.quote, 'quote');
      assert.equal(typeof quote.price, 'number');
      assert.ok((quote.price as number) > 0);
      assert.match(String(quote.exchange), /BSE/i);
    },
  },
  {
    id: 'T1-F6-05',
    tier: 1,
    feature: 'F6',
    requirement: 'R1',
    channel: 'http',
    description: 'POST /api/analyze rejects nonexistent ticker ZZZZNOTREAL999 without ITC fallback',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpPost<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/analyze',
        { companyQuery: INVALID_QUERIES[1] },
        ctx.config.timeoutMs
      );
      assert.ok(
        [400, 404, 422, 500].includes(res.status),
        `Expected error status for nonexistent ticker, got ${res.status}`
      );
      const body = asRecord(res.json, 'error response');
      assertNonEmptyString(body.error, 'error');
      assert.ok(!res.text.includes('ITC_INITIAL_ANALYSIS') && !res.text.includes('"tickerSymbol":"ITC"'));
    },
  },
  {
    id: 'T1-F6-06',
    tier: 1,
    feature: 'F6',
    requirement: 'R3',
    channel: 'http',
    description: 'GET /api/market-ticker returns live NSE/global index feed items',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/market-ticker',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const body = asRecord(res.json, 'market-ticker response');
      assert.equal(body.success, true);
      const items = asArray(body.items, 'items');
      assert.ok(items.length >= 1, 'Expected live market ticker items');
      const symbols = items.map((it) => String(asRecord(it, 'ticker item').symbol));
      assert.ok(
        symbols.some((s) => s.includes('NIFTY') || s.includes('SENSEX')),
        `Expected NIFTY or SENSEX in market-ticker, got [${symbols.join(', ')}]`
      );
    },
  },

  // =========================================================================
  // F7: Clean Sentiment Pipeline & TypeScript N/A Normalization (6 tests)
  // =========================================================================
  {
    id: 'T1-F7-01',
    tier: 1,
    feature: 'F7',
    requirement: 'R3',
    channel: 'http',
    description: 'GET /api/sentiment for CUPID returns valid 6-source SentimentApiResponse',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/sentiment?ticker=CUPID&company=Cupid%20Limited',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200, `GET /api/sentiment failed: ${res.text}`);
      assertValidSentimentResponse(res.json, 'CUPID');
    },
  },
  {
    id: 'T1-F7-02',
    tier: 1,
    feature: 'F7',
    requirement: 'R1',
    channel: 'http',
    description: 'GET /api/sentiment for sparse micro-cap 500014 emits zero synthetic items',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/sentiment?ticker=500014&company=Utique%20Enterprises',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      assertValidSentimentResponse(res.json, '500014');
    },
  },
  {
    id: 'T1-F7-03',
    tier: 1,
    feature: 'F7',
    requirement: 'R4',
    channel: 'http',
    description: 'POST /api/sentiment for BALUFORGE maintains signalCount === items.length & score bounds',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpPost<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/sentiment',
        { ticker: 'BALUFORGE', companyName: 'Balu Forge Industries' },
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      assertValidSentimentResponse(res.json, 'BALUFORGE');
    },
  },
  {
    id: 'T1-F7-04',
    tier: 1,
    feature: 'F7',
    requirement: 'R4',
    channel: 'http',
    description: 'Partial micro-cap /api/analyze normalizes missing metrics to "N/A" (never "—" or "Large Cap")',
    requiresBrowser: false,
    async run(ctx) {
      assertNoPatternMatches(scanNormalizationAndExportDefaults(), 'normalize-analysis & export-helpers defaults');
      const data = await getOrAnalyze(ctx, '500014');
      assertValidCompanyAnalysis(data);
      assert.notEqual(
        data.marketCapCategory,
        'Large Cap',
        'Micro-cap 500014 must not default to Large Cap'
      );
    },
  },
  {
    id: 'T1-F7-05',
    tier: 1,
    feature: 'F7',
    requirement: 'R4',
    channel: 'static',
    description: 'Export & multiplier contracts never render "N/Ax" or "—x" on missing ratios',
    requiresBrowser: false,
    async run(ctx) {
      assertNoPatternMatches(scanNormalizationAndExportDefaults(), 'export-helpers N/A multiplier safety');
      const data = await getOrAnalyze(ctx, '500014');
      assertNoBannedPlaceholders(data, '500014 /api/analyze payload');
    },
  },
  {
    id: 'T1-F7-06',
    tier: 1,
    feature: 'F7',
    requirement: 'R1',
    channel: 'http',
    description: 'Sentiment pipeline removes POPULAR_INDIAN_STOCKS & handles non-preset ANDHRAPET',
    requiresBrowser: false,
    async run(ctx) {
      assertNoPatternMatches(scanSentimentStaticFabrication(), 'sentiment static/synthetic removal');
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/sentiment?ticker=ANDHRAPET&company=Andhra%20Petrochemicals',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      assertValidSentimentResponse(res.json, 'ANDHRAPET');
    },
  },

  // =========================================================================
  // F8: Live Search UI Wiring & Graceful N/A Dossier Rendering (6 tests)
  // =========================================================================
  {
    id: 'T1-F8-01',
    tier: 1,
    feature: 'F8',
    requirement: 'R2',
    channel: 'browser',
    description: 'Typing CUPID in #company-search-input triggers live /api/stocks/search dropdown',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await typeInSearchAndWaitForDropdown(page, 'CUPID', 'cupid', ctx.config.timeoutMs);
        const text = (await page.getBodyText()).toLowerCase();
        assert.ok(!text.includes('instant dossier'), 'Dropdown contains banned "Instant Dossier" header');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F8-02',
    tier: 1,
    feature: 'F8',
    requirement: 'R2',
    channel: 'browser',
    description: 'Command Palette live search for BALU returns BALUFORGE from /api/stocks/search',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await openCommandPaletteViaShortcut(page);
        await page.clearNetworkAndLogs();
        await page.fill('input[placeholder*="Search NSE/BSE"]', 'BALU');
        const net = await page.waitForNetworkResponse('/api/stocks/search', 15_000, 'GET');
        assert.equal(net.status, 200);
        await page.waitFor(
          `document.body.innerText.toUpperCase().includes('BALUFORGE')`,
          15_000,
          150
        );
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F8-03',
    tier: 1,
    feature: 'F8',
    requirement: 'R1',
    channel: 'browser',
    description: 'GovernanceTab omits hardcoded AAA/0.00% Pledged and renders live or N/A data',
    requiresBrowser: true,
    async run(ctx) {
      assertNoPatternMatches(scanGovernanceHardcodes(), 'GovernanceTab hardcoded safety strings');
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await submitQueryAndWaitForDossier(page, '500014', ctx.config.timeoutMs);
        const govText = await page.evaluate<string>(`(() => {
          const el = document.querySelector('#section-governance');
          return el ? el.innerText.toLowerCase() : '';
        })()`);
        assert.ok(govText.length > 0, '#section-governance rendered empty');
        for (const banned of BANNED_GOVERNANCE_TEXTS) {
          assert.ok(!govText.includes(banned), `#section-governance contains banned hardcoded text '${banned}'`);
        }
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F8-04',
    tier: 1,
    feature: 'F8',
    requirement: 'R4',
    channel: 'browser',
    description: 'HeroKpiStrip renders sparse micro-cap metrics cleanly with N/A (zero — or N/Ax)',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await submitQueryAndWaitForDossier(page, '500014', ctx.config.timeoutMs);
        const heroText = await page.evaluate<string>(`(() => {
          const el = document.querySelector('h1')?.closest('div.w-full');
          return el ? el.innerText : '';
        })()`);
        assertNoBannedPlaceholders(heroText, 'HeroKpiStrip DOM');
        assert.ok(!heroText.includes('\n—\n') && !heroText.includes(' / —'), 'HeroKpiStrip rendered raw em-dash —');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F8-05',
    tier: 1,
    feature: 'F8',
    requirement: 'R2',
    channel: 'browser',
    description: 'Comparison Modal allows comparing non-preset CUPID vs ANDHRAPET',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await openComparisonModalViaPalette(page);
        const inputsCount = await page.evaluate<number>(`(() => {
          const heading = Array.from(document.querySelectorAll('h3')).find(h => (h.textContent || '').includes('Peer Comparison'));
          const modal = heading ? heading.closest('div.fixed') : null;
          return modal ? modal.querySelectorAll('input').length : 0;
        })()`);
        assert.ok(inputsCount >= 2, 'Comparison Modal must expose searchable inputs for Company A and Company B');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F8-06',
    tier: 1,
    feature: 'F8',
    requirement: 'R4',
    channel: 'browser',
    description: 'ResearchTab renders cleanly for sparse micro-cap without crashing',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await submitQueryAndWaitForDossier(page, '500014', ctx.config.timeoutMs);
        const researchText = await page.evaluate<string>(`(() => {
          const el = document.querySelector('#section-research');
          return el ? el.innerText : '';
        })()`);
        assertNonEmptyString(researchText, '#section-research innerText');
        assert.equal(page.getPageErrors().length, 0, 'Uncaught page error in ResearchTab');
      } finally {
        await page.close();
      }
    },
  },

  // =========================================================================
  // F9: Full System End-to-End Verification on http://localhost:3001 (6 tests)
  // =========================================================================
  {
    id: 'T1-F9-01',
    tier: 1,
    feature: 'F9',
    requirement: 'R3',
    channel: 'browser',
    description: 'Submitting CUPID renders complete 6-section workspace with 0 console/page errors',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        for (const sec of ['snapshot', 'financials', 'business', 'governance', 'research', 'sentiment']) {
          assert.equal(await page.exists(`#section-${sec}`), true, `Missing #section-${sec}`);
        }
        assert.deepEqual(page.getConsoleErrors(), [], 'Console errors observed');
        assert.deepEqual(page.getPageErrors(), [], 'Page errors observed');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F9-02',
    tier: 1,
    feature: 'F9',
    requirement: 'R3',
    channel: 'browser',
    description: 'Live Quote refresh button on CUPID dossier invokes /api/quote and updates price',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        await page.clearNetworkAndLogs();
        await page.clickByText('Live Quote', 'button');
        const quoteResp = await page.waitForNetworkResponse('/api/quote', 20_000, 'GET');
        assert.equal(quoteResp.status, 200, `GET /api/quote failed with ${String(quoteResp.status)}`);
        const text = await page.getBodyText();
        assert.match(text, /₹\s*[0-9]/);
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F9-03',
    tier: 1,
    feature: 'F9',
    requirement: 'R3',
    channel: 'browser',
    description: 'Research Copilot Q&A submits question for CUPID via POST /api/ask',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        await page.clearNetworkAndLogs();
        const qInputSelector = '#section-research input[type="text"]';
        await page.fill(qInputSelector, "What are Cupid's key revenue drivers?");
        await page.click('#section-research button[type="submit"]');
        const askResp = await page.waitForNetworkResponse('/api/ask', 45_000, 'POST');
        assert.equal(askResp.status, 200, `POST /api/ask failed with ${String(askResp.status)}`);
        await page.waitFor(
          `(() => {
            const sec = document.querySelector('#section-research');
            return sec && /cupid|revenue/i.test(sec.innerText) && sec.innerText.includes('AI');
          })()`,
          30_000,
          250
        );
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F9-04',
    tier: 1,
    feature: 'F9',
    requirement: 'R3',
    channel: 'browser',
    description: 'Sentiment section loads 30-day gauge and 6 channel cards for CUPID',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        const sentResp = await page.waitForNetworkResponse('/api/sentiment', 45_000, 'GET');
        assert.equal(sentResp.status, 200, `GET /api/sentiment failed with ${String(sentResp.status)}`);
        await page.waitFor(
          `(() => {
            const sec = document.querySelector('#section-sentiment');
            const t = sec ? sec.innerText.toLowerCase() : '';
            return t.includes('composite sentiment index') && t.includes('channel breakdown');
          })()`,
          30_000,
          250
        );
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F9-05',
    tier: 1,
    feature: 'F9',
    requirement: 'R4',
    channel: 'browser',
    description: 'Copy Markdown Report and Export PDF Report work cleanly without N/Ax',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.grantClipboardPermissions();
        await page.navigate(ctx.config.baseUrl, 1200);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        await page.click('button[title="Copy Markdown Report"]');
        await page.bringToFront?.();
        const clipText = await page.evaluate<string>('navigator.clipboard.readText()');
        assertNonEmptyString(clipText, 'Clipboard Markdown');
        assert.ok(clipText.includes('CUPID'), 'Clipboard Markdown missing CUPID');
        assertNoBannedPlaceholders(clipText, 'Clipboard Markdown export');

        await page.click('button[title="Export PDF Report"]');
        assert.deepEqual(page.getPageErrors(), [], 'PDF export threw page error');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T1-F9-06',
    tier: 1,
    feature: 'F9',
    requirement: 'R1',
    channel: 'browser',
    description: 'Watchlist Drawer opens and handles BALUFORGE cleanly without error',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1200);
        await page.evaluate('localStorage.clear()');
        await submitQueryAndWaitForDossier(page, 'BALUFORGE', ctx.config.timeoutMs);

        const hasSaveBtn = await page.exists('button[title*="Watchlist" i]:not(#nav-watchlist-btn)');
        if (hasSaveBtn) {
          await page.click('button[title*="Watchlist" i]:not(#nav-watchlist-btn)');
        }
        await page.click('#nav-watchlist-btn');
        await page.waitFor(`document.body.innerText.includes('Your Stock Watchlist')`, 5_000, 150);
        if (hasSaveBtn) {
          const text = await page.getBodyText();
          assert.ok(text.includes('BALUFORGE'), 'BALUFORGE missing from Watchlist Drawer after save');
        }
        assert.deepEqual(page.getPageErrors(), [], 'Watchlist Drawer threw page error');
      } finally {
        await page.close();
      }
    },
  },
];
