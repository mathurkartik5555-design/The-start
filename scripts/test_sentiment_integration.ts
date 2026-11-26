/**
 * Automated Integration Test Suite: Sentiment Analysis & Social Intelligence Engine
 *
 * Exercises:
 *  1. lib/sentiment-mapper.ts: resolveEquityTopic for top Indian equities & edge cases
 *  2. app/api/sentiment/route.ts: GET & POST handlers
 *  3. API Contract Verification: schema, types, ranges, invariants
 *  4. 6-Platform Source Completeness: reddit, x, youtube, hackernews, polymarket, web
 *  5. Defensive Error Handling & Fallback Resilience
 *
 * Compatible with both `bun test` and standalone direct execution (`bun` or `node`).
 */

import assert from 'node:assert';
import { NextRequest } from 'next/server';
import { resolveEquityTopic, ResolvedEquityTopic } from '../lib/sentiment-mapper';
import { GET, POST, SentimentApiResponse, PlatformKey } from '../app/api/sentiment/route';

// Detect whether running under `bun test` runner or direct standalone script
let isBunTestRunner = false;
try {
  const bunTest = await import('bun:test');
  bunTest.test('__runner_check__', () => {});
  isBunTestRunner = true;
} catch {
  isBunTestRunner = false;
}

const REQUIRED_PLATFORMS: PlatformKey[] = [
  'reddit',
  'x',
  'youtube',
  'hackernews',
  'polymarket',
  'web',
];

interface TestCase {
  suite: string;
  name: string;
  fn: () => void | Promise<void>;
  timeoutMs?: number;
}

const testCases: TestCase[] = [];

function registerTest(
  suite: string,
  name: string,
  fn: () => void | Promise<void>,
  timeoutMs: number = 30000
) {
  testCases.push({ suite, name, fn, timeoutMs });
}

// ============================================================================
// SUITE 1: lib/sentiment-mapper.ts — Indian Equities Disambiguation & Fallbacks
// ============================================================================

registerTest('lib/sentiment-mapper', 'resolves top Indian large-cap equities by bare ticker', () => {
  const topStocks: { symbol: string; expectedName: string }[] = [
    { symbol: 'TCS', expectedName: 'Tata Consultancy Services Ltd' },
    { symbol: 'RELIANCE', expectedName: 'Reliance Industries Ltd' },
    { symbol: 'HAL', expectedName: 'Hindustan Aeronautics Ltd' },
    { symbol: 'INFY', expectedName: 'Infosys Ltd' },
    { symbol: 'HDFCBANK', expectedName: 'HDFC Bank Ltd' },
    { symbol: 'ITC', expectedName: 'ITC Limited' },
    { symbol: 'TRENT', expectedName: 'Trent Ltd' },
    { symbol: 'SBIN', expectedName: 'State Bank of India' },
    { symbol: 'BHARTIARTL', expectedName: 'Bharti Airtel Ltd' },
    { symbol: 'TATAMOTORS', expectedName: 'Tata Motors Ltd' },
  ];

  for (const item of topStocks) {
    const res = resolveEquityTopic(item.symbol);
    assert.strictEqual(res.ticker, item.symbol, `Ticker mismatch for ${item.symbol}`);
    assert.strictEqual(res.companyName, item.expectedName, `Company name mismatch for ${item.symbol}`);
    assert.strictEqual(res.topic, `${item.expectedName} stock`, `Topic mismatch for ${item.symbol}`);
  }
});

registerTest('lib/sentiment-mapper', 'sanitizes ticker prefixes, exchange suffixes, and whitespace', () => {
  // Dollar prefix
  const dollarRes = resolveEquityTopic('$TCS');
  assert.strictEqual(dollarRes.ticker, 'TCS');
  assert.strictEqual(dollarRes.topic, 'Tata Consultancy Services Ltd stock');

  // NSE suffix (.NS)
  const nseRes = resolveEquityTopic('RELIANCE.NS');
  assert.strictEqual(nseRes.ticker, 'RELIANCE');
  assert.strictEqual(nseRes.topic, 'Reliance Industries Ltd stock');

  // BSE suffix (.BO)
  const bseRes = resolveEquityTopic('HAL.BO');
  assert.strictEqual(bseRes.ticker, 'HAL');
  assert.strictEqual(bseRes.topic, 'Hindustan Aeronautics Ltd stock');

  // Case-insensitivity & whitespace padding
  const paddedRes = resolveEquityTopic('   infy.ns   ');
  assert.strictEqual(paddedRes.ticker, 'INFY');
  assert.strictEqual(paddedRes.topic, 'Infosys Ltd stock');
});

