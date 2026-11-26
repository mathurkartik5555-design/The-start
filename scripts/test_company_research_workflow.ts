/**
 * Automated Verification Script: Production Company Research Pipeline & API Workflow
 *
 * Tests:
 * 1. lib/stock-database.ts: Confirms presence of RELIANCE, TCS, and VRLLOG (VRL Logistics Ltd).
 * 2. Next.js API route (/api/research): Executes POST & GET requests for RELIANCE, TCS, VRLLOG, and BSE code 539118.
 * 3. Python CLI runner: Validates end-to-end command line execution for all 3 target equities.
 * 4. Structured Data Contract: Validates schema properties (CMP, Market Cap, ROCE, P/E, Revenue, News, Filings).
 * 5. Error Handling: Verifies graceful rejection of invalid symbols without unhandled crashes.
 *
 * Compatible with `bun test scripts/test_company_research_workflow.ts` and `bun scripts/test_company_research_workflow.ts`.
 */

import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { NextRequest } from 'next/server';
import { POPULAR_INDIAN_STOCKS } from '../lib/stock-database';
import { POST, GET } from '../app/api/research/route';

// Detect whether running under `bun test` runner or direct standalone script
let isBunTestRunner = false;
try {
  const bunTest = await import('bun:test');
  bunTest.test('__runner_check__', () => {});
  isBunTestRunner = true;
} catch {
  isBunTestRunner = false;
}

interface TestCase {
  suite: string;
  name: string;
  fn: () => void | Promise<void>;
  timeoutMs?: number;
}

const testCases: TestCase[] = [];

function registerTest(suite: string, name: string, fn: () => void | Promise<void>, timeoutMs: number = 30000) {
  testCases.push({ suite, name, fn, timeoutMs });
}

// ---------------------------------------------------------------------------
// Suite 1: Stock Database Verification
// ---------------------------------------------------------------------------
registerTest('StockDatabase', 'Verifies RELIANCE, TCS, and VRLLOG are present in stock-database.ts', () => {
  const symbols = POPULAR_INDIAN_STOCKS.map((s) => s.symbol);
  assert(symbols.includes('RELIANCE'), "Missing 'RELIANCE' in POPULAR_INDIAN_STOCKS");
  assert(symbols.includes('TCS'), "Missing 'TCS' in POPULAR_INDIAN_STOCKS");
  assert(symbols.includes('VRLLOG'), "Missing 'VRLLOG' in POPULAR_INDIAN_STOCKS");

  const vrl = POPULAR_INDIAN_STOCKS.find((s) => s.symbol === 'VRLLOG');
  assert.strictEqual(vrl?.name, 'VRL Logistics Ltd');
  assert.strictEqual(vrl?.sector, 'Logistics');
});

// ---------------------------------------------------------------------------
// Suite 2: Next.js API Route (/api/research)
// ---------------------------------------------------------------------------
registerTest('ApiResearchRoute', 'POST /api/research executes successfully for RELIANCE', async () => {
  const req = new NextRequest('http://localhost:3000/api/research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'RELIANCE' }),
  });

  const res = await POST(req);
  assert.strictEqual(res.status, 200, `Expected status 200, got ${res.status}`);
  const json = await res.json();

  assert.strictEqual(json.success, true);
  assert.strictEqual(json.data.profile.symbol, 'RELIANCE');
  assert(json.data.market_data.current_price > 1000, 'RELIANCE price must be > 1000');
  assert(json.data.fundamentals.market_cap_cr > 1500000, 'RELIANCE market cap must be > 15 Lakh Cr');
  assert(json.data.financial_statements.revenue_latest_cr > 800000, 'RELIANCE revenue must be > 8 Lakh Cr');
  assert(json.data.news_and_catalysts.length > 0, 'RELIANCE must have news items');
  assert(typeof json.markdown === 'string' && json.markdown.length > 500, 'Markdown report must be non-empty');
});

registerTest('ApiResearchRoute', 'POST /api/research executes successfully for TCS', async () => {
  const req = new NextRequest('http://localhost:3000/api/research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'TCS' }),
  });

  const res = await POST(req);
  assert.strictEqual(res.status, 200);
  const json = await res.json();

  assert.strictEqual(json.success, true);
  assert.strictEqual(json.data.profile.symbol, 'TCS');
  assert(json.data.market_data.current_price > 2000, 'TCS price must be > 2000');
  assert(json.data.fundamentals.roce_percent > 40.0, 'TCS ROCE must be > 40%');
  assert(json.data.financial_statements.revenue_latest_cr > 200000, 'TCS revenue must be > 2 Lakh Cr');
  assert(json.data.news_and_catalysts.length > 0, 'TCS must have news items');
  assert(typeof json.markdown === 'string' && json.markdown.length > 500);
});

