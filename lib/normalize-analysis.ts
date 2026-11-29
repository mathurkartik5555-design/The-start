import { CompanyAnalysis } from './types';

function asString(val: unknown, fallback: string = ''): string {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed || fallback;
  }
  if (typeof val === 'number' && !Number.isNaN(val)) {
    return String(val);
  }
  return fallback;
}

function asStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return fallback;
  const cleaned = val
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        if (typeof obj.text === 'string') return obj.text.trim();
        if (typeof obj.title === 'string' && typeof obj.details === 'string') {
          return `${obj.title}: ${obj.details}`;
        }
        if (typeof obj.check === 'string' && typeof obj.details === 'string') {
          return `${obj.check} (${asString(obj.status, 'Reviewed')}): ${obj.details}`;
        }
      }
      return '';
    })
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

/**
 * Deduplicates accidental repeated ticker strings such as "RELIANCERELIANCE" -> "RELIANCE"
 * and strips exchange suffixes (.NS / .BO).
 */
export function sanitizeTickerSymbol(rawTicker: unknown, fallbackTicker: string = 'EQUITY'): string {
  const initial = asString(rawTicker, fallbackTicker);
  const parenMatch = initial.match(/\(([A-Za-z0-9&-]{1,20})\)\s*$/);
  const candidate = parenMatch?.[1] || initial;

  const raw = candidate
    .toUpperCase()
    .replace(/\.(NS|BO)\b/gi, '')
    .replace(/[^A-Z0-9&-]/g, '');

  if (!raw) return fallbackTicker;

  // Detect exact half-duplication (e.g. "RELIANCERELIANCE" -> "RELIANCE")
  if (raw.length >= 4 && raw.length % 2 === 0) {
    const half = raw.length / 2;
    const first = raw.slice(0, half);
    const second = raw.slice(half);
    if (first === second) {
      return first;
    }
  }

  return raw;
}

/**
 * Normalizes any LLM or external JSON response into a guaranteed-safe CompanyAnalysis
 * matching lib/types.ts so no workspace tab encounters undefined-property runtime errors.
 */
