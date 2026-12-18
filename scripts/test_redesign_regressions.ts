import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, test } from 'bun:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';

import DetailedFinancialTable from '../components/DetailedFinancialTable';
import FinancialWaterfallBridge from '../components/charts/FinancialWaterfallBridge';
import InteractiveTrajectoryChart from '../components/charts/InteractiveTrajectoryChart';
import FinancialsTab from '../components/tabs/FinancialsTab';
import GovernanceTab from '../components/tabs/GovernanceTab';
import { normalizeCompanyAnalysis } from '../lib/normalize-analysis';
import { formatIndianCurrency, formatMultiplier, parseDelta } from '../lib/formatters';
import { exportAnalysisAsMarkdown } from '../lib/export-helpers';
import { POST as sentimentPOST } from '../app/api/sentiment/route';
import { POST as analyzePOST } from '../app/api/analyze/route';
import { GET as quoteGET } from '../app/api/quote/route';
import { POST as askPOST } from '../app/api/ask/route';

function extractTableRowCells(html: string, rowSubstring: string): string[] {
  const rows = html.match(/<tr[\s\S]*?<\/tr>/g) || [];
  const target = rows.find((r) => r.includes(rowSubstring));
  assert.ok(target, `Expected table row containing "${rowSubstring}"`);
  const tds = target.match(/<td[\s\S]*?<\/td>/g) || [];
  return tds.map((td) => td.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

describe('Negative Indian currency parsing & CAGR/Waterfall invariants', () => {
  test('DetailedFinancialTable parses "-₹50 Cr" and "-₹2.50" as negative -> YoY +140.0% and CAGR N/A', () => {
    const analysis = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'TURN',
        companyName: 'Turnaround Ltd',
        section2: {
          title: '2. Financials',
          keyMetrics: {
            revenueLatest: '₹500 Cr',
            revenueGrowthYoY: '+25.0%',
            ebitdaMargin: '10.0%',
            netProfitPAT: '₹100 Cr',
            patGrowthYoY: 'N/A',
            roce: '14.0%',
            roe: '11.0%',
            debtToEquity: '0.30',
            peRatio: '18.0',
            pbRatio: '2.1',
            dividendYield: '0.5%',
          },
          detailedStatement: {
            periods: ['FY23', 'FY24', 'FY25'],
            revenue: { line: 'Revenue', values: ['₹300 Cr', '—', '₹500 Cr'], yoyGrowth: '—', pctOfRev: '100%' },
            ebitda: { line: 'EBITDA', values: ['₹100 Cr', '₹50 Cr', '₹0 Cr'], margin: '0%', yoyGrowth: '—' },
            pat: { line: 'PAT', values: ['-₹50 Cr', '₹20 Cr', '₹100 Cr'], margin: '20%', yoyGrowth: '—' },
            eps: { line: 'EPS', values: ['-₹2.50', '₹1.00', '₹5.00'], yoyGrowth: '—' },
          },
        },
      },
      { tickerSymbol: 'TURN', companyName: 'Turnaround Ltd' }
    );

    const html = renderToStaticMarkup(React.createElement(DetailedFinancialTable, { analysis }));
    assert.ok(!/\bNaN\b/.test(html), 'Rendered table must not contain NaN');
    assert.ok(!html.includes('Infinity'), 'Rendered table must not contain Infinity');

    const patCells = extractTableRowCells(html, 'Net Profit');
    // PAT FY24 cell should show +140.0% YoY (20 - (-50)) / 50, NOT -60.0% YoY
    assert.ok(patCells[3]?.includes('+140.0% YoY'), `Expected +140.0% YoY for -50 -> 20, got "${patCells[3]}"`);
    // PAT CAGR (last cell) must be N/A when base <= 0
    assert.equal(patCells[patCells.length - 1], 'N/A');

    const ebitdaCells = extractTableRowCells(html, 'Operating EBITDA');
    // EBITDA +100 -> 0 must yield CAGR = N/A
    assert.equal(ebitdaCells[ebitdaCells.length - 1], 'N/A');

    const epsCells = extractTableRowCells(html, 'Diluted Earnings Per Share');
    // EPS -2.50 -> 5.00 must yield CAGR = N/A
    assert.equal(epsCells[epsCells.length - 1], 'N/A');
  });

  test('FinancialWaterfallBridge parses "(12.5%)" ebitdaMargin and "-₹5.3 Cr" PAT as negative percentages', () => {
    const analysis = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'LOSS',
        companyName: 'Loss Maker Ltd',
        section2: {
          title: '2. Financials',
          keyMetrics: {
            revenueLatest: '₹42.5 Cr',
            ebitdaMargin: '(12.5%)',
            netProfitPAT: '-₹5.3 Cr',
          },
        },
      },
      { tickerSymbol: 'LOSS', companyName: 'Loss Maker Ltd' }
    );

    const wfHtml = renderToStaticMarkup(React.createElement(FinancialWaterfallBridge, { analysis }));
    const wfText = wfHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    assert.ok(wfText.includes('-12.5%'), `Expected negative -12.5% in waterfall, got: ${wfText}`);
    assert.ok(!/Core Earnings\s+12\.5%/.test(wfText), 'EBITDA step must not show positive +12.5%');
    assert.ok(!/Bottomline\s+12\.5%/.test(wfText), 'PAT step must not show positive +12.5%');
  });

  test('FinancialsTab & GovernanceTab handle negative currency & zero/negative ratios cleanly', () => {
    const analysis = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'MICROLOSS',
        companyName: 'Micro Loss Ltd',
        section2: {
          title: '2. Financials',
          keyMetrics: {
            revenueLatest: '₹42.5 Cr',
            revenueGrowthYoY: '-10.2%',
            ebitdaMargin: '-12.5%',
            netProfitPAT: '-₹5.3 Cr',
            patGrowthYoY: 'N/A',
            roce: '-4.2%',
            roe: '-8.5%',
            debtToEquity: '-0.10',
            peRatio: '—',
            pbRatio: '—',
            dividendYield: 'N/A',
          },
          detailedStatement: {
            periods: ['FY24', 'FY25'],
            revenue: { line: 'Revenue', values: ['₹47.3 Cr', '₹42.5 Cr'], yoyGrowth: '-10.2%', pctOfRev: '100%' },
            ebitda: { line: 'EBITDA', values: ['-₹6.0 Cr', '-₹5.3 Cr'], margin: '-12.5%', yoyGrowth: 'N/A' },
            pat: { line: 'PAT', values: ['-₹8.0 Cr', '-₹5.3 Cr'], margin: '-12.5%', yoyGrowth: 'N/A' },
            eps: { line: 'EPS', values: ['-₹4.00', '-₹2.65'], yoyGrowth: 'N/A' },
          },
        },
      },
      { tickerSymbol: 'MICROLOSS', companyName: 'Micro Loss Ltd' }
    );

    const finHtml = renderToStaticMarkup(React.createElement(FinancialsTab, { analysis }));
    const govHtml = renderToStaticMarkup(React.createElement(GovernanceTab, { analysis }));
    assert.ok(!/\bNaN\b/.test(finHtml) && !finHtml.includes('—x') && !finHtml.includes('N/Ax'));
    assert.ok(!/\bNaN\b/.test(govHtml) && !govHtml.includes('Grade: AAA'));
  });
});

