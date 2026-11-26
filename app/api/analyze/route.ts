import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { GoogleGenAI } from '@google/genai';
import { jsonrepair } from 'jsonrepair';
import { CompanyAnalysis } from '@/lib/types';
import { normalizeCompanyAnalysis, sanitizeTickerSymbol } from '@/lib/normalize-analysis';
import {
  resolveIndianTicker,
  fetchAuditedMarketData,
  fetchAuditedFundamentals,
} from '@/lib/market-data';

const apiKey = process.env.GEMINI_API_KEY;

interface PythonResearchReport {
  metadata?: {
    query?: string;
    resolved_ticker?: string;
    bse_scrip_code?: string | null;
    bse_scrip_id?: string | null;
    exchange?: string;
  };
  profile?: {
    company_name?: string;
    symbol?: string;
    nse_ticker?: string | null;
    bse_ticker?: string | null;
    bse_scrip_code?: string | null;
    exchange?: string;
    sector?: string;
    industry?: string;
    market_cap_category?: 'Large Cap' | 'Mid Cap' | 'Small Cap' | 'Micro Cap' | 'N/A';
    description?: string;
  };
  market_data?: {
    current_price?: number | null;
    fifty_two_week_high?: number | null;
    fifty_two_week_low?: number | null;
    change_percent?: number | null;
    volume?: number | null;
  };
  fundamentals?: {
    market_cap_cr?: number | null;
    pe_ratio?: number | null;
    pb_ratio?: number | null;
    book_value_rs?: number | null;
    dividend_yield_percent?: number | null;
    roce_percent?: number | null;
    roe_percent?: number | null;
    debt_to_equity?: number | null;
    borrowings_cr?: number | null;
    net_worth_cr?: number | null;
  };
  financials?: {
    revenue_latest_cr?: number | null;
    revenue_growth_yoy_percent?: number | null;
    opm_percent?: number | null;
    pat_latest_cr?: number | null;
    pat_growth_yoy_percent?: number | null;
    cfo_latest_cr?: number | null;
    capex_latest_cr?: number | null;
    free_cash_flow_cr?: number | null;
  };
  valuation?: {
    verdict?: string;
    summary?: string;
    ev_ebitda?: number | null;
    peers?: Array<{
      peer_name?: string;
      cmp?: number | null;
      pe?: number | null;
      market_cap_cr?: number | null;
      roce_percent?: number | null;
    }>;
  };
  shareholding?: {
    promoter_percent?: number | null;
    fii_percent?: number | null;
    dii_percent?: number | null;
    public_percent?: number | null;
    pledged_percent?: number | null;
  };
  filings?: Array<{
    title?: string;
    date?: string;
    category?: string;
    url?: string | null;
  }>;
  news?: Array<{
    title?: string;
    source?: string;
    published_at?: string;
    url?: string | null;
  }>;
}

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