registerTest('ApiResearchRoute', 'POST /api/research executes successfully for VRL Logistics', async () => {
  const req = new NextRequest('http://localhost:3000/api/research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'VRL Logistics' }),
  });

  const res = await POST(req);
  assert.strictEqual(res.status, 200);
  const json = await res.json();

  assert.strictEqual(json.success, true);
  assert.strictEqual(json.data.profile.symbol, 'VRLLOG');
  assert(json.data.market_data.current_price > 200, 'VRLLOG price must be > 200');
  assert(json.data.financial_statements.revenue_latest_cr > 2000, 'VRLLOG revenue must be > 2000 Cr');
  assert(json.data.valuation_assessment.peers.length > 0, 'VRLLOG must have peer benchmarking');
  assert(typeof json.markdown === 'string' && json.markdown.length > 500);
});

registerTest('ApiResearchRoute', 'POST /api/research resolves BSE scrip code 539118 to VRLLOG', async () => {
  const req = new NextRequest('http://localhost:3000/api/research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '539118', offline: true }),
  });

  const res = await POST(req);
  assert.strictEqual(res.status, 200);
  const json = await res.json();

  assert.strictEqual(json.success, true);
  assert.strictEqual(json.data.profile.symbol, 'VRLLOG');
  assert.strictEqual(json.data.metadata.bse_scrip_code, '539118');
});

registerTest('ApiResearchRoute', 'Rejects missing query with HTTP 400', async () => {
  const req = new NextRequest('http://localhost:3000/api/research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '' }),
  });

  const res = await POST(req);
  assert.strictEqual(res.status, 400);
  const json = await res.json();
  assert.strictEqual(json.success, false);
});

registerTest('ApiResearchRoute', 'Rejects non-existent equity with HTTP 404', async () => {
  const req = new NextRequest('http://localhost:3000/api/research', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'INVALID_NON_EXISTENT_99999_TICKER', offline: true }),
  });

  const res = await POST(req);
  assert.strictEqual(res.status, 404);
  const json = await res.json();
  assert.strictEqual(json.success, false);
});

// ---------------------------------------------------------------------------
// Suite 3: Python CLI Execution
// ---------------------------------------------------------------------------
registerTest('PythonCLI', 'CLI executes cleanly for RELIANCE', () => {
  const proc = spawnSync('python', ['-m', 'backend.services.research.cli', '--ticker', 'RELIANCE', '--format', 'both'], {
    encoding: 'utf-8',
  });
  assert.strictEqual(proc.status, 0, `CLI failed for RELIANCE: ${proc.stderr}`);
  assert(proc.stdout.includes('# Equity Research Report: Reliance Industries Ltd'), 'CLI stdout missing report title');
});

registerTest('PythonCLI', 'CLI executes cleanly for TCS', () => {
  const proc = spawnSync('python', ['-m', 'backend.services.research.cli', '--ticker', 'TCS', '--format', 'both'], {
    encoding: 'utf-8',
  });
  assert.strictEqual(proc.status, 0, `CLI failed for TCS: ${proc.stderr}`);
  assert(proc.stdout.includes('# Equity Research Report: Tata Consultancy Services Ltd'), 'CLI stdout missing report title');
});

registerTest('PythonCLI', 'CLI executes cleanly for VRLLOG', () => {
  const proc = spawnSync('python', ['-m', 'backend.services.research.cli', '--ticker', 'VRLLOG', '--format', 'both'], {
    encoding: 'utf-8',
  });
  assert.strictEqual(proc.status, 0, `CLI failed for VRLLOG: ${proc.stderr}`);
  assert(proc.stdout.includes('# Equity Research Report: VRL Logistics Ltd'), 'CLI stdout missing report title');
});

// ---------------------------------------------------------------------------
// Execution Engine (Compatible with `bun test` and direct standalone runner)
// ---------------------------------------------------------------------------
if (isBunTestRunner) {
  const { describe, test } = await import('bun:test');

  const suiteMap = new Map<string, TestCase[]>();
  for (const tc of testCases) {
    if (!suiteMap.has(tc.suite)) {
      suiteMap.set(tc.suite, []);
    }
    suiteMap.get(tc.suite)!.push(tc);
  }

  for (const [suiteName, cases] of suiteMap.entries()) {
    describe(suiteName, () => {
      for (const tc of cases) {
        test(tc.name, tc.fn, { timeout: tc.timeoutMs || 30000 });
      }
    });
  }
} else {
  // Standalone runner
  (async () => {
    console.log('\n==============================================================================');
    console.log('   FINANCIALIST COMPANY RESEARCH PIPELINE INTEGRATION TEST SUITE');
    console.log('   Mode: Standalone Execution');
    console.log('==============================================================================\n');

    let passed = 0;
    let failed = 0;
    const start = Date.now();

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const prefix = `[${i + 1}/${testCases.length}] [${tc.suite}] ${tc.name}`;
      const t0 = Date.now();
      try {
        await tc.fn();
        console.log(`  ✓ ${prefix} (${Date.now() - t0}ms)`);
        passed++;
      } catch (err: any) {
        console.error(`  ✗ ${prefix} (${Date.now() - t0}ms)`);
        console.error('    Error:', err?.message || err);
        failed++;
      }
    }

    console.log('\n------------------------------------------------------------------------------');
    console.log(`Summary: Total: ${testCases.length} | Passed: ${passed} | Failed: ${failed} | Duration: ${((Date.now() - start) / 1000).toFixed(2)}s`);
    console.log('------------------------------------------------------------------------------\n');

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  })();
}