registerTest('lib/sentiment-mapper', 'resolves when ticker is not recognized but company name is in database', () => {
  const res = resolveEquityTopic('UNKNOWN_TICKER', 'Tata Consultancy Services Ltd');
  assert.strictEqual(res.ticker, 'TCS');
  assert.strictEqual(res.companyName, 'Tata Consultancy Services Ltd');
  assert.strictEqual(res.topic, 'Tata Consultancy Services Ltd stock');
});

registerTest('lib/sentiment-mapper', 'handles custom unlisted equity with explicit company name', () => {
  const res = resolveEquityTopic('ZOMATO', 'Zomato Limited');
  assert.strictEqual(res.ticker, 'ZOMATO');
  assert.strictEqual(res.companyName, 'Zomato Limited');
  assert.strictEqual(res.topic, 'Zomato Limited stock');
});

registerTest('lib/sentiment-mapper', 'handles custom unlisted equity without company name with search suffix', () => {
  const res = resolveEquityTopic('MYSTARTUP');
  assert.strictEqual(res.ticker, 'MYSTARTUP');
  assert.strictEqual(res.companyName, 'MYSTARTUP');
  assert.strictEqual(res.topic, 'MYSTARTUP stock share price India');
});

registerTest('lib/sentiment-mapper', 'handles empty or whitespace ticker with graceful Nifty 50 default', () => {
  const emptyRes = resolveEquityTopic('');
  assert.strictEqual(emptyRes.ticker, 'NIFTY');
  assert.strictEqual(emptyRes.companyName, 'Nifty 50');
  assert.strictEqual(emptyRes.topic, 'Indian stock market');

  const wsRes = resolveEquityTopic('   ');
  assert.strictEqual(wsRes.ticker, 'NIFTY');
  assert.strictEqual(wsRes.companyName, 'Nifty 50');
  assert.strictEqual(wsRes.topic, 'Indian stock market');
});

// ============================================================================
// HELPER: Comprehensive SentimentApiResponse Schema & Contract Validator
// ============================================================================

