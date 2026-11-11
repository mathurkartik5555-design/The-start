import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { jsonrepair } from 'jsonrepair';
import { CompanyAnalysis } from '@/lib/types';
import {
  resolveIndianTicker,
  fetchAuditedMarketData,
  fetchAuditedFundamentals,
} from '@/lib/market-data';

const apiKey = process.env.GEMINI_API_KEY;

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

    // 1. Fetch real live audited market numbers from NSE/BSE and verified fundamentals from Screener.in
    const resolvedTicker = await resolveIndianTicker(companyQuery);
    const [auditedStats, auditedFundamentals] = await Promise.all([
      fetchAuditedMarketData(resolvedTicker),
      fetchAuditedFundamentals(companyQuery),
    ]);

    const ai = new GoogleGenAI({ apiKey });

    const companyOfficialName =
      auditedStats?.name || auditedFundamentals?.companyName || companyQuery;
    const resolvedSymbol = auditedStats?.symbol || resolvedTicker.replace(/\.(NS|BO)$/, '');

    const marketDataContext = `
AUDITED PUBLIC REGISTRY & MARKET DATA FOR ${companyOfficialName} (${resolvedSymbol}):
- Live Share Price: ${
      auditedStats
        ? `₹${auditedStats.price.toFixed(2)} (${auditedStats.exchange} Live)`
        : auditedFundamentals?.currentPrice || 'Live'
    }
- 52-Week Range: ${
      auditedStats
        ? `₹${auditedStats.fiftyTwoWeekLow.toFixed(2)} - ₹${auditedStats.fiftyTwoWeekHigh.toFixed(2)}`
        : auditedFundamentals?.highLow || 'N/A'
    }
- Verified Market Cap: ${auditedFundamentals?.marketCap || 'Audited'}
- Audited LTM Gross Revenue: ${auditedFundamentals?.salesLatest || 'Audited Annual'}
- Audited LTM Net Profit (PAT): ${auditedFundamentals?.netProfitLatest || 'Audited Annual'}
- Audited Operating Margin (OPM): ${auditedFundamentals?.opm || 'Audited'}
- Stock P/E Ratio: ${auditedFundamentals?.peRatio || 'Audited'}
- ROCE: ${auditedFundamentals?.roce || 'Audited'}
- ROE: ${auditedFundamentals?.roe || 'Audited'}
- Debt to Equity: ${auditedFundamentals?.debtToEquity || 'Audited'}
- Total Borrowings: ${auditedFundamentals?.borrowings || 'Audited'}
- Total Net Worth: ${auditedFundamentals?.netWorth || 'Audited'}
- Dividend Yield: ${auditedFundamentals?.dividendYield || 'N/A'}
`;

    const systemPrompt = `You are Financialist AI, an institutional-grade equity research terminal for Indian equities listed on NSE and BSE.
Your mission is to perform an exhaustive, professional, zero-hallucination fundamental analysis for any given Indian listed company.

CRITICAL ACCURACY & GROUND TRUTH RULES:
1. MANDATORY GROUND TRUTH: You MUST use the audited financial ratios provided above. Do NOT invent or alter Market Cap, Sales, PAT, Operating Margins, or P/E.
2. In section1.revenueMix, percentage MUST be a realistic number between 1 and 100 representing that business segment's share of total company revenue. The sum of all revenueMix percentages should equal approximately 100. Provide 2 to 5 distinct operational segments.
3. Keep all bullet points crisp, factual, institutional, and high-signal (under 25-30 words per bullet). No filler prose.
4. Return ONLY a single, valid JSON object matching the exact structure below.

${marketDataContext}

JSON OUTPUT STRUCTURE SCHEMA:
{
  "tickerSymbol": "${resolvedSymbol}",
  "companyName": "${companyOfficialName}",
  "exchange": "NSE/BSE",
  "sector": "Sector (e.g. Consumer Goods, Logistics, Financials)",
  "industry": "Industry (e.g. Surface Logistics, Private Banking)",
  "marketCapCategory": "Large Cap / Mid Cap / Small Cap",
  "currentPriceApprox": "${
    auditedStats
      ? `₹${auditedStats.price.toFixed(2)} (${auditedStats.exchange} Live)`
      : auditedFundamentals?.currentPrice || 'Live'
  }",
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
      { "segment": "Primary Segment Name", "percentage": 75, "value": "₹...", "description": "Brief description" },
      { "segment": "Secondary Segment Name", "percentage": 25, "value": "₹...", "description": "Brief description" }
    ],
    "customerMix": [
      { "category": "Corporate / Enterprise (B2B)", "share": "60%", "description": "..." },
      { "category": "Retail Consumers (B2C)", "share": "40%", "description": "..." }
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
      "revenueLatest": "${auditedFundamentals?.salesLatest || '₹... Cr'}",
      "revenueGrowthYoY": "${auditedFundamentals?.salesGrowth || '+...%'}",
      "ebitdaMargin": "${auditedFundamentals?.opm || '...%'}",
      "netProfitPAT": "${auditedFundamentals?.netProfitLatest || '₹... Cr'}",
      "patGrowthYoY": "+...%",
      "roce": "${auditedFundamentals?.roce || '...%'}",
      "roe": "${auditedFundamentals?.roe || '...%'}",
      "debtToEquity": "${auditedFundamentals?.debtToEquity || '0.00'}",
      "peRatio": "${auditedFundamentals?.peRatio || '...x'}",
      "pbRatio": "${auditedFundamentals?.bookValue ? `${auditedFundamentals.bookValue} BV` : '...x'}",
      "dividendYield": "${auditedFundamentals?.dividendYield || '—'}"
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
    "title": "6. Industry Landscape & Peer Benchmarking",
    "industryTailwinds": [
      "Structural macro drivers supporting long-term industry growth"
    ],
    "peerGroup": [
      {
        "ticker": "PEER1",
        "name": "Leading Peer 1",
        "marketCap": "₹... Cr",
        "peRatio": "...x",
        "roce": "...%",
        "relativeAdvantage": "How the target company compares"
      },
      {
        "ticker": "PEER2",
        "name": "Leading Peer 2",
        "marketCap": "₹... Cr",
        "peRatio": "...x",
        "roce": "...%",
        "relativeAdvantage": "Comparative margin or reach"
      }
    ]
  },

  "section7": {
    "title": "7. Governance, Forensic Red Flags & Macro Vulnerabilities",
    "safetyScore": 82,
    "promoterHolding": "60.5%",
    "promoterPledge": "0.0% (Clean)",
    "institutionalHolding": "24.5%",
    "institutionalHoldingDelta": "Increasing",
    "auditOpinion": "Unqualified Clean Audit",
    "forensicChecklist": [
      { "check": "Related Party Transactions", "status": "Low Risk / Clean", "details": "Normal commercial course" },
      { "check": "Contingent Liabilities", "status": "Moderate", "details": "Tax disputes within normal range" },
      { "check": "Promoter Pledging", "status": "Clean", "details": "Zero promoter shares pledged" }
    ],
    "macroVulnerabilities": [
      "Interest rate and crude/inflation sensitivity",
      "Domestic GDP and credit growth cycle dependency"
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

    // Parse JSON safely using jsonrepair
    const parsedData: CompanyAnalysis = safeParseAnalysisJson(responseText);

    // Reconcile and guarantee 100% verified ground truth
    if (auditedStats) {
      parsedData.tickerSymbol = auditedStats.symbol;
      parsedData.currentPriceApprox = `₹${auditedStats.price.toFixed(2)} (${auditedStats.exchange} Live)`;
      parsedData.exchange = 'NSE/BSE';
    }

    if (auditedFundamentals) {
      if (auditedFundamentals.companyName && !parsedData.companyName) {
        parsedData.companyName = auditedFundamentals.companyName;
      }
      if (auditedFundamentals.salesLatest) {
        parsedData.section2.keyMetrics.revenueLatest = auditedFundamentals.salesLatest;
      }
      if (auditedFundamentals.netProfitLatest) {
        parsedData.section2.keyMetrics.netProfitPAT = auditedFundamentals.netProfitLatest;
      }
      if (auditedFundamentals.opm) {
        parsedData.section2.keyMetrics.ebitdaMargin = auditedFundamentals.opm;
      }
      if (auditedFundamentals.peRatio) {
        parsedData.section2.keyMetrics.peRatio = auditedFundamentals.peRatio;
      }
      if (auditedFundamentals.roce) {
        parsedData.section2.keyMetrics.roce = auditedFundamentals.roce;
      }
      if (auditedFundamentals.roe) {
        parsedData.section2.keyMetrics.roe = auditedFundamentals.roe;
      }
      if (auditedFundamentals.debtToEquity) {
        parsedData.section2.keyMetrics.debtToEquity = auditedFundamentals.debtToEquity;
      }
      if (auditedFundamentals.dividendYield) {
        parsedData.section2.keyMetrics.dividendYield = auditedFundamentals.dividendYield;
      }
    }

    // Attach search metadata
    parsedData.sources = extractedSources.slice(0, 10);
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
