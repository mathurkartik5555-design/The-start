import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { GoogleGenAI } from '@google/genai';
import { CompanyAnalysis } from '@/lib/types';
import { normalizeCompanyAnalysis, sanitizeTickerSymbol } from '@/lib/normalize-analysis';
import {
  resolveIndianTicker,
  fetchAuditedMarketData,
  fetchAuditedFundamentals,
} from '@/lib/market-data';
import { fetchIndiaMacroData } from '@/lib/macro-data';
import {
  PythonResearchReport,
  formatCr,
  formatPct,
  formatSignedPct,
  formatRatio,
  firstValid,
  deriveMarketCapCategory,
  generateAnalysisWithResilience,
  isUnverifiedAnalysisPayload,
  synthesizeFallbackCompanyAnalysis,
  buildDetailedStatementFromReport,
  attachMarketSnapshotFields,
} from '@/lib/analyze-resilience';

async function runLiveResearchPipeline(
  query: string,
  timeoutMs: number = 25000
): Promise<PythonResearchReport | null> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fin-analyze-'));
  try {
    const args = [
      '-m',
      'backend.services.research.cli',
      '--ticker',
      query,
      '--format',
      'json',
      '--output-dir',
      tempDir,
    ];

    const exitCode = await new Promise<number>((resolve) => {
      const proc = spawn('python', args, {
        cwd: process.cwd(),
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      });

      const timer = setTimeout(() => {
        try {
          proc.kill();
        } catch {}
        resolve(124);
      }, timeoutMs);

      proc.on('close', (code) => {
        clearTimeout(timer);
        resolve(code ?? 1);
      });

      proc.on('error', () => {
        clearTimeout(timer);
        resolve(1);
      });
    });

    if (exitCode !== 0) {
      return null;
    }

    const files = fs.readdirSync(tempDir);
    const jsonFile = files.find((f) => f.endsWith('_research_report.json'));
    if (!jsonFile) {
      return null;
    }

    const rawJson = fs.readFileSync(path.join(tempDir, jsonFile), 'utf-8');
    return JSON.parse(rawJson) as PythonResearchReport;
  } catch (err) {
    console.warn('[API /api/analyze] Live research pipeline fallback:', err);
    return null;
  } finally {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  }
}

interface AnalysisSynthesisParams {
  apiKey: string | undefined;
  companyQuery: string;
  companyOfficialName: string;
  resolvedSymbol: string;
  preferredYahooTicker: string;
  derivedCapCategory: CompanyAnalysis['marketCapCategory'];
  researchReport: PythonResearchReport | null;
  auditedStats: Awaited<ReturnType<typeof fetchAuditedMarketData>>;
  auditedFundamentals: Awaited<ReturnType<typeof fetchAuditedFundamentals>>;
  macroSnapshot: Awaited<ReturnType<typeof fetchIndiaMacroData>>;
}

interface AnalysisSynthesisResult {
  status: number;
  error?: string;
  data?: CompanyAnalysis;
  sourcesCount?: number;
}