function assertSentimentResponseContract(
  data: any,
  expectedTicker?: string,
  expectedCompany?: string
) {
  // Top-level contract
  assert.strictEqual(typeof data, 'object', 'Response must be an object');
  assert.notStrictEqual(data, null, 'Response cannot be null');
  assert.strictEqual(data.success, true, 'Response.success must be true');

  if (expectedTicker) {
    assert.strictEqual(
      data.ticker.toUpperCase(),
      expectedTicker.toUpperCase(),
      `Ticker mismatch: expected ${expectedTicker}, got ${data.ticker}`
    );
  } else {
    assert.strictEqual(typeof data.ticker, 'string', 'ticker must be a string');
    assert.ok(data.ticker.length > 0, 'ticker must not be empty');
  }

  if (expectedCompany) {
    assert.ok(
      data.companyName.toLowerCase().includes(expectedCompany.toLowerCase()) ||
      expectedCompany.toLowerCase().includes(data.companyName.toLowerCase()),
      `CompanyName mismatch: expected to include ${expectedCompany}, got ${data.companyName}`
    );
  } else {
    assert.strictEqual(typeof data.companyName, 'string', 'companyName must be a string');
    assert.ok(data.companyName.length > 0, 'companyName must not be empty');
  }

  assert.strictEqual(typeof data.topic, 'string', 'topic must be a string');
  assert.ok(data.topic.length > 0, 'topic must not be empty');

  assert.strictEqual(typeof data.generatedAt, 'string', 'generatedAt must be a string');
  assert.ok(!isNaN(Date.parse(data.generatedAt)), 'generatedAt must be a valid ISO date string');

  assert.strictEqual(typeof data.overallScore, 'number', 'overallScore must be a number');
  assert.ok(data.overallScore >= 0 && data.overallScore <= 100, 'overallScore must be between 0 and 100');

  assert.ok(
    ['Bullish', 'Bearish', 'Neutral'].includes(data.netSentiment),
    `netSentiment must be Bullish, Bearish, or Neutral; got ${data.netSentiment}`
  );

  // Score threshold consistency
  if (data.overallScore >= 60) {
    assert.strictEqual(data.netSentiment, 'Bullish', 'Score >= 60 should produce Bullish netSentiment');
  } else if (data.overallScore <= 40) {
    assert.strictEqual(data.netSentiment, 'Bearish', 'Score <= 40 should produce Bearish netSentiment');
  } else {
    assert.strictEqual(data.netSentiment, 'Neutral', 'Score between 41 and 59 should produce Neutral netSentiment');
  }

  assert.strictEqual(typeof data.signalCount, 'number', 'signalCount must be a number');
  assert.ok(data.signalCount > 0, 'signalCount must be greater than 0');

  // Verify all 6 platforms in sources
  assert.strictEqual(typeof data.sources, 'object', 'sources must be an object');
  assert.notStrictEqual(data.sources, null, 'sources cannot be null');

  for (const platform of REQUIRED_PLATFORMS) {
    const src = data.sources[platform];
    assert.ok(src, `Platform ${platform} must exist in sources`);
    assert.ok(
      ['ok', 'no-results', 'partial', 'skipped-unconfigured', 'unreachable'].includes(src.status),
      `Invalid status for ${platform}: ${src.status}`
    );
    assert.ok(
      ['Bullish', 'Bearish', 'Neutral'].includes(src.sentiment),
      `Invalid sentiment for ${platform}: ${src.sentiment}`
    );
    assert.strictEqual(typeof src.score, 'number', `Score for ${platform} must be a number`);
    assert.ok(src.score >= 0 && src.score <= 100, `Score for ${platform} must be 0-100; got ${src.score}`);
    assert.strictEqual(typeof src.count, 'number', `Count for ${platform} must be a number`);
    assert.ok(src.count > 0, `Count for ${platform} must be > 0`);
    assert.ok(Array.isArray(src.items), `Items for ${platform} must be an array`);
    assert.strictEqual(src.items.length, src.count, `items.length should match count for ${platform}`);

    for (const item of src.items) {
      assert.strictEqual(typeof item.id, 'string', 'item.id must be a string');
      assert.ok(item.id.length > 0, 'item.id must not be empty');
      assert.strictEqual(typeof item.title, 'string', 'item.title must be a string');
      assert.ok(item.title.length > 0, 'item.title must not be empty');
      assert.strictEqual(item.source, platform, `item.source must match enclosing platform ${platform}`);
      assert.strictEqual(typeof item.url, 'string', 'item.url must be a string');
      assert.ok(item.url.startsWith('http'), `item.url must start with http, got ${item.url}`);
      assert.strictEqual(typeof item.publishedAt, 'string', 'item.publishedAt must be a string');
      assert.strictEqual(typeof item.summary, 'string', 'item.summary must be a string');
      assert.ok(['Bullish', 'Bearish', 'Neutral'].includes(item.sentiment), `Invalid item sentiment: ${item.sentiment}`);
      assert.strictEqual(typeof item.score, 'number', 'item.score must be a number');
      assert.ok(item.score >= 0 && item.score <= 100, `item.score must be 0-100, got ${item.score}`);
    }
  }

  // Verify Narrative Clusters
  assert.ok(Array.isArray(data.clusters), 'clusters must be an array');
  assert.ok(data.clusters.length > 0, 'clusters must contain at least one narrative cluster');
  for (const cluster of data.clusters) {
    assert.strictEqual(typeof cluster.title, 'string', 'cluster.title must be a string');
    assert.ok(cluster.title.length > 0, 'cluster.title must not be empty');
    assert.strictEqual(typeof cluster.summary, 'string', 'cluster.summary must be a string');
    assert.ok(cluster.summary.length > 0, 'cluster.summary must not be empty');
    assert.ok(Array.isArray(cluster.sources), 'cluster.sources must be an array');
    assert.ok(cluster.sources.length > 0, 'cluster.sources must not be empty');
    assert.strictEqual(typeof cluster.engagementTotal, 'number', 'cluster.engagementTotal must be a number');
    assert.ok(cluster.engagementTotal >= 0, 'cluster.engagementTotal must be >= 0');
  }

  // Verify Items array
  assert.ok(Array.isArray(data.items), 'items must be an array');
  assert.ok(data.items.length > 0, 'items must contain sentiment items');
  assert.strictEqual(data.signalCount, data.items.length, 'signalCount must equal items.length');
}

