import assert from 'node:assert';
import { describe, test } from 'bun:test';
import { normalizeCompanyAnalysis, sanitizeTickerSymbol } from '../lib/normalize-analysis';
import { resolveIndianTicker } from '../lib/market-data';
import { formatMultiplier } from '../lib/formatters';
import { exportAnalysisAsMarkdown } from '../lib/export-helpers';

describe('sanitizeTickerSymbol', () => {
  test('deduplicates accidental half-repeated ticker strings', () => {
    assert.strictEqual(sanitizeTickerSymbol('RELIANCERELIANCE'), 'RELIANCE');
    assert.strictEqual(sanitizeTickerSymbol('TCSTCS'), 'TCS');
    assert.strictEqual(sanitizeTickerSymbol('ITCITC'), 'ITC');
  });

  test('strips exchange suffixes and normalizes case', () => {
    assert.strictEqual(sanitizeTickerSymbol('reliance.ns'), 'RELIANCE');
    assert.strictEqual(sanitizeTickerSymbol('RELIANCE.NS RELIANCE.NS'), 'RELIANCE');
    assert.strictEqual(sanitizeTickerSymbol('Reliance Industries Ltd (RELIANCE)'), 'RELIANCE');
    assert.strictEqual(sanitizeTickerSymbol('INFY.BO'), 'INFY');
    assert.strictEqual(sanitizeTickerSymbol('  hdfcbank  '), 'HDFCBANK');
  });

  test('falls back cleanly on empty or non-string input', () => {
    assert.strictEqual(sanitizeTickerSymbol('', 'EQUITY'), 'EQUITY');
    assert.strictEqual(sanitizeTickerSymbol(undefined, 'ITC'), 'ITC');
    assert.strictEqual(sanitizeTickerSymbol(null, 'TCS'), 'TCS');
  });
});

describe('normalizeCompanyAnalysis', () => {
  test('produces safe complete structure from empty or partial payload', () => {
    const res = normalizeCompanyAnalysis({}, { tickerSymbol: 'RELIANCE', companyName: 'Reliance Industries Ltd' });
    assert.strictEqual(res.tickerSymbol, 'RELIANCE');
    assert.strictEqual(res.companyName, 'Reliance Industries Ltd');
    assert.ok(Array.isArray(res.section1.whatDoesCompanyDo));
    assert.ok(Array.isArray(res.section1.revenueMix) && res.section1.revenueMix.length >= 1);
    assert.ok(Array.isArray(res.section1.customerMix));
    assert.ok(Array.isArray(res.section1.geographyMix));
    assert.ok(Array.isArray(res.section4.strengths));
    assert.ok(Array.isArray(res.section5.weaknesses));
    assert.ok(Array.isArray(res.section6.directPeersNSEBSE));
    assert.ok(Array.isArray(res.section6.rivalryDynamics));
    assert.ok(Array.isArray(res.section6.pricingPowerAndMoatAssessment));
    assert.strictEqual(typeof res.section7.sectorCorrelationAndExternalDependencies, 'string');
    assert.ok(Array.isArray(res.section7.macroHeadwinds));
    assert.ok(Array.isArray(res.section7.macroTailwinds));
    assert.ok(Array.isArray(res.section8.relatableTouchpoints));
    assert.strictEqual(typeof res.section2.keyMetrics.debtToEquity, 'string');
  });

  test('maps legacy section6.peerGroup and section7.macroVulnerabilities into canonical CompanyAnalysis', () => {
    const legacyPayload = {
      tickerSymbol: 'RELIANCERELIANCE',
      companyName: 'Reliance Industries Ltd',
      section6: {
        title: '6. Industry Landscape & Peer Benchmarking',
        industryTailwinds: ['5G ARPU expansion', 'Domestic retail formalization'],
        peerGroup: [
          {
            ticker: 'BHARTIARTL',
            name: 'Bharti Airtel Ltd',
            marketCap: '₹9,50,000 Cr',
            peRatio: '52x',
            roce: '14%',
            relativeAdvantage: 'Higher mobile ARPU in telecom',
          },
        ],
      },
      section7: {
        title: '7. Governance & Macro',
        macroVulnerabilities: ['Crude oil price volatility', 'Spectrum capex cycle'],
      },
    };

    const normalized = normalizeCompanyAnalysis(legacyPayload);
    assert.strictEqual(normalized.tickerSymbol, 'RELIANCE');
    assert.strictEqual(normalized.section6.directPeersNSEBSE.length, 1);
    assert.strictEqual(normalized.section6.directPeersNSEBSE[0].peerTicker, 'BHARTIARTL');
    assert.strictEqual(normalized.section6.directPeersNSEBSE[0].peerName, 'Bharti Airtel Ltd');
    assert.ok(normalized.section6.directPeersNSEBSE[0].marketPosition.includes('₹9,50,000 Cr'));
    assert.strictEqual(normalized.section6.directPeersNSEBSE[0].keyDifference, 'Higher mobile ARPU in telecom');
    assert.deepStrictEqual(normalized.section7.macroHeadwinds, ['Crude oil price volatility', 'Spectrum capex cycle']);
    assert.deepStrictEqual(normalized.section7.macroTailwinds, ['5G ARPU expansion', 'Domestic retail formalization']);
  });

  test('preserves canonical section6 and section7 fields', () => {
    const canonical = {
      tickerSymbol: 'ITC',
      companyName: 'ITC Limited',
      section6: {
        title: '6. Competitive Rivalry & Peer Benchmarking',
        directPeersNSEBSE: [
          {
            peerName: 'Hindustan Unilever Ltd',
            peerTicker: 'HINDUNILVR',
            marketPosition: '#1 Personal Care',
            keyDifference: 'Higher FMCG margin profile',
          },
        ],
        rivalryDynamics: ['Intense shelf-space competition'],
        pricingPowerAndMoatAssessment: ['Inelastic cigarette pricing'],
      },
      section7: {
        title: '7. Sector Correlation & Macro',
        sectorCorrelationAndExternalDependencies: 'Sensitive to monsoon and Union Budget excise duties.',
        macroHeadwinds: ['Excise tax hikes'],
        macroTailwinds: ['Rural consumption recovery'],
      },
    };

    const res = normalizeCompanyAnalysis(canonical);
    assert.strictEqual(res.section6.directPeersNSEBSE.length, 1);
    assert.strictEqual(res.section6.directPeersNSEBSE[0].peerTicker, 'HINDUNILVR');
    assert.deepStrictEqual(res.section7.macroHeadwinds, ['Excise tax hikes']);
    assert.deepStrictEqual(res.section7.macroTailwinds, ['Rural consumption recovery']);
    assert.strictEqual(res.section7.sectorCorrelationAndExternalDependencies, 'Sensitive to monsoon and Union Budget excise duties.');
  });
});

