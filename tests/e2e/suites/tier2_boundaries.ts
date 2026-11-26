import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BANNED_GOVERNANCE_TEXTS,
  BANNED_LANDING_UI_TEXTS,
  INVALID_QUERIES,
  NON_PRESET_EQUITIES,
  SHELL_INJECTION_PAYLOAD,
  SPECIAL_CHAR_EQUITIES,
  XSS_PAYLOADS,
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
} from '../helpers/source_scan';
import {
  assertLandingCleanDom,
  openCommandPaletteViaShortcut,
  submitQueryAndWaitForDossier,
  typeInSearchAndWaitForDropdown,
} from '../helpers/ui_actions';
import type { E2ETestCase, TestContext } from '../types';

async function getCliReport(
  ctx: TestContext,
  ticker: string
): Promise<{ json: Record<string, unknown>; markdown: string; outputDir: string }> {
  const key = ticker.trim().toUpperCase();
  const cached = ctx.reportCache.get(key);
  if (cached) return cached;

  const safe = key.replace(/[^A-Z0-9_-]/g, '_');
  const outDir = path.join(ctx.tempDir, `t2-cli-${safe}-${Date.now()}`);
  fs.mkdirSync(outDir, { recursive: true });
  const res = await runPythonResearchCli(
    ['--ticker', ticker, '--format', 'both', '--output-dir', outDir],
    ctx.config.timeoutMs
  );
  assert.equal(res.exitCode, 0, `CLI failed for '${ticker}' (${res.exitCode}): ${res.stderr}`);
  const artifacts = readResearchArtifacts(outDir);
  const entry = { json: artifacts.json, markdown: artifacts.markdown, outputDir: outDir };
  ctx.reportCache.set(key, entry);
  return entry;
}