describe('InteractiveTrajectoryChart negative series SVG scale bounds', () => {
  test('negative and flat-negative series stay strictly inside SVG plot bounds [20, 144]', () => {
    for (const series of [
      [
        { period: 'FY23', revenue: -100, netProfit: -100, margin: -12.5 },
        { period: 'FY24', revenue: -50, netProfit: -50, margin: -5.0 },
      ],
      [
        { period: 'FY23', revenue: -10, netProfit: -10, margin: -10 },
        { period: 'FY24', revenue: -10, netProfit: -10, margin: -10 },
      ],
    ]) {
      const html = renderToStaticMarkup(
        React.createElement(InteractiveTrajectoryChart, {
          tickerSymbol: 'LOSS',
          companyName: 'Loss Co',
          data: series,
        })
      );
      const lineMatch = html.match(/<path d="M ([^"]+)" fill="none"/);
      assert.ok(lineMatch, 'Expected SVG trajectory <path>');
      const coords = Array.from(lineMatch[1].matchAll(/(?:^|L )([\d.-]+) ([\d.-]+)/g)).map((m) => ({
        x: Number(m[1]),
        y: Number(m[2]),
      }));
      assert.equal(coords.length, 2);
      for (const pt of coords) {
        assert.ok(Number.isFinite(pt.y), 'SVG y must be finite');
        assert.ok(pt.y >= 20 && pt.y <= 144, `SVG y=${pt.y} out of [20, 144] viewBox plot bounds`);
      }
    }

    // Verify margin negative-floor branch in InteractiveTrajectoryChart source computes valid bounds
    const chartSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'components/charts/InteractiveTrajectoryChart.tsx'),
      'utf-8'
    );
    assert.ok(
      chartSrc.includes('rawMin < 0') && chartSrc.includes('Math.floor(rawMin - pad)'),
      'Expected negative margin floor branch in InteractiveTrajectoryChart.tsx'
    );
  });
});