async function buildAndRunGeminiAnalysis(
  params: AnalysisSynthesisParams
): Promise<AnalysisSynthesisResult> {
  const {
    apiKey,
    companyQuery,
    companyOfficialName,
    resolvedSymbol,
    preferredYahooTicker,
    derivedCapCategory,
    researchReport,
    auditedStats,
    auditedFundamentals,
    macroSnapshot,
  } = params;

  const hasScrapedData = Boolean(researchReport || auditedStats || auditedFundamentals);

  if (!apiKey && !hasScrapedData) {
    return {
      status: 404,
      error: `Could not find verified NSE/BSE market data for "${companyQuery.trim()}" and GEMINI_API_KEY is not configured.`,
    };
  }

  if (!apiKey && hasScrapedData) {
    const synthesized = synthesizeFallbackCompanyAnalysis({
      companyQuery,
      companyOfficialName,
      resolvedSymbol,
      preferredYahooTicker,
      researchReport,
      auditedStats,
      auditedFundamentals,
    });
    return {
      status: 200,
      data: synthesized,
      sourcesCount: synthesized.sources?.length || 0,
    };
  }

  const ai = new GoogleGenAI({ apiKey: apiKey! });

    const pyPrice = researchReport?.market_data?.current_price;
    const livePriceStr = auditedStats
      ? `₹${auditedStats.price.toFixed(2)} (${auditedStats.exchange} Live)`
      : typeof pyPrice === 'number' && Number.isFinite(pyPrice)
      ? `₹${pyPrice.toFixed(2)} (${researchReport?.profile?.exchange || 'NSE/BSE'} Live)`
      : firstValid(auditedFundamentals?.currentPrice);

    const pyLow = researchReport?.market_data?.fifty_two_week_low;
    const pyHigh = researchReport?.market_data?.fifty_two_week_high;
    const fiftyTwoWeekRange = auditedStats
      ? `₹${auditedStats.fiftyTwoWeekLow.toFixed(2)} - ₹${auditedStats.fiftyTwoWeekHigh.toFixed(2)}`
      : typeof pyLow === 'number' && typeof pyHigh === 'number'
      ? `₹${pyLow.toFixed(2)} - ₹${pyHigh.toFixed(2)}`
      : firstValid(auditedFundamentals?.highLow);

    const livePriceNum =
      auditedStats?.price ??
      pyPrice ??
      (auditedFundamentals?.currentPrice
        ? parseFloat(auditedFundamentals.currentPrice.replace(/[^0-9.-]/g, ''))
        : NaN);
    const bookValNum =
      researchReport?.fundamentals?.book_value_rs ??
      (auditedFundamentals?.bookValue
        ? parseFloat(auditedFundamentals.bookValue.replace(/[^0-9.-]/g, ''))
        : NaN);
    const computedPbRatio =
      typeof researchReport?.fundamentals?.pb_ratio === 'number' &&
      Number.isFinite(researchReport.fundamentals.pb_ratio) &&
      researchReport.fundamentals.pb_ratio > 0
        ? researchReport.fundamentals.pb_ratio.toFixed(2)
        : Number.isFinite(livePriceNum) &&
          livePriceNum > 0 &&
          Number.isFinite(bookValNum) &&
          bookValNum > 0
        ? (livePriceNum / bookValNum).toFixed(2)
        : undefined;

    const liveMarketCap = firstValid(
      formatCr(researchReport?.fundamentals?.market_cap_cr),
      auditedFundamentals?.marketCap
    );
    const liveRevenue = firstValid(
      formatCr(researchReport?.financial_statements?.revenue_latest_cr),
      auditedFundamentals?.salesLatest
    );
    const liveRevGrowth = firstValid(
      formatSignedPct(researchReport?.financial_statements?.revenue_growth_yoy_percent),
      auditedFundamentals?.salesGrowth
    );
    const liveOpm = firstValid(
      formatPct(researchReport?.financial_statements?.opm_percent),
      auditedFundamentals?.opm
    );
    const livePat = firstValid(
      formatCr(researchReport?.financial_statements?.pat_latest_cr),
      auditedFundamentals?.netProfitLatest
    );
    const livePatGrowth = firstValid(
      formatSignedPct(researchReport?.financial_statements?.pat_growth_yoy_percent)
    );
    const livePe = firstValid(
      formatRatio(researchReport?.fundamentals?.pe_ratio),
      auditedFundamentals?.peRatio
    );
    const livePb = firstValid(computedPbRatio);
    const liveEvEbitda = firstValid(formatRatio(researchReport?.valuation_assessment?.ev_ebitda));
    const liveRoce = firstValid(
      formatPct(researchReport?.fundamentals?.roce_percent),
      auditedFundamentals?.roce
    );
    const liveRoe = firstValid(
      formatPct(researchReport?.fundamentals?.roe_percent),
      auditedFundamentals?.roe
    );
    const liveDebtToEquity = firstValid(
      formatRatio(researchReport?.fundamentals?.debt_to_equity),
      auditedFundamentals?.debtToEquity
    );
    const liveBorrowings = firstValid(
      formatCr(researchReport?.fundamentals?.borrowings_cr),
      auditedFundamentals?.borrowings
    );
    const liveNetWorth = firstValid(
      formatCr(researchReport?.fundamentals?.net_worth_cr),
      auditedFundamentals?.netWorth
    );
    const liveDivYield = firstValid(
      formatPct(researchReport?.fundamentals?.dividend_yield_percent),
      auditedFundamentals?.dividendYield
    );
    const liveCfo = formatCr(researchReport?.financial_statements?.cfo_latest_cr);
    const liveFcf = formatCr(researchReport?.financial_statements?.free_cash_flow_cr);

    const peersContext =
      researchReport?.valuation_assessment?.peers &&
      researchReport.valuation_assessment.peers.length > 0
        ? researchReport.valuation_assessment.peers
            .slice(0, 5)
            .map(
              (p) =>
                `  * ${p.peer_name || 'Peer'} (CMP: ${p.cmp ? `₹${p.cmp}` : 'N/A'}, P/E: ${
                  p.pe ?? 'N/A'
                }, MCap: ${formatCr(p.market_cap_cr)}, ROCE: ${formatPct(p.roce_percent)})`
            )
            .join('\n')
        : '  * N/A';

    const sh = researchReport?.filings_and_actions?.shareholding;
    const shareholdingContext = sh
      ? `Promoter: ${formatPct(sh.promoter_percent)}, FII: ${formatPct(
          sh.fii_percent
        )}, DII: ${formatPct(sh.dii_percent)}, Public: ${formatPct(
          sh.public_percent
        )}, Pledged: ${formatPct(sh.pledged_percent)}`
      : 'N/A';

    const newsItems = researchReport?.news_and_catalysts || [];
    const newsContext =
      newsItems.length > 0
        ? newsItems
            .slice(0, 4)
            .map((n) => `  * ${n.title || 'News'} (${n.source || 'Media'})`)
            .join('\n')
        : '  * N/A';

    const actionsContext =
      researchReport?.filings_and_actions?.recent_actions &&
      researchReport.filings_and_actions.recent_actions.length > 0
        ? researchReport.filings_and_actions.recent_actions
            .slice(0, 4)
            .map(
              (a) =>
                `  * ${a.action_type || 'Action'}${a.date ? ` (${a.date})` : ''}: ${
                  a.description || ''
                }`
            )
            .join('\n')
        : '  * N/A';

    const technicalsContext = researchReport?.technicals
      ? `Trend: ${researchReport.technicals.momentum_trend || 'N/A'} | RSI(14): ${
          researchReport.technicals.rsi_14 ?? 'N/A'
        } | 1Y Return: ${formatSignedPct(researchReport.market_data?.return_1y_percent)}`
      : 'N/A';

    const executiveThesisContext = researchReport?.executive_synthesis
      ? `Thesis: ${researchReport.executive_synthesis.investment_thesis || 'N/A'} | Outlook: ${
          researchReport.executive_synthesis.outlook || 'N/A'
        }`
      : 'N/A';

    const marketDataContext = `
AUDITED PUBLIC REGISTRY & LIVE SCRAPED MARKET DATA FOR ${companyOfficialName} (${resolvedSymbol}):
- Exchange: ${researchReport?.profile?.exchange || 'NSE/BSE'}
- Sector / Industry: ${firstValid(researchReport?.profile?.sector)} / ${firstValid(
      researchReport?.profile?.industry
    )}
- Market Cap Category: ${derivedCapCategory}
- Live Share Price: ${livePriceStr}
- 52-Week Range: ${fiftyTwoWeekRange}
- Technicals: ${technicalsContext}
- Verified Market Cap: ${liveMarketCap}
- Audited LTM Gross Revenue: ${liveRevenue} (YoY: ${liveRevGrowth})
- Audited LTM Net Profit (PAT): ${livePat} (YoY: ${livePatGrowth})
- Audited Operating Margin (OPM): ${liveOpm}
- Stock P/E Ratio: ${livePe}
- Price-to-Book (P/B): ${livePb}
- EV/EBITDA: ${liveEvEbitda}
- Valuation Assessment: ${researchReport?.valuation_assessment?.verdict || 'N/A'} (${
      researchReport?.valuation_assessment?.summary || 'N/A'
    })
- ROCE: ${liveRoce}
- ROE: ${liveRoe}
- Debt to Equity: ${liveDebtToEquity}
- Total Borrowings: ${liveBorrowings}
- Total Net Worth: ${liveNetWorth}
- Dividend Yield: ${liveDivYield}
- Operating Cash Flow (CFO): ${liveCfo} | Free Cash Flow (FCF): ${liveFcf}
- Shareholding Pattern: ${shareholdingContext}
- Executive Synthesis: ${executiveThesisContext}
- Business Description: ${firstValid(
      researchReport?.profile?.description,
      auditedFundamentals?.aboutText
    )}
- Live Screener Peers:
${peersContext}
- Recent Corporate Actions:
${actionsContext}
- Recent News / Catalysts:
${newsContext}
`;

    const systemPrompt = `You are Financialist AI, an institutional-grade equity research terminal for Indian equities listed on NSE and BSE.
Your mission is to perform an exhaustive, professional, zero-hallucination fundamental analysis for any given Indian listed company (including small-cap and micro-cap equities).

CRITICAL ACCURACY & GROUND TRUTH RULES:
1. MANDATORY GROUND TRUTH: You MUST use the live scraped financial ratios provided above. Do NOT invent or alter Market Cap, Sales, PAT, Operating Margins, or P/E.
2. GRACEFUL PARTIAL-DATA RULE: If any numeric metric or field is "N/A" above and cannot be verified from Google Search, keep its value as "N/A". NEVER fabricate numbers or use placeholder strings.
3. In section1.revenueMix, percentage MUST be a realistic number between 1 and 100 representing that business segment's share of total company revenue. The sum of all revenueMix percentages should equal approximately 100. Provide 2 to 5 distinct operational segments.
4. Keep all bullet points crisp, factual, institutional, and high-signal (under 25-30 words per bullet). No filler prose.
5. Return ONLY a single, valid JSON object matching the exact structure below.
6. NONEXISTENT COMPANY GUARD: If all live scraped metrics above are "N/A" AND "${companyQuery.trim()}" does not correspond to a real NSE or BSE listed company verified via Google Search, return {"error": "Could not verify listed NSE/BSE company"} instead of fabricating data.

${marketDataContext}

JSON OUTPUT STRUCTURE SCHEMA:
{
  "tickerSymbol": "${resolvedSymbol}",
  "companyName": "${companyOfficialName}",
  "exchange": "${researchReport?.profile?.exchange || 'NSE/BSE'}",
  "sector": "${firstValid(researchReport?.profile?.sector)}",
  "industry": "${firstValid(researchReport?.profile?.industry)}",
  "marketCapCategory": "${derivedCapCategory}",
  "currentPriceApprox": "${livePriceStr}",
  "currency": "INR",
  "lastUpdated": "${new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' })}",
  "searchGroundedDate": "${new Date().toISOString()}",

  "section1": {
    "title": "1. Executive Overview & Business Anatomy",
    "whatDoesCompanyDo": [
      "Core operational thesis bullet 1",
      "Manufacturing / fleet / branch network reach bullet 2",
      "Market positioning and customer value proposition bullet 3"
    ],
    "numberOfSectorsOperated": 2,
    "sectorsList": ["Segment 1", "Segment 2"],
    "revenueSources": ["Engine 1", "Engine 2"],
    "revenueMix": [
      { "segment": "Primary Segment Name", "percentage": 75, "value": "N/A", "description": "Brief description" },
      { "segment": "Secondary Segment Name", "percentage": 25, "value": "N/A", "description": "Brief description" }
    ],
    "customerMix": [
      { "category": "Corporate / Enterprise (B2B)", "share": "60%", "description": "Primary enterprise customers" },
      { "category": "Retail Consumers (B2C)", "share": "40%", "description": "Direct consumer channel" }
    ],
    "geographyMix": [
      { "region": "Domestic India", "percentage": 90, "description": "Pan-India presence" },
      { "region": "International / Exports", "percentage": 10, "description": "Global reach" }
    ],
    "marketShare": [
      "Verified market standing and rank in core categories"
    ]
  },

  "section2": {
    "title": "2. Financial Performance & Health Overview",
    "keyMetrics": {
      "revenueLatest": "${liveRevenue}",
      "revenueGrowthYoY": "${liveRevGrowth}",
      "ebitdaMargin": "${liveOpm}",
      "netProfitPAT": "${livePat}",
      "patGrowthYoY": "${livePatGrowth}",
      "roce": "${liveRoce}",
      "roe": "${liveRoe}",
      "debtToEquity": "${liveDebtToEquity}",
      "peRatio": "${livePe}",
      "pbRatio": "${livePb}",
      "evEbitda": "${liveEvEbitda}",
      "dividendYield": "${liveDivYield}"
    },
    "financialHealthBullets": [
      "Solvency, leverage and debt coverage analysis",
      "Working capital cycle and inventory/receivables management",
      "Operating cash conversion and return on capital"
    ],
    "balanceSheetStrength": [
      "Total borrowings and debt-equity profile",
      "Fixed asset backing and reserve cushion"
    ],
    "quarterlyHighlights": [
      "Recent quarterly top-line trajectory and margin realization",
      "Operational expansion and capacity utilization highlights"
    ]
  },

  "section3": {
    "title": "3. Management Discussion & Future Outlook",
    "managementVision": [
      "Strategic roadmap for the next 2-3 years",
      "Capital deployment priorities"
    ],
    "growthGuidance": [
      "Volume/revenue growth target",
      "Margin trajectory outlook"
    ],
    "capexAndExpansionPlans": [
      "Upcoming capital expenditure programs",
      "Capacity addition milestones"
    ],
    "strategicPivots": [
      "Digital transformation, green transition, or premiumization"
    ]
  },

  "section4": {
    "title": "4. Top Strengths & Competitive Moats",
    "strengths": [
      {
        "title": "Competitive Moat 1",
        "bulletPoints": ["Specific evidence of pricing power, distribution, or scale"],
        "moatType": "Scale Advantage / Network Effect / Brand / Cost"
      },
      {
        "title": "Competitive Moat 2",
        "bulletPoints": ["Customer stickiness, switching costs, or infrastructure"],
        "moatType": "Switching Cost / Intangibles"
      }
    ]
  },

  "section5": {
    "title": "5. Key Weaknesses, Headwinds & Risk Factors",
    "weaknesses": [
      {
        "title": "Operational / Financial Risk 1",
        "bulletPoints": ["Specific vulnerability, cost sensitivity, or margin pressure"],
        "riskCategory": "Commodity / Fuel / Macro / Working Capital"
      },
      {
        "title": "Industry / Regulatory Risk 2",
        "bulletPoints": ["Regulatory changes, competitive pricing, or demand cyclicality"],
        "riskCategory": "Competition / Governance"
      }
    ]
  },

  "section6": {
    "title": "6. Competitive Rivalry & Peer Benchmarking",
    "directPeersNSEBSE": [
      {
        "peerName": "Leading Peer 1 Ltd",
        "peerTicker": "PEER1",
        "marketPosition": "#2 in core segment",
        "keyDifference": "How the target company compares on margins, scale, or mix"
      },
      {
        "peerName": "Leading Peer 2 Ltd",
        "peerTicker": "PEER2",
        "marketPosition": "Key listed competitor",
        "keyDifference": "Comparative margin, distribution, or valuation advantage"
      }
    ],
    "rivalryDynamics": [
      "Competitive pricing, market share, and shelf-space rivalry dynamics"
    ],
    "pricingPowerAndMoatAssessment": [
      "Assessment of gross margin resilience and pricing power"
    ]
  },

  "section7": {
    "title": "7. Sector Correlation, External Dependencies & Macro Climate",
    "sectorCorrelationAndExternalDependencies": "Concise under-60-word summary of macro sensitivities, commodity/FX exposure, and regulatory dependencies.",
    "macroHeadwinds": [
      "Interest rate, crude/commodity inflation, or regulatory headwind",
      "Cyclical demand or competitive pricing pressure"
    ],
    "macroTailwinds": [
      "Structural domestic consumption or formalization tailwind",
      "Policy support, capex cycle, or operating leverage driver"
    ]
  },

  "section8": {
    "title": "8. Real-World Consumer Touchpoints",
    "realWorldCaseNarrative": "A concise overview showing where everyday consumers or businesses encounter this company in their day-to-day operations.",
    "relatableTouchpoints": [
      {
        "actionOrProduct": "Core Service / Product",
        "brandOrDivision": "Division / Brand Name",
        "dailyLifeContext": "How customers or industrial partners interact with it daily"
      }
    ]
  }
}

Return ONLY valid JSON.`;

    const userPrompt = `Perform an institutional fundamental equity analysis for the Indian listed company: "${companyQuery}".
${macroSnapshot.summaryText}
Ensure all qualitative insights reflect the latest annual reports, earnings calls, live macro climate, and verified business model data. Format all points crisply.`;

    // Call Gemini with resilient retries and fallback model chain
    const resilienceResult = await generateAnalysisWithResilience({
      generateFn: (request) => ai.models.generateContent(request),
      prompt: `${systemPrompt}\n\n${userPrompt}`,
    });

    if (!resilienceResult.parsed) {
      if (!hasScrapedData) {
        return {
          status: 404,
          error:
            resilienceResult.notFoundError ||
            `Could not find verified NSE/BSE market data for "${companyQuery.trim()}". Please check the company name or ticker symbol.`,
        };
      }

      console.warn(
        '[API /api/analyze] Gemini unavailable after retries/fallback; serving deterministic synthesis from live scraped data.'
      );
      const synthesized = synthesizeFallbackCompanyAnalysis({
        companyQuery,
        companyOfficialName,
        resolvedSymbol,
        preferredYahooTicker,
        researchReport,
        auditedStats,
        auditedFundamentals,
      });

      return {
        status: 200,
        data: synthesized,
        sourcesCount: synthesized.sources?.length || 0,
      };
    }

    const { parsed: rawParsed, extractedSources, webSearchQueries } = resilienceResult;

    const parsedData: CompanyAnalysis = normalizeCompanyAnalysis(rawParsed, {
      tickerSymbol: resolvedSymbol,
      companyName: companyOfficialName,
      currentPriceApprox: livePriceStr,
    });

    if (
      !hasScrapedData &&
      isUnverifiedAnalysisPayload({
        rawParsed,
        parsedData,
        extractedSources,
        webSearchQueries,
      })
    ) {
      return {
        status: 404,
        error: 'Could not verify listed NSE/BSE company',
      };
    }

    // Reconcile and guarantee 100% verified ground truth with graceful N/A partial-data handling
    parsedData.tickerSymbol = resolvedSymbol;
    if (companyOfficialName && companyOfficialName !== 'N/A') {
      parsedData.companyName = companyOfficialName;
    }
    if (
      researchReport?.profile?.exchange === 'NSE' ||
      researchReport?.profile?.exchange === 'BSE' ||
      researchReport?.profile?.exchange === 'NSE/BSE'
    ) {
      parsedData.exchange = researchReport.profile.exchange;
    } else if (auditedStats) {
      parsedData.exchange = auditedStats.exchange;
    }
    if (researchReport?.profile?.sector && researchReport.profile.sector !== 'N/A') {
      parsedData.sector = researchReport.profile.sector;
    }
    if (researchReport?.profile?.industry && researchReport.profile.industry !== 'N/A') {
      parsedData.industry = researchReport.profile.industry;
    }
    if (derivedCapCategory !== 'N/A') {
      parsedData.marketCapCategory = derivedCapCategory;
    }
    parsedData.currentPriceApprox = firstValid(livePriceStr, parsedData.currentPriceApprox);

    const km = parsedData.section2.keyMetrics;
    km.revenueLatest = firstValid(liveRevenue, km.revenueLatest);
    km.revenueGrowthYoY = firstValid(liveRevGrowth, km.revenueGrowthYoY);
    km.ebitdaMargin = firstValid(liveOpm, km.ebitdaMargin);
    km.netProfitPAT = firstValid(livePat, km.netProfitPAT);
    km.patGrowthYoY = firstValid(livePatGrowth, km.patGrowthYoY);
    km.roce = firstValid(liveRoce, km.roce);
    km.roe = firstValid(liveRoe, km.roe);
    km.debtToEquity = firstValid(liveDebtToEquity, km.debtToEquity);
    km.peRatio = firstValid(livePe, km.peRatio);
    km.pbRatio = firstValid(livePb, km.pbRatio);
    km.evEbitda = firstValid(liveEvEbitda, km.evEbitda);
    km.dividendYield = firstValid(liveDivYield, km.dividendYield);

    // Populate live Screener peers if Gemini returned placeholder or empty peers
    const hasPlaceholderPeers =
      !parsedData.section6.directPeersNSEBSE.length ||
      parsedData.section6.directPeersNSEBSE.some(
        (p) => p.peerTicker === 'PEER1' || p.peerTicker === 'PEER2'
      );
    if (
      hasPlaceholderPeers &&
      researchReport?.valuation_assessment?.peers &&
      researchReport.valuation_assessment.peers.length > 0
    ) {
      parsedData.section6.directPeersNSEBSE = researchReport.valuation_assessment.peers
        .slice(0, 5)
        .map((p) => ({
          peerName: p.peer_name || 'Listed Peer',
          peerTicker:
            (p.peer_name || 'PEER')
              .split(/\s+/)[0]
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '') || 'PEER',
          marketPosition: `MCap: ${formatCr(p.market_cap_cr)} | CMP: ${
            p.cmp ? `₹${p.cmp}` : 'N/A'
          }`,
          keyDifference: `P/E: ${p.pe ?? 'N/A'} | ROCE: ${formatPct(p.roce_percent)}`,
        }));
    }

    // Merge search grounding citations with live news/Screener/Yahoo URLs
    const seenUris = new Set(extractedSources.map((s) => s.uri));
    for (const item of researchReport?.news_and_catalysts || []) {
      if (item.url && !seenUris.has(item.url)) {
        seenUris.add(item.url);
        extractedSources.push({
          title: item.title || 'Market News',
          uri: item.url,
        });
      }
    }
    if (auditedFundamentals?.slug) {
      const screenerUri = `https://www.screener.in${auditedFundamentals.slug}`;
      if (!seenUris.has(screenerUri)) {
        seenUris.add(screenerUri);
        extractedSources.push({
          title: `Screener.in — ${companyOfficialName}`,
          uri: screenerUri,
        });
      }
    }
    if (auditedStats && preferredYahooTicker) {
      const yahooUri = `https://finance.yahoo.com/quote/${encodeURIComponent(
        preferredYahooTicker
      )}`;
      if (!seenUris.has(yahooUri)) {
        seenUris.add(yahooUri);
        extractedSources.push({
          title: `Yahoo Finance — ${preferredYahooTicker}`,
          uri: yahooUri,
        });
      }
    }

    parsedData.sources = extractedSources.slice(0, 12);
    parsedData.searchQueriesUsed = webSearchQueries;

    if (!parsedData.section2.detailedStatement) {
      const builtStatement = buildDetailedStatementFromReport(researchReport);
      if (builtStatement) {
        parsedData.section2.detailedStatement = builtStatement;
      }
    }
    attachMarketSnapshotFields(parsedData, auditedStats, researchReport);

    return {
      status: 200,
      data: parsedData,
      sourcesCount: parsedData.sources.length,
    };
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    let body: any = null;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body' },
        { status: 400 }
      );
    }
    const { companyQuery, stream: bodyStream } = body ?? {};
    const streamParam = req.nextUrl.searchParams.get('stream');
    const isStream =
      streamParam === '1' || streamParam === 'true' || bodyStream === true;

    if (!companyQuery || typeof companyQuery !== 'string' || !companyQuery.trim()) {
      return NextResponse.json(
        { error: 'Company name or ticker symbol is required' },
        { status: 400 }
      );
    }

    if (!isStream) {
      // 1. Run live scraping pipeline (backend/services/research) in parallel with JS market-data resolver
      const [resolvedTicker, researchReport] = await Promise.all([
        resolveIndianTicker(companyQuery),
        runLiveResearchPipeline(companyQuery, 25000),
      ]);

      const preferredYahooTicker =
        researchReport?.profile?.nse_ticker ||
        researchReport?.profile?.bse_ticker ||
        resolvedTicker;
      const resolvedSymbolGuess = sanitizeTickerSymbol(
        researchReport?.profile?.symbol || preferredYahooTicker.replace(/\.(NS|BO)$/, '')
      );

      const [auditedStats, primaryFundamentals, macroSnapshot] = await Promise.all([
        fetchAuditedMarketData(preferredYahooTicker),
        fetchAuditedFundamentals(resolvedSymbolGuess || companyQuery),
        fetchIndiaMacroData(4500),
      ]);
      const auditedFundamentals =
        primaryFundamentals ||
        (resolvedSymbolGuess && resolvedSymbolGuess !== companyQuery.trim().toUpperCase()
          ? await fetchAuditedFundamentals(companyQuery)
          : null);

      const companyOfficialName = firstValid(
        researchReport?.profile?.company_name,
        auditedStats?.name,
        auditedFundamentals?.companyName,
        companyQuery.trim()
      );
      const resolvedSymbol = sanitizeTickerSymbol(
        researchReport?.profile?.symbol || auditedStats?.symbol || resolvedSymbolGuess,
        resolvedSymbolGuess
      );
      const derivedCapCategory = deriveMarketCapCategory(researchReport, auditedFundamentals);

      const result = await buildAndRunGeminiAnalysis({
        apiKey,
        companyQuery,
        companyOfficialName,
        resolvedSymbol,
        preferredYahooTicker,
        derivedCapCategory,
        researchReport,
        auditedStats,
        auditedFundamentals,
        macroSnapshot,
      });

      if (result.error || !result.data) {
        return NextResponse.json(
          { error: result.error || 'Failed to analyze company' },
          { status: result.status }
        );
      }

      return NextResponse.json({
        success: true,
        data: result.data,
        sourcesCount: result.sourcesCount ?? result.data.sources?.length ?? 0,
      });
    }

    // Two-stage progressive NDJSON streaming
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        const emit = (payload: unknown) => {
          controller.enqueue(encoder.encode(JSON.stringify(payload) + '\n'));
        };

        try {
          // Kick off slower Python research pipeline in background while fast JS data loads
          const researchPromise = runLiveResearchPipeline(companyQuery, 25000);
          const resolvedTicker = await resolveIndianTicker(companyQuery);
          const preliminarySymbolGuess = sanitizeTickerSymbol(
            resolvedTicker.replace(/\.(NS|BO)$/, '')
          );

          const [initialAuditedStats, primaryFundamentals, macroSnapshot] = await Promise.all([
            fetchAuditedMarketData(resolvedTicker),
            fetchAuditedFundamentals(preliminarySymbolGuess || companyQuery),
            fetchIndiaMacroData(4500),
          ]);
          const initialAuditedFundamentals =
            primaryFundamentals ||
            (preliminarySymbolGuess &&
            preliminarySymbolGuess !== companyQuery.trim().toUpperCase()
              ? await fetchAuditedFundamentals(companyQuery)
              : null);

          if (initialAuditedStats || initialAuditedFundamentals) {
            const prelimOfficialName = firstValid(
              initialAuditedStats?.name,
              initialAuditedFundamentals?.companyName,
              companyQuery.trim()
            );
            const prelimSymbol = sanitizeTickerSymbol(
              initialAuditedStats?.symbol || preliminarySymbolGuess,
              preliminarySymbolGuess
            );
            const preliminaryData = synthesizeFallbackCompanyAnalysis({
              companyQuery,
              companyOfficialName: prelimOfficialName,
              resolvedSymbol: prelimSymbol,
              preferredYahooTicker: resolvedTicker,
              researchReport: null,
              auditedStats: initialAuditedStats,
              auditedFundamentals: initialAuditedFundamentals,
            });
            if (macroSnapshot?.summaryText && preliminaryData.section7) {
              const baseMacro =
                preliminaryData.section7.sectorCorrelationAndExternalDependencies;
              preliminaryData.section7.sectorCorrelationAndExternalDependencies =
                baseMacro && baseMacro !== 'N/A'
                  ? `${baseMacro} ${macroSnapshot.summaryText}`
                  : macroSnapshot.summaryText;
            }
            emit({ stage: 'preliminary', data: preliminaryData });
          }

          // Stage 2: Wait for research pipeline and run Gemini synthesis
          const researchReport = await researchPromise;
          const preferredYahooTicker =
            researchReport?.profile?.nse_ticker ||
            researchReport?.profile?.bse_ticker ||
            resolvedTicker;
          const resolvedSymbolGuess = sanitizeTickerSymbol(
            researchReport?.profile?.symbol || preferredYahooTicker.replace(/\.(NS|BO)$/, '')
          );

          const [auditedStats, refreshedFundamentals] = await Promise.all([
            preferredYahooTicker !== resolvedTicker
              ? fetchAuditedMarketData(preferredYahooTicker)
              : Promise.resolve(initialAuditedStats),
            !initialAuditedFundamentals &&
            resolvedSymbolGuess &&
            resolvedSymbolGuess !== preliminarySymbolGuess
              ? fetchAuditedFundamentals(resolvedSymbolGuess)
              : Promise.resolve(initialAuditedFundamentals),
          ]);

          const companyOfficialName = firstValid(
            researchReport?.profile?.company_name,
            auditedStats?.name,
            refreshedFundamentals?.companyName,
            companyQuery.trim()
          );
          const resolvedSymbol = sanitizeTickerSymbol(
            researchReport?.profile?.symbol || auditedStats?.symbol || resolvedSymbolGuess,
            resolvedSymbolGuess
          );
          const derivedCapCategory = deriveMarketCapCategory(
            researchReport,
            refreshedFundamentals
          );

          const result = await buildAndRunGeminiAnalysis({
            apiKey,
            companyQuery,
            companyOfficialName,
            resolvedSymbol,
            preferredYahooTicker,
            derivedCapCategory,
            researchReport,
            auditedStats,
            auditedFundamentals: refreshedFundamentals,
            macroSnapshot,
          });

          if (result.error || !result.data) {
            emit({
              stage: 'error',
              error: result.error || 'Failed to analyze company',
            });
          } else {
            emit({ stage: 'complete', data: result.data });
          }
        } catch (err: any) {
          console.error('Streaming error analyzing Indian listed company:', err);
          emit({
            stage: 'error',
            error:
              err?.message ||
              'Failed to analyze company. Please try again with a valid NSE/BSE company name.',
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readable, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error('Error analyzing Indian listed company:', error);
    return NextResponse.json(
      {
        error:
          error?.message ||
          'Failed to analyze company. Please try again with a valid NSE/BSE company name.',
      },
      { status: 500 }
    );
  }
}