// ============================================================================
// SUITE 2: app/api/sentiment/route.ts — GET Request Handler & Contracts
// ============================================================================

registerTest('app/api/sentiment GET', 'handles GET ?ticker=TCS and returns 200 with complete contract', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment?ticker=TCS');
  const res = await GET(req);

  assert.strictEqual(res.status, 200, 'GET ?ticker=TCS should return HTTP 200');
  const data = (await res.json()) as SentimentApiResponse;
  assertSentimentResponseContract(data, 'TCS', 'Tata Consultancy Services');
}, 35000);

registerTest('app/api/sentiment GET', 'handles GET ?ticker=RELIANCE&company=Reliance+Industries+Ltd', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment?ticker=RELIANCE&company=Reliance+Industries+Ltd');
  const res = await GET(req);

  assert.strictEqual(res.status, 200, 'GET ?ticker=RELIANCE should return HTTP 200');
  const data = (await res.json()) as SentimentApiResponse;
  assertSentimentResponseContract(data, 'RELIANCE', 'Reliance Industries');
}, 35000);

registerTest('app/api/sentiment GET', 'handles GET ?ticker=HAL (Defense PSU) and returns valid sector synthesis', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment?ticker=HAL');
  const res = await GET(req);

  assert.strictEqual(res.status, 200, 'GET ?ticker=HAL should return HTTP 200');
  const data = (await res.json()) as SentimentApiResponse;
  assertSentimentResponseContract(data, 'HAL', 'Hindustan Aeronautics');
}, 35000);

// ============================================================================
// SUITE 3: app/api/sentiment/route.ts — POST Request Handler & Contracts
// ============================================================================

registerTest('app/api/sentiment POST', 'handles POST with JSON { ticker, companyName } for INFY', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker: 'INFY', companyName: 'Infosys Ltd' }),
  });
  const res = await POST(req);

  assert.strictEqual(res.status, 200, 'POST INFY should return HTTP 200');
  const data = (await res.json()) as SentimentApiResponse;
  assertSentimentResponseContract(data, 'INFY', 'Infosys');
}, 35000);

registerTest('app/api/sentiment POST', 'handles POST with bare ticker { ticker: "HDFCBANK" }', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker: 'HDFCBANK' }),
  });
  const res = await POST(req);

  assert.strictEqual(res.status, 200, 'POST HDFCBANK should return HTTP 200');
  const data = (await res.json()) as SentimentApiResponse;
  assertSentimentResponseContract(data, 'HDFCBANK', 'HDFC Bank');
}, 35000);

registerTest('app/api/sentiment POST', 'handles POST with consumer discretionary equity { ticker: "TRENT" }', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker: 'TRENT' }),
  });
  const res = await POST(req);

  assert.strictEqual(res.status, 200, 'POST TRENT should return HTTP 200');
  const data = (await res.json()) as SentimentApiResponse;
  assertSentimentResponseContract(data, 'TRENT', 'Trent');
}, 35000);

// ============================================================================
// SUITE 4: Source Completeness & Multi-Platform Grid Verification
// ============================================================================

registerTest('Source Completeness', 'guarantees all 6 required platform sources are populated on every response', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment?ticker=SBIN');
  const res = await GET(req);
  assert.strictEqual(res.status, 200);
  const data = (await res.json()) as SentimentApiResponse;

  const sourceKeys = Object.keys(data.sources).sort();
  const expectedKeys = [...REQUIRED_PLATFORMS].sort();
  assert.deepStrictEqual(sourceKeys, expectedKeys, 'Sources object must have exactly the 6 required platform keys');

  for (const key of REQUIRED_PLATFORMS) {
    const platformData = data.sources[key];
    assert.ok(platformData.items.length >= 1, `${key} must have at least 1 item`);
    for (const item of platformData.items) {
      assert.strictEqual(item.source, key, `Item in ${key} source list must have source == '${key}'`);
    }
  }
}, 35000);