describe('API validation & resilience (sentiment, analyze, quote, ask)', () => {
  test('POST /api/sentiment returns HTTP 400 on null, array, non-string ticker/companyName, and malformed JSON', async () => {
    const cases: Array<{ label: string; body: string }> = [
      { label: 'JSON null', body: 'null' },
      { label: 'JSON array', body: '["TCS"]' },
      { label: 'JSON primitive', body: '"TCS"' },
      { label: 'numeric ticker', body: JSON.stringify({ ticker: 500325 }) },
      { label: 'object ticker', body: JSON.stringify({ ticker: { bad: 1 } }) },
      { label: 'numeric companyName', body: JSON.stringify({ ticker: 'TCS', companyName: 123 }) },
      { label: 'numeric company', body: JSON.stringify({ ticker: 'TCS', company: 456 }) },
      { label: 'malformed JSON', body: '{not-valid-json' },
    ];

    for (const tc of cases) {
      const req = new NextRequest('http://localhost:3001/api/sentiment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: tc.body,
      });
      const res = await sentimentPOST(req);
      assert.equal(res.status, 400, `${tc.label} should return HTTP 400, got ${res.status}`);
    }
  });

  test('POST /api/analyze returns HTTP 400 on malformed JSON and null bodies', async () => {
    for (const body of ['{not-valid-json', 'null', '{}']) {
      const req = new NextRequest('http://localhost:3001/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const res = await analyzePOST(req);
      assert.equal(res.status, 400, `Body ${body} should return HTTP 400`);
    }
  });

  test('GET /api/quote?ticker=512361 resolves BSE scrip code to HTTP 200', async () => {
    const req = new NextRequest('http://localhost:3001/api/quote?ticker=512361');
    const res = await quoteGET(req);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.quote && typeof json.quote.price === 'number' && json.quote.price > 0);
    assert.equal(json.quote.exchange, 'BSE');
  }, { timeout: 20000 });

  test('POST /api/ask grounded fallback returns HTTP 200 with answer & sources when GEMINI_API_KEY is unset', async () => {
    const origKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const context = normalizeCompanyAnalysis(
        {
          tickerSymbol: 'TESTCO',
          companyName: 'Test Co Ltd',
          section2: {
            title: '2. Financials',
            keyMetrics: {
              revenueLatest: '₹500 Cr',
              ebitdaMargin: '18.0%',
              netProfitPAT: '₹60 Cr',
            },
          },
        },
        { tickerSymbol: 'TESTCO', companyName: 'Test Co Ltd' }
      );

      const req = new NextRequest('http://localhost:3001/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: 'Test Co Ltd',
          ticker: 'TESTCO',
          question: 'What are the latest revenue and key risks?',
          analysisContext: context,
        }),
      });
      const res = await askPOST(req);
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.ok(typeof json.answer === 'string' && json.answer.includes('₹500 Cr'));
      assert.ok(Array.isArray(json.sources) && json.sources.length >= 1);

      const badReq = new NextRequest('http://localhost:3001/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      });
      const badRes = await askPOST(badReq);
      assert.equal(badRes.status, 400);
    } finally {
      if (origKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = origKey;
      }
    }
  });
});

describe('Formatters NaN safety, exports & CSV formula-injection escaping', () => {
  test('formatIndianCurrency & parseDelta handle NaN/Infinity safely while preserving formatMultiplier("—")', () => {
    assert.equal(formatIndianCurrency(NaN), 'N/A');
    assert.equal(formatIndianCurrency(Infinity), 'N/A');
    assert.equal(formatIndianCurrency(-Infinity), 'N/A');
    assert.equal(formatIndianCurrency(0), '₹0');

    const deltaNaN = parseDelta(NaN);
    assert.equal(deltaNaN.text, '—');
    assert.equal(deltaNaN.isNeutral, true);
    assert.equal(parseDelta(Infinity).text, '—');

    assert.equal(formatMultiplier('—'), '—');
    assert.equal(formatMultiplier(null), 'N/A');

    const partial = normalizeCompanyAnalysis(
      {
        tickerSymbol: 'MICRO',
        companyName: 'Micro Cap Ltd',
        section2: {
          title: '2. Financials',
          keyMetrics: {
            peRatio: '—',
            pbRatio: '—',
            ebitdaMargin: '-12.4%',
          },
        },
      },
      { tickerSymbol: 'MICRO', companyName: 'Micro Cap Ltd' }
    );
    const md = exportAnalysisAsMarkdown(partial);
    assert.ok(!md.includes('—x') && !md.includes('N/Ax') && !/\bNaN\b/.test(md));
    assert.ok(md.includes('P/E & P/B**: N/A / N/A'));
  });

  test('DetailedFinancialTable enforces CSV formula-injection neutralization while preserving signed numbers', () => {
    const tableSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'components/DetailedFinancialTable.tsx'),
      'utf-8'
    );
    assert.ok(
      tableSrc.includes('/^[=+\\-@\\t\\r]/.test(str)') &&
        tableSrc.includes('!/^[+-]\\d+(?:\\.\\d+)?%?$/.test(str)'),
      'Expected CSV formula-injection guard in DetailedFinancialTable.tsx'
    );

    const escapeCsv = (val: string) => {
      let str = String(val ?? '');
      if (/^[=+\-@\t\r]/.test(str) && !/^[+-]\d+(?:\.\d+)?%?$/.test(str)) {
        str = `'${str}`;
      }
      if (/[,"\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    assert.equal(escapeCsv('=CMD()'), "'=CMD()");
    assert.equal(escapeCsv('+1+1'), "'+1+1");
    assert.equal(escapeCsv('-cmd|calc'), "'-cmd|calc");
    assert.equal(escapeCsv('@SUM(A1:A2)'), "'@SUM(A1:A2)");
    assert.equal(escapeCsv('\tpayload'), "'\tpayload");
    assert.equal(escapeCsv('+41.4%'), '+41.4%');
    assert.equal(escapeCsv('-12.5%'), '-12.5%');
    assert.equal(escapeCsv('-50'), '-50');
  });
});