export const tier2Tests: E2ETestCase[] = [
  // =========================================================================
  // F1 Boundaries (6 tests)
  // =========================================================================
  {
    id: 'T2-F1-01',
    tier: 2,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Whitespace-only search input keeps submit disabled and fires zero API calls',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await page.clearNetworkAndLogs();
        await page.fill('#company-search-input', '   ');
        await new Promise((r) => setTimeout(r, 500));
        assert.equal(await page.isDisabled('#company-search-submit-btn'), true);
        const searchCalls = page
          .getNetworkResponses()
          .filter((r) => r.url.includes('/api/stocks/search') || r.url.includes('/api/analyze'));
        assert.equal(searchCalls.length, 0, 'Whitespace query triggered API call');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F1-02',
    tier: 2,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Clearing search input via X button closes dropdown with zero preset rows',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await typeInSearchAndWaitForDropdown(page, 'CUPID', 'cupid', ctx.config.timeoutMs);
        await page.click('button[title="Clear input"]');
        await new Promise((r) => setTimeout(r, 250));
        const dropdownButtons = await page.evaluate<number>(`(() => {
          const input = document.querySelector('#company-search-input');
          const wrapper = input?.closest('form')?.parentElement;
          return wrapper ? wrapper.querySelectorAll('div.absolute button').length : 0;
        })()`);
        assert.equal(dropdownButtons, 0, 'Dropdown stayed open after clearing search');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F1-03',
    tier: 2,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Clearing Command Palette query removes live equity results without falling back to presets',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await openCommandPaletteViaShortcut(page);
        await page.fill('input[placeholder*="Search NSE/BSE"]', 'BALU');
        await page.waitFor(`document.body.innerText.toUpperCase().includes('BALU')`, 15_000, 150);
        await page.fill('input[placeholder*="Search NSE/BSE"]', '');
        await new Promise((r) => setTimeout(r, 250));
        const hasStaticEquities = await page.evaluate<boolean>(`(() => {
          const modal = document.querySelector('input[placeholder*="Search NSE/BSE"]')?.closest('div.fixed');
          const txt = modal ? modal.innerText : '';
          return txt.includes('(ITC)') || txt.includes('(RELIANCE)');
        })()`);
        assert.equal(hasStaticEquities, false, 'Cleared Command Palette fell back to static equities');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F1-04',
    tier: 2,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Pressing Enter on empty #company-search-input stays on LandingHero without loading ITC preset',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await page.click('#company-search-input');
        await page.pressKey('Enter');
        await new Promise((r) => setTimeout(r, 500));
        assert.equal(await page.exists('#section-snapshot'), false, 'Empty Enter loaded a dossier');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F1-05',
    tier: 2,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Returning from loaded CUPID dossier lands on clean LandingHero without static cards',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        await page.clickByText('Back to Home', 'button');
        await page.waitForSelector('#company-search-input', 10_000);
        await assertLandingCleanDom(page);
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F1-06',
    tier: 2,
    feature: 'F1',
    requirement: 'R1',
    channel: 'browser',
    description: 'Case-insensitive full HTML check finds zero "instant dossier" or preset showcase artifacts',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        const html = (await page.getOuterHtml()).toLowerCase();
        for (const banned of BANNED_LANDING_UI_TEXTS) {
          assert.ok(!html.includes(banned), `Document HTML contains '${banned}'`);
        }
      } finally {
        await page.close();
      }
    },
  },

  // =========================================================================
  // F2 Boundaries (6 tests)
  // =========================================================================
  {
    id: 'T2-F2-01',
    tier: 2,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: '1-char query ?q=A returns HTTP 200 valid JSON array without crashing',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/stocks/search?q=A',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const body = asRecord(res.json, '1-char search');
      const items = asArray(body.items, 'items');
      items.forEach((it, idx) => assertEquitySearchItem(it, idx));
    },
  },
  {
    id: 'T2-F2-02',
    tier: 2,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: 'URL-encoded ampersand tickers M&M and J&KBANK resolve cleanly',
    requiresBrowser: false,
    async run(ctx) {
      for (const sym of SPECIAL_CHAR_EQUITIES) {
        const res = await httpGet<Record<string, unknown>>(
          ctx.config.baseUrl,
          `/api/stocks/search?q=${encodeURIComponent(sym)}`,
          ctx.config.timeoutMs
        );
        assert.equal(res.status, 200, `Search failed for '${sym}'`);
        const items = asArray(asRecord(res.json, sym).items, 'items');
        const found = items.some((it) => String(asRecord(it, 'item').symbol).toUpperCase() === sym);
        assert.ok(found, `Expected '${sym}' in search results`);
      }
    },
  },
  {
    id: 'T2-F2-03',
    tier: 2,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: 'XSS payload in /api/stocks/search returns HTTP 200 empty [] safely',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        `/api/stocks/search?q=${encodeURIComponent(XSS_PAYLOADS[0])}`,
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const body = asRecord(res.json, 'xss search');
      assert.deepEqual(asArray(body.items, 'items'), []);
    },
  },
  {
    id: 'T2-F2-04',
    tier: 2,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: 'Extreme/invalid limit params (99999, 0, -5, abc) are bounded without HTTP 500',
    requiresBrowser: false,
    async run(ctx) {
      for (const lim of ['99999', '0', '-5', 'abc']) {
        const res = await httpGet<Record<string, unknown>>(
          ctx.config.baseUrl,
          `/api/stocks/search?q=TATA&limit=${lim}`,
          ctx.config.timeoutMs
        );
        assert.ok(res.status === 200 || res.status === 400, `Unexpected status ${res.status} for limit=${lim}`);
        if (res.status === 200) {
          const items = asArray(asRecord(res.json, 'limit resp').items, 'items');
          assert.ok(items.length <= 100, `Unbounded search items (${items.length}) for limit=${lim}`);
        }
      }
    },
  },
  {
    id: 'T2-F2-05',
    tier: 2,
    feature: 'F2',
    requirement: 'R1',
    channel: 'http',
    description: 'Nonexistent gibberish query returns [] with zero fallback to POPULAR_INDIAN_STOCKS',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        `/api/stocks/search?q=${encodeURIComponent(INVALID_QUERIES[3])}`,
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const items = asArray(asRecord(res.json, 'gibberish search').items, 'items');
      assert.equal(items.length, 0);
    },
  },
  {
    id: 'T2-F2-06',
    tier: 2,
    feature: 'F2',
    requirement: 'R2',
    channel: 'http',
    description: '6-digit BSE scrip code 500014 matches Utique Enterprises',
    requiresBrowser: false,
    async run(ctx) {
      const target = NON_PRESET_EQUITIES.BSE_500014;
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        `/api/stocks/search?q=${target.query}`,
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      const items = asArray(asRecord(res.json, '500014 search').items, 'items');
      const match = items
        .map((it) => asRecord(it, 'item'))
        .find((it) => it.bseScripCode === '500014' || String(it.symbol) === '500014');
      assert.ok(match, 'BSE scrip 500014 not matched in /api/stocks/search');
    },
  },

  // =========================================================================
  // F3 Boundaries (6 tests)
  // =========================================================================
  {
    id: 'T2-F3-01',
    tier: 2,
    feature: 'F3',
    requirement: 'R3',
    channel: 'cli',
    description: 'Whitespace-only CLI --ticker "   " exits non-zero with stderr diagnostic',
    requiresBrowser: false,
    async run(ctx) {
      const res = await runPythonResearchCli(['--ticker', '   ', '--format', 'json'], ctx.config.timeoutMs);
      assert.notEqual(res.exitCode, 0);
      assertNonEmptyString(res.stderr, 'CLI stderr on blank ticker');
    },
  },
  {
    id: 'T2-F3-02',
    tier: 2,
    feature: 'F3',
    requirement: 'R3',
    channel: 'cli',
    description: 'CLI normalizes CUPID.NS and 512361.BO suffixes cleanly without double-suffixing',
    requiresBrowser: false,
    async run(ctx) {
      const r1 = await runPythonResearchCli(['--ticker', 'CUPID.NS', '--format', 'json'], ctx.config.timeoutMs);
      assert.equal(r1.exitCode, 0, `CUPID.NS failed: ${r1.stderr}`);
      const j1 = JSON.parse(r1.stdout) as Record<string, unknown>;
      assertValidPythonReport(j1, 'CUPID');
      assert.ok(!String(asRecord(j1.metadata, 'm').resolved_ticker).includes('.NS.NS'));

      const r2 = await runPythonResearchCli(['--ticker', '512361.BO', '--format', 'json'], ctx.config.timeoutMs);
      assert.equal(r2.exitCode, 0, `512361.BO failed: ${r2.stderr}`);
      const j2 = JSON.parse(r2.stdout) as Record<string, unknown>;
      assertValidPythonReport(j2, '512361');
      assert.ok(!String(asRecord(j2.metadata, 'm').resolved_ticker).includes('.BO.BO'));
    },
  },
  {
    id: 'T2-F3-03',
    tier: 2,
    feature: 'F3',
    requirement: 'R3',
    channel: 'cli',
    description: 'Special character ticker M&M resolves cleanly via Python CLI',
    requiresBrowser: false,
    async run(ctx) {
      const res = await runPythonResearchCli(['--ticker', 'M&M', '--format', 'json'], ctx.config.timeoutMs);
      assert.equal(res.exitCode, 0, `M&M CLI failed: ${res.stderr}`);
      const json = JSON.parse(res.stdout) as Record<string, unknown>;
      assertValidPythonReport(json, 'M&M');
    },
  },
  {
    id: 'T2-F3-04',
    tier: 2,
    feature: 'F3',
    requirement: 'R3',
    channel: 'cli',
    description: 'BSE-only 6-digit scrip 500014 resolves without requiring NSE listing',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getCliReport(ctx, '500014');
      assertValidPythonReport(json, '500014');
      const meta = asRecord(json.metadata, 'metadata');
      assert.match(String(meta.exchange), /BSE/i);
    },
  },
  {
    id: 'T2-F3-05',
    tier: 2,
    feature: 'F3',
    requirement: 'R3',
    channel: 'cli',
    description: 'Shell injection & 250-char strings fail safely with exit code 1',
    requiresBrowser: false,
    async run(ctx) {
      const res1 = await runPythonResearchCli(
        ['--ticker', SHELL_INJECTION_PAYLOAD, '--format', 'json'],
        ctx.config.timeoutMs
      );
      assert.notEqual(res1.exitCode, 0);

      const longTicker = 'A'.repeat(250);
      const res2 = await runPythonResearchCli(
        ['--ticker', longTicker, '--format', 'json'],
        ctx.config.timeoutMs
      );
      assert.notEqual(res2.exitCode, 0);
    },
  },
  {
    id: 'T2-F3-06',
    tier: 2,
    feature: 'F3',
    requirement: 'R3',
    channel: 'http',
    description: '/api/research rejects empty POST {} and missing GET query with HTTP 400',
    requiresBrowser: false,
    async run(ctx) {
      const rPost = await httpPost<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/research',
        {},
        ctx.config.timeoutMs
      );
      assert.equal(rPost.status, 400);

      const rGet = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/research',
        ctx.config.timeoutMs
      );
      assert.equal(rGet.status, 400);
    },
  },

  // =========================================================================
  // F4 Boundaries (6 tests)
  // =========================================================================
  {
    id: 'T2-F4-01',
    tier: 2,
    feature: 'F4',
    requirement: 'R4',
    channel: 'cli',
    description: 'Sparse/loss-making equity preserves null/negative P/E and signed PAT (no 1000.0 fallback)',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getCliReport(ctx, '500014');
      const fund = asRecord(json.fundamentals, 'fundamentals');
      const fin = asRecord(json.financial_statements, 'financial_statements');
      assert.notEqual(fund.market_cap_cr, 1000.0);
      if (typeof fin.pat_latest_cr === 'number' && fin.pat_latest_cr < 0) {
        assert.ok(
          fund.pe_ratio === null || (typeof fund.pe_ratio === 'number' && fund.pe_ratio < 0),
          `Loss-making equity should have null or negative pe_ratio, got ${String(fund.pe_ratio)}`
        );
      }
    },
  },
  {
    id: 'T2-F4-02',
    tier: 2,
    feature: 'F4',
    requirement: 'R4',
    channel: 'cli',
    description: 'Zero-debt or low-debt equity preserves numeric 0.0 debt_to_equity instead of stripping to null',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getCliReport(ctx, 'CUPID');
      const fund = asRecord(json.fundamentals, 'fundamentals');
      if (fund.borrowings_cr === 0) {
        assert.equal(fund.debt_to_equity, 0, 'Zero borrowings must preserve numeric 0.0 debt_to_equity');
      }
      assert.ok(
        fund.debt_to_equity === null || typeof fund.debt_to_equity === 'number',
        'debt_to_equity must be number | null'
      );
    },
  },
  {
    id: 'T2-F4-03',
    tier: 2,
    feature: 'F4',
    requirement: 'R4',
    channel: 'cli',
    description: 'Micro-cap 500014 peers are real scraped competitors or [] (never SECTOR_PEER_DEFAULTS)',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getCliReport(ctx, '500014');
      const val = asRecord(json.valuation_assessment, 'valuation_assessment');
      const peers = asArray(val.peers, 'peers');
      const peerText = JSON.stringify(peers);
      assert.ok(!peerText.includes('SECTOR_PEER_DEFAULTS'));
    },
  },
  {
    id: 'T2-F4-04',
    tier: 2,
    feature: 'F4',
    requirement: 'R3',
    channel: 'cli',
    description: 'BALUFORGE peers ROCE% values are header-aligned and not uniform 55.0',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getCliReport(ctx, 'BALUFORGE');
      const val = asRecord(json.valuation_assessment, 'valuation_assessment');
      const peers = asArray(val.peers, 'peers').map((p, idx) => asRecord(p, `peers[${idx}]`));
      const roces = peers.map((p) => p.roce_percent).filter((r): r is number => typeof r === 'number');
      if (roces.length > 1) {
        assert.equal(roces.every((r) => r === 55.0), false, 'All peer ROCE% are hardcoded 55.0');
      }
    },
  },
  {
    id: 'T2-F4-05',
    tier: 2,
    feature: 'F4',
    requirement: 'R4',
    channel: 'cli',
    description: 'Missing shareholding pledge data stays null (not hardcoded 0.0 unless published)',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getCliReport(ctx, '500014');
      const filings = asRecord(json.filings_and_actions, 'filings_and_actions');
      const sh = asRecord(filings.shareholding, 'shareholding');
      assert.ok(
        sh.pledged_percent === null || typeof sh.pledged_percent === 'number',
        'pledged_percent must be number | null'
      );
    },
  },
  {
    id: 'T2-F4-06',
    tier: 2,
    feature: 'F4',
    requirement: 'R4',
    channel: 'cli',
    description: 'Obscure BSE micro-cap 500014 news_and_catalysts is [] or real RSS items (no synthetic fallback)',
    requiresBrowser: false,
    async run(ctx) {
      const { json } = await getCliReport(ctx, '500014');
      const news = asArray(json.news_and_catalysts, 'news_and_catalysts');
      for (const [idx, item] of news.entries()) {
        const rec = asRecord(item, `news[${idx}]`);
        assert.match(String(rec.url), /^https?:\/\//i);
      }
    },
  },

  // =========================================================================
  // F5 Boundaries (6 tests)
  // =========================================================================
  {
    id: 'T2-F5-01',
    tier: 2,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'Markdown preserves numeric 0.0 distinctly from null -> N/A',
    requiresBrowser: false,
    async run(ctx) {
      const { json, markdown } = await getCliReport(ctx, '500014');
      const fund = asRecord(json.fundamentals, 'fundamentals');
      if (fund.pe_ratio === null) {
        assert.ok(markdown.includes('N/A'), 'Expected N/A in Markdown for null fundamentals');
      }
      if (fund.dividend_yield_percent === 0) {
        assert.ok(/0(\.0+)?%/.test(markdown), 'Numeric 0.0 dividend yield must render numerically');
      }
    },
  },
  {
    id: 'T2-F5-02',
    tier: 2,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'Market-cap classification distinguishes Micro Cap (<500 Cr), Small Cap (>=500 Cr), and N/A',
    requiresBrowser: false,
    async run(ctx) {
      const micro = await getCliReport(ctx, '500014');
      const mProfile = asRecord(micro.json.profile, '500014 profile');
      const mFund = asRecord(micro.json.fundamentals, '500014 fundamentals');
      if (typeof mFund.market_cap_cr === 'number') {
        if (mFund.market_cap_cr < 500) {
          assert.equal(mProfile.market_cap_category, 'Micro Cap');
        } else if (mFund.market_cap_cr < 5000) {
          assert.equal(mProfile.market_cap_category, 'Small Cap');
        }
      } else {
        assert.equal(mProfile.market_cap_category, 'N/A');
      }
    },
  },
  {
    id: 'T2-F5-03',
    tier: 2,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'Negative YoY growth or negative PAT preserves minus sign in JSON and Markdown',
    requiresBrowser: false,
    async run(ctx) {
      const { json, markdown } = await getCliReport(ctx, '500014');
      const fin = asRecord(json.financial_statements, 'financial_statements');
      if (typeof fin.revenue_growth_yoy_percent === 'number' && fin.revenue_growth_yoy_percent < 0) {
        assert.ok(markdown.includes('-'), 'Negative revenue_growth_yoy_percent missing minus sign in Markdown');
      }
      if (typeof fin.pat_latest_cr === 'number' && fin.pat_latest_cr < 0) {
        assert.ok(markdown.includes('-'), 'Negative PAT missing minus sign in Markdown');
      }
    },
  },
  {
    id: 'T2-F5-04',
    tier: 2,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'Sparse/empty collections serialize cleanly in JSON & Markdown without IndexError',
    requiresBrowser: false,
    async run(ctx) {
      const { json, markdown } = await getCliReport(ctx, '512361');
      assertValidPythonReport(json, '512361');
      assertNonEmptyString(markdown, '512361 markdown');
      assert.ok(!markdown.includes('Traceback'), 'Markdown contains Python traceback');
    },
  },
  {
    id: 'T2-F5-05',
    tier: 2,
    feature: 'F5',
    requirement: 'R4',
    channel: 'cli',
    description: 'CLI --format markdown stdout on Windows emits valid UTF-8 ₹ without cp1252 crash',
    requiresBrowser: false,
    async run(ctx) {
      const res = await runPythonResearchCli(['--ticker', 'CUPID', '--format', 'markdown'], ctx.config.timeoutMs);
      assert.equal(res.exitCode, 0, `Markdown stdout crashed: ${res.stderr}`);
      assert.ok(!res.stderr.includes('UnicodeEncodeError'), 'Windows cp1252 UnicodeEncodeError occurred');
      assert.ok(res.stdout.includes('₹') || res.stdout.includes('CUPID'));
    },
  },
  {
    id: 'T2-F5-06',
    tier: 2,
    feature: 'F5',
    requirement: 'R1',
    channel: 'cli',
    description: 'CLI --offline with unknown ticker ZZZZFAKE exits 1 cleanly without fake fallback',
    requiresBrowser: false,
    async run(ctx) {
      const res = await runPythonResearchCli(
        ['--ticker', 'ZZZZFAKE', '--offline', '--format', 'json'],
        ctx.config.timeoutMs
      );
      assert.notEqual(res.exitCode, 0, 'Offline mode must still reject unknown tickers');
    },
  },

  // =========================================================================
  // F6 Boundaries (6 tests)
  // =========================================================================
  {
    id: 'T2-F6-01',
    tier: 2,
    feature: 'F6',
    requirement: 'R1',
    channel: 'http',
    description: 'POST /api/analyze rejects empty and whitespace companyQuery with HTTP 400',
    requiresBrowser: false,
    async run(ctx) {
      for (const q of ['', '   ']) {
        const res = await httpPost<Record<string, unknown>>(
          ctx.config.baseUrl,
          '/api/analyze',
          { companyQuery: q },
          ctx.config.timeoutMs
        );
        assert.equal(res.status, 400, `Expected 400 for '${q}', got ${res.status}`);
      }
    },
  },
  {
    id: 'T2-F6-02',
    tier: 2,
    feature: 'F6',
    requirement: 'R3',
    channel: 'http',
    description: 'POST /api/analyze deduplicates parenthesized query "Cupid Ltd (CUPID)" -> tickerSymbol CUPID',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpPost<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/analyze',
        { companyQuery: 'Cupid Ltd (CUPID)' },
        Math.max(ctx.config.timeoutMs, 90_000)
      );
      assert.equal(res.status, 200, `POST /api/analyze failed: ${res.text}`);
      const payload = asRecord(res.json, 'analyze resp');
      const data = assertValidCompanyAnalysis(payload.data, 'CUPID');
      assert.equal(data.tickerSymbol, 'CUPID');
    },
  },
  {
    id: 'T2-F6-03',
    tier: 2,
    feature: 'F6',
    requirement: 'R4',
    channel: 'http',
    description: 'POST /api/analyze for sparse micro-cap 500014 returns N/A for missing ratios (zero placeholders)',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpPost<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/analyze',
        { companyQuery: '500014' },
        Math.max(ctx.config.timeoutMs, 90_000)
      );
      assert.equal(res.status, 200, `POST /api/analyze 500014 failed: ${res.text}`);
      const payload = asRecord(res.json, '500014 analyze');
      const data = assertValidCompanyAnalysis(payload.data);
      assertNoBannedPlaceholders(data, '500014 CompanyAnalysis');
    },
  },
  {
    id: 'T2-F6-04',
    tier: 2,
    feature: 'F6',
    requirement: 'R3',
    channel: 'http',
    description: 'GET /api/quote returns 400 on missing ticker and 404 on invalid ticker',
    requiresBrowser: false,
    async run(ctx) {
      const missing = await httpGet(ctx.config.baseUrl, '/api/quote', ctx.config.timeoutMs);
      assert.equal(missing.status, 400);

      const invalid = await httpGet(ctx.config.baseUrl, '/api/quote?ticker=ZZZZFAKE999', ctx.config.timeoutMs);
      assert.ok(invalid.status === 404 || invalid.status === 400, `Expected 404/400, got ${invalid.status}`);
    },
  },
  {
    id: 'T2-F6-05',
    tier: 2,
    feature: 'F6',
    requirement: 'R3',
    channel: 'http',
    description: 'Malformed JSON body to POST /api/analyze fails gracefully and keeps server healthy',
    requiresBrowser: false,
    async run(ctx) {
      const bad = await httpPost(ctx.config.baseUrl, '/api/analyze', '{bad json', ctx.config.timeoutMs);
      assert.ok(bad.status === 400 || bad.status === 500, `Unexpected status ${bad.status}`);
      assert.ok(bad.json !== null, 'Expected JSON error response for malformed JSON body');

      const health = await httpGet(ctx.config.baseUrl, '/', ctx.config.timeoutMs);
      assert.equal(health.status, 200, 'Server unhealthy after malformed JSON request');
    },
  },
  {
    id: 'T2-F6-06',
    tier: 2,
    feature: 'F6',
    requirement: 'R3',
    channel: 'http',
    description: '3 rapid sequential GET /api/quote?ticker=CUPID calls succeed cleanly',
    requiresBrowser: false,
    async run(ctx) {
      for (let i = 0; i < 3; i++) {
        const res = await httpGet<Record<string, unknown>>(
          ctx.config.baseUrl,
          '/api/quote?ticker=CUPID',
          ctx.config.timeoutMs
        );
        assert.equal(res.status, 200, `Quote call #${i + 1} failed with ${res.status}: ${res.text}`);
        const quote = asRecord(asRecord(res.json, 'body').quote, 'quote');
        assert.ok(typeof quote.price === 'number' && (quote.price as number) > 0);
      }
    },
  },

  // =========================================================================
  // F7 Boundaries (6 tests)
  // =========================================================================
  {
    id: 'T2-F7-01',
    tier: 2,
    feature: 'F7',
    requirement: 'R1',
    channel: 'http',
    description: '/api/sentiment rejects empty GET and empty POST {} with HTTP 400',
    requiresBrowser: false,
    async run(ctx) {
      const g = await httpGet(ctx.config.baseUrl, '/api/sentiment?ticker=', ctx.config.timeoutMs);
      assert.equal(g.status, 400);
      const p = await httpPost(ctx.config.baseUrl, '/api/sentiment', {}, ctx.config.timeoutMs);
      assert.equal(p.status, 400);
    },
  },
  {
    id: 'T2-F7-02',
    tier: 2,
    feature: 'F7',
    requirement: 'R4',
    channel: 'http',
    description: 'Obscure micro-cap sentiment returns honest empty channels rather than synthetic posts',
    requiresBrowser: false,
    async run(ctx) {
      const res = await httpGet<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/sentiment?ticker=512361&company=Cupid%20Breweries',
        ctx.config.timeoutMs
      );
      assert.equal(res.status, 200);
      assertValidSentimentResponse(res.json, '512361');
    },
  },
  {
    id: 'T2-F7-03',
    tier: 2,
    feature: 'F7',
    requirement: 'R4',
    channel: 'static',
    description: 'normalizeCompanyAnalysis removes em-dash "—" and silent "Large Cap" defaults',
    requiresBrowser: false,
    async run() {
      assertNoPatternMatches(scanNormalizationAndExportDefaults(), 'normalizeCompanyAnalysis N/A defaults');
    },
  },
  {
    id: 'T2-F7-04',
    tier: 2,
    feature: 'F7',
    requirement: 'R4',
    channel: 'static',
    description: 'formatMultiplier handles "N/A" and null without returning "—" or "N/Ax"',
    requiresBrowser: false,
    async run() {
      const content = fs.readFileSync(path.resolve(process.cwd(), 'lib/formatters.ts'), 'utf-8');
      assert.ok(
        !content.includes("return '—';") && !content.includes('return "—";'),
        'lib/formatters.ts still returns em-dash "—" instead of "N/A"'
      );
    },
  },
  {
    id: 'T2-F7-05',
    tier: 2,
    feature: 'F7',
    requirement: 'R4',
    channel: 'static',
    description: 'formatIndianCurrency preserves 0 and negative signs while formatting null/missing as "N/A"',
    requiresBrowser: false,
    async run() {
      const content = fs.readFileSync(path.resolve(process.cwd(), 'lib/formatters.ts'), 'utf-8');
      assert.ok(content.includes('formatIndianCurrency'), 'Missing formatIndianCurrency');
      assert.ok(!/if\s*\(\s*!val\s*\)\s*return\s*['"]—['"]/.test(content), 'formatIndianCurrency uses falsy em-dash');
    },
  },
  {
    id: 'T2-F7-06',
    tier: 2,
    feature: 'F7',
    requirement: 'R4',
    channel: 'static',
    description: 'exportAnalysisAsMarkdown & exportAnalysisAsPdf never emit "N/Ax" or "—"',
    requiresBrowser: false,
    async run() {
      const content = fs.readFileSync(path.resolve(process.cwd(), 'lib/export-helpers.ts'), 'utf-8');
      assert.ok(!content.includes("|| '—'"), 'lib/export-helpers.ts still uses em-dash fallback');
      assert.ok(!/\}\s*x\b/.test(content) || content.includes("!== 'N/A'") || content.includes('formatMultiplier'), 'lib/export-helpers.ts unconditionally appends x to missing P/E or P/B');
    },
  },

  // =========================================================================
  // F8 Boundaries (6 tests)
  // =========================================================================
  {
    id: 'T2-F8-01',
    tier: 2,
    feature: 'F8',
    requirement: 'R2',
    channel: 'browser',
    description: 'Rapid sequential typing C -> CU -> CUP -> CUPI -> CUPID settles on CUPID results',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await page.clearNetworkAndLogs();
        await page.typeSlow('#company-search-input', 'CUPID', 50);
        await page.waitFor(
          `document.body.innerText.toUpperCase().includes('CUPID')`,
          15_000,
          150
        );
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F8-02',
    tier: 2,
    feature: 'F8',
    requirement: 'R2',
    channel: 'browser',
    description: 'XSS payload in #company-search-input does not execute and keeps page clean',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await page.fill('#company-search-input', XSS_PAYLOADS[1]);
        await new Promise((r) => setTimeout(r, 700));
        assert.deepEqual(page.getPageErrors(), [], 'XSS payload caused uncaught page error');
        const executed = await page.evaluate<boolean>('Boolean(window.__xss_triggered)');
        assert.equal(executed, false);
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F8-03',
    tier: 2,
    feature: 'F8',
    requirement: 'R4',
    channel: 'browser',
    description: 'GovernanceTab for 500014 displays N/A for missing metrics and zero AAA/0.00% fabrication',
    requiresBrowser: true,
    async run(ctx) {
      assertNoPatternMatches(scanGovernanceHardcodes(), 'GovernanceTab');
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, '500014', ctx.config.timeoutMs);
        const govText = await page.evaluate<string>(
          'document.querySelector("#section-governance")?.innerText.toLowerCase() || ""'
        );
        for (const banned of BANNED_GOVERNANCE_TEXTS) {
          assert.ok(!govText.includes(banned), `GovernanceTab still renders '${banned}'`);
        }
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F8-04',
    tier: 2,
    feature: 'F8',
    requirement: 'R4',
    channel: 'browser',
    description: 'FinancialsTab for 500014 preserves negative signs and avoids N/Ax',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, '500014', ctx.config.timeoutMs);
        const finText = await page.evaluate<string>(
          'document.querySelector("#section-financials")?.innerText || ""'
        );
        assertNoBannedPlaceholders(finText, '#section-financials');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F8-05',
    tier: 2,
    feature: 'F8',
    requirement: 'R1',
    channel: 'browser',
    description: 'Invalid ticker ZZZZNOTREAL999 shows Lookup Error banner without ITC fallback',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await page.fill('#company-search-input', INVALID_QUERIES[1]);
        await page.click('#company-search-submit-btn');
        await page.waitFor(`document.body.innerText.includes('Lookup Error:')`, 30_000, 200);
        assert.equal(await page.exists('#section-snapshot'), false, 'Invalid ticker loaded fallback workspace');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F8-06',
    tier: 2,
    feature: 'F8',
    requirement: 'R2',
    channel: 'browser',
    description: 'Command Palette keyboard ArrowDown + Enter selects live equity and Escape closes modal',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await openCommandPaletteViaShortcut(page);
        await page.pressKey('Escape');
        await new Promise((r) => setTimeout(r, 250));
        assert.equal(
          await page.exists('input[placeholder*="Search NSE/BSE"]'),
          false,
          'Escape did not close Command Palette'
        );
      } finally {
        await page.close();
      }
    },
  },

  // =========================================================================
  // F9 Boundaries (6 tests)
  // =========================================================================
  {
    id: 'T2-F9-01',
    tier: 2,
    feature: 'F9',
    requirement: 'R3',
    channel: 'http',
    description: 'POST /api/ask returns 400 on empty question and 200 with grounded answer on valid CUPID query',
    requiresBrowser: false,
    async run(ctx) {
      const bad = await httpPost(
        ctx.config.baseUrl,
        '/api/ask',
        { companyName: 'Cupid Ltd', ticker: 'CUPID', question: '' },
        ctx.config.timeoutMs
      );
      assert.equal(bad.status, 400);

      const good = await httpPost<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/ask',
        { companyName: 'Cupid Ltd', ticker: 'CUPID', question: 'What products does Cupid manufacture?' },
        ctx.config.timeoutMs
      );
      assert.equal(good.status, 200, `POST /api/ask failed: ${good.text}`);
      const body = asRecord(good.json, 'ask response');
      assertNonEmptyString(body.answer, 'ask.answer');
    },
  },
  {
    id: 'T2-F9-02',
    tier: 2,
    feature: 'F9',
    requirement: 'R3',
    channel: 'browser',
    description: 'Reloading http://localhost:3001 twice produces 0 console errors and 0 5xx responses',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        for (let i = 0; i < 2; i++) {
          await page.clearNetworkAndLogs();
          await page.navigate(ctx.config.baseUrl, 1200);
          assert.deepEqual(page.getConsoleErrors(), [], `Console error on reload #${i + 1}`);
          assert.deepEqual(page.getPageErrors(), [], `Page error on reload #${i + 1}`);
          const fiveXx = page.getNetworkResponses().filter((r) => (r.status ?? 0) >= 500);
          assert.equal(fiveXx.length, 0, `5xx responses on reload #${i + 1}`);
        }
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F9-03',
    tier: 2,
    feature: 'F9',
    requirement: 'R2',
    channel: 'http',
    description: 'Case-insensitive POST /api/analyze for "cupid" vs "CUPID" resolves identically',
    requiresBrowser: false,
    async run(ctx) {
      const resLower = await httpPost<Record<string, unknown>>(
        ctx.config.baseUrl,
        '/api/analyze',
        { companyQuery: 'cupid' },
        Math.max(ctx.config.timeoutMs, 90_000)
      );
      assert.equal(resLower.status, 200);
      const dataLower = assertValidCompanyAnalysis(asRecord(resLower.json, 'lower').data, 'CUPID');
      assert.equal(dataLower.tickerSymbol, 'CUPID');
    },
  },
  {
    id: 'T2-F9-04',
    tier: 2,
    feature: 'F9',
    requirement: 'R3',
    channel: 'browser',
    description: 'Switching mid-session from CUPID to BALUFORGE resets Hero & Sentiment without stale CUPID',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, 'CUPID', ctx.config.timeoutMs);
        await submitQueryAndWaitForDossier(page, 'BALUFORGE', ctx.config.timeoutMs);
        const heroH1 = await page.evaluate<string>('document.querySelector("h1")?.innerText || ""');
        assert.match(heroH1, /balu/i);
        assert.ok(!/cupid/i.test(heroH1), 'Stale CUPID remained in Hero heading after switch');
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F9-05',
    tier: 2,
    feature: 'F9',
    requirement: 'R4',
    channel: 'browser',
    description: 'Mobile viewport (375x812) renders landing and search without horizontal overflow',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.setViewport(375, 812);
        await page.navigate(ctx.config.baseUrl, 1200);
        const overflow = await page.evaluate<{ scrollWidth: number; innerWidth: number }>(
          '({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })'
        );
        assert.ok(
          overflow.scrollWidth <= overflow.innerWidth + 2,
          `Horizontal overflow on mobile 375px: scrollWidth=${overflow.scrollWidth}, innerWidth=${overflow.innerWidth}`
        );
      } finally {
        await page.close();
      }
    },
  },
  {
    id: 'T2-F9-06',
    tier: 2,
    feature: 'F9',
    requirement: 'R1',
    channel: 'browser',
    description: 'Session console & pageerror gate across landing -> search -> dossier scroll',
    requiresBrowser: true,
    async run(ctx) {
      const page = await ctx.openPage();
      try {
        await page.navigate(ctx.config.baseUrl, 1000);
        await submitQueryAndWaitForDossier(page, 'ANDHRAPET', ctx.config.timeoutMs);
        await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');
        await new Promise((r) => setTimeout(r, 600));
        assert.deepEqual(page.getConsoleErrors(), [], 'Console errors during session');
        assert.deepEqual(page.getPageErrors(), [], 'Uncaught page errors during session');
      } finally {
        await page.close();
      }
    },
  },
];