describe('resolveIndianTicker', () => {
  test('resolves duplicated, parenthesized, and comparison queries without concatenation', async () => {
    assert.strictEqual(await resolveIndianTicker('RELIANCE'), 'RELIANCE.NS');
    assert.strictEqual(await resolveIndianTicker('Reliance RELIANCE'), 'RELIANCE.NS');
    assert.strictEqual(await resolveIndianTicker('Reliance Industries Ltd (RELIANCE)'), 'RELIANCE.NS');
    assert.strictEqual(await resolveIndianTicker('ITC Ltd ITC'), 'ITC.NS');
    assert.strictEqual(await resolveIndianTicker('ITC vs HINDUNILVR'), 'ITC.NS');
    assert.strictEqual(await resolveIndianTicker('VRLLOG'), 'VRLLOG.NS');
    assert.strictEqual(await resolveIndianTicker('Kaynes Technology (KAYNES)'), 'KAYNES.NS');
  });
});

describe('formatMultiplier and export safety', () => {
  test('formatMultiplier extracts leading ratio without concatenating parenthesized digits', () => {
    assert.strictEqual(formatMultiplier('1.94x (₹698 BV)'), '1.9x');
    assert.strictEqual(formatMultiplier('2.35x (₹ 650 BV)'), '2.4x');
    assert.strictEqual(formatMultiplier('22.3'), '22.3x');
    assert.strictEqual(formatMultiplier('—'), '—');
  });

  test('exportAnalysisAsMarkdown tolerates partial CompanyAnalysis payloads', () => {
    const partial = normalizeCompanyAnalysis({}, { tickerSymbol: 'RELIANCE', companyName: 'Reliance Industries Ltd' });
    const md = exportAnalysisAsMarkdown(partial);
    assert.ok(md.includes('Reliance Industries Ltd (RELIANCE'));
    assert.ok(md.includes('SECTION 6'));
  });
});