function formatCr(val: number | null | undefined): string {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`;
  }
  return 'N/A';
}

function formatPct(val: number | null | undefined): string {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `${val.toFixed(2)}%`;
  }
  return 'N/A';
}

function formatSignedPct(val: number | null | undefined): string {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `${val >= 0 ? '+' : ''}${val.toFixed(2)}%`;
  }
  return 'N/A';
}

function formatRatio(val: number | null | undefined, suffix: string = ''): string {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return `${val.toFixed(2)}${suffix}`;
  }
  return 'N/A';
}

function firstValid(...vals: Array<string | null | undefined>): string {
  for (const v of vals) {
    if (typeof v !== 'string') continue;
    const t = v.trim();
    if (
      !t ||
      t === 'N/A' ||
      t === '—' ||
      t === '-' ||
      t === 'Live' ||
      t === 'Audited' ||
      t === 'Audited Annual' ||
      t.includes('...')
    ) {
      continue;
    }
    return t;
  }
  return 'N/A';
}

function safeParseAnalysisJson(rawText: string): CompanyAnalysis {
  let cleaned = rawText.trim();

  // Strip markdown code fences if present
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }

  // Extract from first '{' to last '}'
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.substring(firstBrace, lastBrace + 1);
  }

  try {
    return JSON.parse(cleaned);
  } catch (e1) {
    console.warn('Direct JSON.parse failed, running jsonrepair algorithm...');
    const repaired = jsonrepair(cleaned);
    return JSON.parse(repaired);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!apiKey) {
      return NextResponse.json(
        {
          error: 'GEMINI_API_KEY is not configured in server environment (.env)',
        },
        { status: 500 }
      );
    }

    const { companyQuery } = await req.json();

    if (!companyQuery || typeof companyQuery !== 'string' || !companyQuery.trim()) {
      return NextResponse.json(
        { error: 'Company name or ticker symbol is required' },
        { status: 400 }
      );
    }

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

    const [auditedStats, primaryFundamentals] = await Promise.all([
      fetchAuditedMarketData(preferredYahooTicker),
      fetchAuditedFundamentals(resolvedSymbolGuess || companyQuery),
    ]);
    const auditedFundamentals =
      primaryFundamentals ||
      (resolvedSymbolGuess && resolvedSymbolGuess !== companyQuery.trim().toUpperCase()
        ? await fetchAuditedFundamentals(companyQuery)
        : null);

    const ai = new GoogleGenAI({ apiKey });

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
        ? parseFloat(auditedFundamentals.currentPrice.replace(/[^0-9.]/g, ''))
        : NaN);
    const bookValNum =
      researchReport?.fundamentals?.book_value_rs ??
      (auditedFundamentals?.bookValue
        ? parseFloat(auditedFundamentals.bookValue.replace(/[^0-9.]/g, ''))
        : NaN);
    const computedPbRatio =
      typeof researchReport?.fundamentals?.pb_ratio === 'number' &&
      Number.isFinite(researchReport.fundamentals.pb_ratio)
        ? researchReport.fundamentals.pb_ratio.toFixed(2)
        : Number.isFinite(livePriceNum) && Number.isFinite(bookValNum) && bookValNum > 0
        ? (livePriceNum / bookValNum).toFixed(2)
        : undefined;

    const liveMarketCap = firstValid(
      formatCr(researchReport?.fundamentals?.market_cap_cr),
      auditedFundamentals?.marketCap
    );
    const liveRevenue = firstValid(
      formatCr(researchReport?.financials?.revenue_latest_cr),
      auditedFundamentals?.salesLatest
    );
    const liveRevGrowth = firstValid(
      formatSignedPct(researchReport?.financials?.revenue_growth_yoy_percent),
      auditedFundamentals?.salesGrowth
    );
    const liveOpm = firstValid(
      formatPct(researchReport?.financials?.opm_percent),
      auditedFundamentals?.opm
    );
    const livePat = firstValid(
      formatCr(researchReport?.financials?.pat_latest_cr),
      auditedFundamentals?.netProfitLatest
    );
    const livePatGrowth = firstValid(
      formatSignedPct(researchReport?.financials?.pat_growth_yoy_percent)
    );
    const livePe = firstValid(
      formatRatio(researchReport?.fundamentals?.pe_ratio),
      auditedFundamentals?.peRatio
    );
    const livePb = firstValid(computedPbRatio);
    const liveEvEbitda = firstValid(formatRatio(researchReport?.valuation?.ev_ebitda));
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
    const liveCfo = formatCr(researchReport?.financials?.cfo_latest_cr);
    const liveFcf = formatCr(researchReport?.financials?.free_cash_flow_cr);

    const peersContext =
      researchReport?.valuation?.peers && researchReport.valuation.peers.length > 0
        ? researchReport.valuation.peers
            .slice(0, 5)
            .map(
              (p) =>
                `  * ${p.peer_name || 'Peer'} (CMP: ${p.cmp ? `₹${p.cmp}` : 'N/A'}, P/E: ${
                  p.pe ?? 'N/A'
                }, MCap: ${formatCr(p.market_cap_cr)}, ROCE: ${formatPct(p.roce_percent)})`
            )
            .join('\n')
        : '  * N/A';

    const shareholdingContext = researchReport?.shareholding
      ? `Promoter: ${formatPct(researchReport.shareholding.promoter_percent)}, FII: ${formatPct(
          researchReport.shareholding.fii_percent
        )}, DII: ${formatPct(researchReport.shareholding.dii_percent)}, Public: ${formatPct(
          researchReport.shareholding.public_percent
        )}, Pledged: ${formatPct(researchReport.shareholding.pledged_percent)}`
      : 'N/A';

    const newsContext =
      researchReport?.news && researchReport.news.length > 0
        ? researchReport.news
            .slice(0, 4)
            .map((n) => `  * ${n.title || 'News'} (${n.source || 'Media'})`)
            .join('\n')
        : '  * N/A';

    const marketDataContext = `
AUDITED PUBLIC REGISTRY & LIVE SCRAPED MARKET DATA FOR ${companyOfficialName} (${resolvedSymbol}):
- Exchange: ${researchReport?.profile?.exchange || 'NSE/BSE'}
- Sector / Industry: ${firstValid(researchReport?.profile?.sector)} / ${firstValid(
      researchReport?.profile?.industry
    )}
- Market Cap Category: ${firstValid(researchReport?.profile?.market_cap_category)}
- Live Share Price: ${livePriceStr}
- 52-Week Range: ${fiftyTwoWeekRange}
- Verified Market Cap: ${liveMarketCap}
- Audited LTM Gross Revenue: ${liveRevenue} (YoY: ${liveRevGrowth})
- Audited LTM Net Profit (PAT): ${livePat} (YoY: ${livePatGrowth})
- Audited Operating Margin (OPM): ${liveOpm}
- Stock P/E Ratio: ${livePe}
- Price-to-Book (P/B): ${livePb}
- EV/EBITDA: ${liveEvEbitda}
- ROCE: ${liveRoce}
- ROE: ${liveRoe}
- Debt to Equity: ${liveDebtToEquity}
- Total Borrowings: ${liveBorrowings}
- Total Net Worth: ${liveNetWorth}
- Dividend Yield: ${liveDivYield}
- Operating Cash Flow (CFO): ${liveCfo} | Free Cash Flow (FCF): ${liveFcf}
- Shareholding Pattern: ${shareholdingContext}
- Business Description: ${firstValid(
      researchReport?.profile?.description,
      auditedFundamentals?.aboutText
    )}
- Live Screener Peers:
${peersContext}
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

${marketDataContext}

JSON OUTPUT STRUCTURE SCHEMA:
{
  "tickerSymbol": "${resolvedSymbol}",
  "companyName": "${companyOfficialName}",
  "exchange": "${researchReport?.profile?.exchange || 'NSE/BSE'}",
  "sector": "${firstValid(researchReport?.profile?.sector)}",
  "industry": "${firstValid(researchReport?.profile?.industry)}",
  "marketCapCategory": "${firstValid(researchReport?.profile?.market_cap_category)}",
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
Ensure all qualitative insights reflect the latest annual reports, earnings calls, and verified business model data. Format all points crisply.`;

    // Call Gemini with Google Search tool enabled
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.1,
      },
    });

    const responseText = response.text || '';

    // Extract search grounding citations
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const webSearchQueries = response.candidates?.[0]?.groundingMetadata?.webSearchQueries || [];

    const extractedSources: { title: string; uri: string }[] = [];
    if (Array.isArray(groundingChunks)) {
      groundingChunks.forEach((chunk: any) => {
        if (chunk.web?.uri && chunk.web?.title) {
          extractedSources.push({
            title: chunk.web.title,
            uri: chunk.web.uri,
          });
        }
      });
    }

    // Parse JSON safely using jsonrepair and normalize schema to match CompanyAnalysis
    const rawParsed = safeParseAnalysisJson(responseText);
    const parsedData: CompanyAnalysis = normalizeCompanyAnalysis(rawParsed, {
      tickerSymbol: resolvedSymbol,
      companyName: companyOfficialName,
      currentPriceApprox: livePriceStr,
    });

    // Reconcile and guarantee 100% verified ground truth with graceful N/A partial-data handling
    parsedData.tickerSymbol = resolvedSymbol;
    if (companyOfficialName && companyOfficialName !== 'N/A') {
      parsedData.companyName = companyOfficialName;
    }
    if (researchReport?.profile?.exchange === 'NSE' || researchReport?.profile?.exchange === 'BSE' || researchReport?.profile?.exchange === 'NSE/BSE') {
      parsedData.exchange = researchReport.profile.exchange;
    } else if (auditedStats) {
      parsedData.exchange = 'NSE/BSE';
    }
    if (researchReport?.profile?.sector && researchReport.profile.sector !== 'N/A') {
      parsedData.sector = researchReport.profile.sector;
    }
    if (researchReport?.profile?.industry && researchReport.profile.industry !== 'N/A') {
      parsedData.industry = researchReport.profile.industry;
    }
    const capCat = researchReport?.profile?.market_cap_category;
    if (capCat && capCat !== 'N/A') {
      parsedData.marketCapCategory = capCat;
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
      parsedData.section6.directPeersNSEBSE.some((p) => p.peerTicker === 'PEER1' || p.peerTicker === 'PEER2');
    if (hasPlaceholderPeers && researchReport?.valuation?.peers && researchReport.valuation.peers.length > 0) {
      parsedData.section6.directPeersNSEBSE = researchReport.valuation.peers.slice(0, 5).map((p) => ({
        peerName: p.peer_name || 'Listed Peer',
        peerTicker: (p.peer_name || 'PEER').split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') || 'PEER',
        marketPosition: `MCap: ${formatCr(p.market_cap_cr)} | CMP: ${p.cmp ? `₹${p.cmp}` : 'N/A'}`,
        keyDifference: `P/E: ${p.pe ?? 'N/A'} | ROCE: ${formatPct(p.roce_percent)}`,
      }));
    }

    // Merge search grounding citations with live news/filings URLs
    const seenUris = new Set(extractedSources.map((s) => s.uri));
    for (const item of [...(researchReport?.news || []), ...(researchReport?.filings || [])]) {
      if (item.url && !seenUris.has(item.url)) {
        seenUris.add(item.url);
        extractedSources.push({
          title: item.title || 'Market Filing / News',
          uri: item.url,
        });
      }
    }

    parsedData.sources = extractedSources.slice(0, 12);
    parsedData.searchQueriesUsed = webSearchQueries;

    return NextResponse.json({
      success: true,
      data: parsedData,
      sourcesCount: extractedSources.length,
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