export function normalizeCompanyAnalysis(
  raw: any,
  defaults?: {
    tickerSymbol?: string;
    companyName?: string;
    currentPriceApprox?: string;
  }
): CompanyAnalysis {
  const src = raw && typeof raw === 'object' ? raw : {};

  const fallbackTicker = sanitizeTickerSymbol(defaults?.tickerSymbol, 'EQUITY');
  const tickerSymbol = defaults?.tickerSymbol
    ? fallbackTicker
    : sanitizeTickerSymbol(src.tickerSymbol, fallbackTicker);

  const companyName = asString(src.companyName, asString(defaults?.companyName, tickerSymbol));
  const exchangeRaw = asString(src.exchange, 'NSE/BSE').toUpperCase();
  const exchange: CompanyAnalysis['exchange'] =
    exchangeRaw === 'NSE' || exchangeRaw === 'BSE' ? exchangeRaw : 'NSE/BSE';

  const marketCapRaw = asString(src.marketCapCategory, 'N/A');
  const marketCapCategory: CompanyAnalysis['marketCapCategory'] =
    marketCapRaw === 'Large Cap' ||
    marketCapRaw === 'Mid Cap' ||
    marketCapRaw === 'Small Cap' ||
    marketCapRaw === 'Micro Cap'
      ? marketCapRaw
      : 'N/A';

  const s1 = src.section1 && typeof src.section1 === 'object' ? src.section1 : {};
  const s2 = src.section2 && typeof src.section2 === 'object' ? src.section2 : {};
  const km = s2.keyMetrics && typeof s2.keyMetrics === 'object' ? s2.keyMetrics : {};
  const s3 = src.section3 && typeof src.section3 === 'object' ? src.section3 : {};
  const s4 = src.section4 && typeof src.section4 === 'object' ? src.section4 : {};
  const s5 = src.section5 && typeof src.section5 === 'object' ? src.section5 : {};
  const s6 = src.section6 && typeof src.section6 === 'object' ? src.section6 : {};
  const s7 = src.section7 && typeof src.section7 === 'object' ? src.section7 : {};
  const s8 = src.section8 && typeof src.section8 === 'object' ? src.section8 : {};

  const sectorsList = asStringArray(s1.sectorsList, ['Core Operations']);
  const revenueMixRaw = Array.isArray(s1.revenueMix) ? s1.revenueMix : [];
  const revenueMix = revenueMixRaw
    .filter((r: any) => r && typeof r === 'object')
    .map((r: any) => ({
      segment: asString(r.segment, 'Core Segment'),
      percentage:
        typeof r.percentage === 'number' && !Number.isNaN(r.percentage)
          ? r.percentage
          : parseFloat(String(r.percentage ?? '0').replace(/[^0-9.]/g, '')) || 0,
      description: asString(r.description) || undefined,
      ...(asString(r.value) ? { value: asString(r.value) } : {}),
    }));

  const customerMixRaw = Array.isArray(s1.customerMix) ? s1.customerMix : [];
  const customerMix = customerMixRaw
    .filter((c: any) => c && typeof c === 'object')
    .map((c: any) => ({
      category: asString(c.category, 'Enterprise & Retail'),
      share: asString(c.share) || undefined,
      description: asString(c.description, 'Core customer base'),
    }));

  const geographyMixRaw = Array.isArray(s1.geographyMix) ? s1.geographyMix : [];
  const geographyMix = geographyMixRaw
    .filter((g: any) => g && typeof g === 'object')
    .map((g: any) => ({
      region: asString(g.region, 'Domestic India'),
      percentage:
        typeof g.percentage === 'number' && !Number.isNaN(g.percentage)
          ? g.percentage
          : parseFloat(String(g.percentage ?? '0').replace(/[^0-9.]/g, '')) || 0,
      description: asString(g.description) || undefined,
    }));

  const strengthsRaw = Array.isArray(s4.strengths) ? s4.strengths : [];
  const strengths = strengthsRaw
    .filter((st: any) => st && typeof st === 'object')
    .map((st: any) => ({
      title: asString(st.title, 'Competitive Advantage'),
      bulletPoints: asStringArray(st.bulletPoints, ['Established market positioning and operational scale.']),
      moatType: st.moatType,
    }));

  const weaknessesRaw = Array.isArray(s5.weaknesses) ? s5.weaknesses : [];
  const weaknesses = weaknessesRaw
    .filter((wk: any) => wk && typeof wk === 'object')
    .map((wk: any) => ({
      title: asString(wk.title, 'Key Operational Risk'),
      bulletPoints: asStringArray(wk.bulletPoints, ['Subject to sector cyclicality and competitive pressures.']),
      riskCategory: wk.riskCategory,
    }));

  // Section 6: support canonical `directPeersNSEBSE` and legacy/alternate `peerGroup`
  let directPeersNSEBSE: CompanyAnalysis['section6']['directPeersNSEBSE'] = [];
  if (Array.isArray(s6.directPeersNSEBSE)) {
    directPeersNSEBSE = s6.directPeersNSEBSE
      .filter((p: any) => p && typeof p === 'object')
      .map((p: any) => ({
        peerName: asString(p.peerName || p.name, 'Listed Peer'),
        peerTicker: sanitizeTickerSymbol(p.peerTicker || p.ticker, 'PEER'),
        marketPosition: asString(p.marketPosition, 'Direct NSE/BSE Peer'),
        keyDifference: asString(p.keyDifference || p.relativeAdvantage, 'Comparable listed sector participant.'),
      }));
  } else if (Array.isArray(s6.peerGroup)) {
    directPeersNSEBSE = s6.peerGroup
      .filter((p: any) => p && typeof p === 'object')
      .map((p: any) => {
        const metricsParts = [
          asString(p.marketCap) ? `MCap: ${asString(p.marketCap)}` : '',
          asString(p.peRatio) ? `P/E: ${asString(p.peRatio)}` : '',
          asString(p.roce) ? `ROCE: ${asString(p.roce)}` : '',
        ].filter(Boolean);
        return {
          peerName: asString(p.name || p.peerName, 'Listed Peer'),
          peerTicker: sanitizeTickerSymbol(p.ticker || p.peerTicker, 'PEER'),
          marketPosition:
            asString(p.marketPosition) ||
            (metricsParts.length > 0 ? metricsParts.join(' • ') : 'Direct NSE/BSE Peer'),
          keyDifference: asString(p.relativeAdvantage || p.keyDifference, 'Comparable listed sector participant.'),
        };
      });
  }

  const rivalryDynamics = asStringArray(s6.rivalryDynamics, [
    'Competitive market share dynamics across core operating segments.',
  ]);
  const pricingPowerAndMoatAssessment = asStringArray(s6.pricingPowerAndMoatAssessment, [
    'Margin resilience supported by brand equity and distribution scale.',
  ]);

  // Section 7: support canonical macroHeadwinds / macroTailwinds and fallback macroVulnerabilities / industryTailwinds
  const macroHeadwinds = asStringArray(
    s7.macroHeadwinds,
    asStringArray(s7.macroVulnerabilities, ['Input cost inflation and regulatory policy shifts.'])
  );
  const macroTailwinds = asStringArray(
    s7.macroTailwinds,
    asStringArray(s6.industryTailwinds, ['Domestic demand expansion and formalization tailwinds.'])
  );
  const sectorCorrelationAndExternalDependencies = asString(
    s7.sectorCorrelationAndExternalDependencies,
    macroHeadwinds[0] || 'Sensitive to domestic GDP growth, interest rates, and sector demand cycles.'
  );

  const touchpointsRaw = Array.isArray(s8.relatableTouchpoints) ? s8.relatableTouchpoints : [];
  const relatableTouchpoints = touchpointsRaw
    .filter((tp: any) => tp && typeof tp === 'object')
    .map((tp: any) => ({
      actionOrProduct: asString(tp.actionOrProduct, 'Core Offering'),
      brandOrDivision: asString(tp.brandOrDivision, companyName),
      dailyLifeContext: asString(tp.dailyLifeContext, 'Everyday commercial and consumer engagement.'),
    }));

  return {
    companyName,
    tickerSymbol,
    exchange,
    sector: asString(src.sector, 'Indian Equities'),
    industry: asString(src.industry, 'Diversified Operations'),
    marketCapCategory,
    currentPriceApprox: asString(src.currentPriceApprox, defaults?.currentPriceApprox || 'N/A'),
    currency: asString(src.currency, 'INR'),
    lastUpdated: asString(
      src.lastUpdated,
      new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' })
    ),
    searchGroundedDate: asString(src.searchGroundedDate, new Date().toISOString()),

    section1: {
      title: asString(s1.title, '1. Company Profile & Business Anatomy'),
      whatDoesCompanyDo: asStringArray(s1.whatDoesCompanyDo, [
        `${companyName} is an Indian listed company trading under symbol ${tickerSymbol}.`,
      ]),
      numberOfSectorsOperated:
        typeof s1.numberOfSectorsOperated === 'number' && s1.numberOfSectorsOperated > 0
          ? s1.numberOfSectorsOperated
          : sectorsList.length,
      sectorsList,
      revenueSources: asStringArray(s1.revenueSources, sectorsList),
      revenueMix:
        revenueMix.length > 0
          ? revenueMix
          : [{ segment: 'Core Operations', percentage: 100, description: 'Primary revenue stream' }],
      customerMix,
      geographyMix,
      marketShare: asStringArray(s1.marketShare),
    },

    section2: {
      title: asString(s2.title, '2. Financial Performance Overview & Financial Health'),
      keyMetrics: {
        revenueLatest: asString(km.revenueLatest, 'N/A'),
        revenueGrowthYoY: asString(km.revenueGrowthYoY, 'N/A'),
        ebitdaMargin: asString(km.ebitdaMargin, 'N/A'),
        netProfitPAT: asString(km.netProfitPAT, 'N/A'),
        patGrowthYoY: asString(km.patGrowthYoY, 'N/A'),
        roce: asString(km.roce, 'N/A'),
        roe: asString(km.roe, 'N/A'),
        debtToEquity: asString(km.debtToEquity, 'N/A'),
        peRatio: asString(km.peRatio, 'N/A'),
        pbRatio: asString(km.pbRatio, 'N/A'),
        ...(asString(km.evEbitda) ? { evEbitda: asString(km.evEbitda) } : {}),
        dividendYield: asString(km.dividendYield, 'N/A'),
      },
      ...(s2.detailedStatement && typeof s2.detailedStatement === 'object'
        ? { detailedStatement: s2.detailedStatement }
        : {}),
      financialHealthBullets: asStringArray(s2.financialHealthBullets),
      balanceSheetStrength: asStringArray(s2.balanceSheetStrength),
      quarterlyHighlights: asStringArray(s2.quarterlyHighlights),
    },

    section3: {
      title: asString(s3.title, '3. Management Discussion & Future Outlook'),
      managementVision: asStringArray(s3.managementVision),
      growthGuidance: asStringArray(s3.growthGuidance),
      capexAndExpansionPlans: asStringArray(s3.capexAndExpansionPlans),
      strategicPivots: asStringArray(s3.strategicPivots),
    },

    section4: {
      title: asString(s4.title, '4. Top Strengths & Competitive Moats'),
      strengths,
    },

    section5: {
      title: asString(s5.title, '5. Key Weaknesses, Headwinds & Risk Factors'),
      weaknesses,
    },

    section6: {
      title: asString(s6.title, '6. Competitive Rivalry & Peer Benchmarking'),
      directPeersNSEBSE,
      rivalryDynamics,
      pricingPowerAndMoatAssessment,
    },

    section7: {
      title: asString(s7.title, '7. Sector Correlation, External Dependencies & Macro Climate'),
      sectorCorrelationAndExternalDependencies,
      ...(asString(s7.wordCountNote) ? { wordCountNote: asString(s7.wordCountNote) } : {}),
      macroHeadwinds,
      macroTailwinds,
    },

    section8: {
      title: asString(s8.title, '8. Real-World Implementation & Consumer Touchpoints Case'),
      realWorldCaseNarrative: asString(
        s8.realWorldCaseNarrative,
        `Everyday touchpoints and commercial operations across ${companyName}'s core business lines.`
      ),
      ...(asString(s8.wordCountNote) ? { wordCountNote: asString(s8.wordCountNote) } : {}),
      relatableTouchpoints,
    },

    sources: Array.isArray(src.sources) ? src.sources : [],
    searchQueriesUsed: Array.isArray(src.searchQueriesUsed) ? src.searchQueriesUsed : [],
  };
}