// ============================================================================
// SUITE 5: Defensive Error Handling & Fallback Resilience
// ============================================================================

registerTest('Defensive Handling', 'returns 400 when ticker is missing in GET query', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment');
  const res = await GET(req);

  assert.strictEqual(res.status, 400, 'Missing ticker in GET should return HTTP 400');
  const data = await res.json();
  assert.strictEqual(data.error, 'Ticker symbol is required');
});

registerTest('Defensive Handling', 'returns 400 when ticker is empty or whitespace in GET query', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment?ticker=%20%20');
  const res = await GET(req);

  assert.strictEqual(res.status, 400, 'Whitespace ticker in GET should return HTTP 400');
  const data = await res.json();
  assert.strictEqual(data.error, 'Ticker symbol is required');
});

registerTest('Defensive Handling', 'returns 400 when ticker is missing in POST body', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  const res = await POST(req);

  assert.strictEqual(res.status, 400, 'Empty POST body should return HTTP 400');
  const data = await res.json();
  assert.strictEqual(data.error, 'Ticker symbol is required');
});

registerTest('Defensive Handling', 'returns 400 when POST ticker is whitespace only', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker: '    ' }),
  });
  const res = await POST(req);

  assert.strictEqual(res.status, 400, 'Whitespace POST ticker should return HTTP 400');
  const data = await res.json();
  assert.strictEqual(data.error, 'Ticker symbol is required');
});

registerTest('Defensive Handling', 'handles completely unlisted custom equity without crashing', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker: 'DEEPTECH99', companyName: 'Deep Tech Systems Ltd' }),
  });
  const res = await POST(req);

  assert.strictEqual(res.status, 200, 'Unlisted equity should return HTTP 200 with fallback data');
  const data = (await res.json()) as SentimentApiResponse;
  assertSentimentResponseContract(data, 'DEEPTECH99', 'Deep Tech Systems Ltd');
}, 35000);

registerTest('Defensive Handling', 'handles malformed non-JSON body in POST without throwing 500', async () => {
  const req = new NextRequest('http://localhost:3000/api/sentiment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: 'this-is-not-valid-json',
  });
  const res = await POST(req);

  assert.strictEqual(res.status, 400, 'Malformed body should result in 400 bad request');
  const data = await res.json();
  assert.strictEqual(data.error, 'Ticker symbol is required');
});

// ============================================================================
// EXECUTION ENGINE: Bun Test Runner or Standalone Terminal Reporter
// ============================================================================

if (isBunTestRunner) {
  const { describe, test } = await import('bun:test');

  // Group tests by suite for bun:test reporting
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
  // Standalone Direct Execution Mode
  console.log('\n==============================================================================');
  console.log('   FINANCIALIST SENTIMENT ANALYSIS INTEGRATION TEST SUITE');
  console.log('   Mode: Standalone Assertion Engine');
  console.log('==============================================================================\n');

  let passed = 0;
  let failed = 0;
  const startTime = Date.now();

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const prefix = `[${i + 1}/${testCases.length}] [${tc.suite}] ${tc.name}`;
    const testStart = Date.now();
    try {
      await tc.fn();
      const elapsed = Date.now() - testStart;
      console.log(`  ✓ ${prefix} (${elapsed}ms)`);
      passed++;
    } catch (err: any) {
      const elapsed = Date.now() - testStart;
      console.error(`  ✗ ${prefix} (${elapsed}ms)`);
      console.error('    Assertion / Execution Failure:', err?.message || err);
      if (err?.stack) {
        console.error(err.stack.split('\n').slice(1, 4).join('\n'));
      }
      failed++;
    }
  }

  const totalDuration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log('\n------------------------------------------------------------------------------');
  console.log(`Test Execution Summary:`);
  console.log(`  Total:    ${testCases.length}`);
  console.log(`  Passed:   ${passed}`);
  console.log(`  Failed:   ${failed}`);
  console.log(`  Duration: ${totalDuration}s`);
  console.log('------------------------------------------------------------------------------\n');

  if (failed > 0) {
    console.error(`❌ Suite failed with ${failed} failure(s).`);
    process.exit(1);
  } else {
    console.log(`✅ All ${passed} tests passed successfully.`);
    process.exit(0);
  }
}
