import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { jsonrepair } from 'jsonrepair';
import { CompanyAnalysis } from '@/lib/types';
import { resolveIndianTicker, fetchAuditedMarketData } from '@/lib/market-data';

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

    const { companyQuery, deepSearch = true } = await req.json();

    if (!companyQuery || typeof companyQuery !== 'string' || !companyQuery.trim()) {
      return NextResponse.json(
        { error: 'Company name or ticker symbol is required' },
        { status: 400 }
      );
    }

    // 1. Resolve exact NSE/BSE ticker and fetch real live audited market numbers
    const resolvedTicker = await resolveIndianTicker(companyQuery);
    const auditedStats = await fetchAuditedMarketData(resolvedTicker);

    const ai = new GoogleGenAI({ apiKey });

    const marketDataContext = auditedStats
      ? `
AUDITED LIVE MARKET DATA FOR ${auditedStats.name} (${auditedStats.symbol} on ${auditedStats.exchange}):
- Real-Time Price (LTP): ₹${auditedStats.price.toFixed(2)}
- Previous Day Close: ₹${auditedStats.previousClose.toFixed(2)}
- 52-Week Range: ₹${auditedStats.fiftyTwoWeekLow.toFixed(2)} - ₹${auditedStats.fiftyTwoWeekHigh.toFixed(2)}
- Day's Trading Range: ₹${auditedStats.dayLow.toFixed(2)} - ₹${auditedStats.dayHigh.toFixed(2)}
- Day's Volume: ${auditedStats.volume.toLocaleString('en-IN')} shares
- Exchange: ${auditedStats.exchange}
`
      : `TARGET COMPANY: ${companyQuery}`;

    const systemPrompt = `You are Financialist AI, an elite equity research terminal specializing in Indian equities listed on NSE and BSE.
Your mission is to perform an exhaustive, institutional-grade fundamental analysis for any given Indian listed company.

CRITICAL GROUND TRUTH RULES:
1. You MUST use real, audited financial figures. Do NOT hallucinate or inflate numbers.
2. Search and verify latest annual filings (FY24, FY25, Q3/Q4 earnings, recent concall transcripts, annual reports).
3. Format financial figures in Indian Rupee notation (₹ Cr, ₹ Lakh, or ₹ per share).
4. Return ONLY a single, valid, well-formed JSON object matching the exact schema below.
5. Keep all bullet points concise, high-signal, and factual (under 25-35 words per bullet).

${marketDataContext}

JSON OUTPUT STRUCTURE SCHEMA:
{
  "tickerSymbol": "${auditedStats ? auditedStats.symbol : 'TICKER'}",
  "companyName": "${auditedStats ? auditedStats.name : 'Company Name'}",
  "exchange": "NSE & BSE",
  "sector": "Sector Name",
  "industry": "Industry Name",
  "marketCapCategory": "Large Cap / Mid Cap / Small Cap",
  "currentPriceApprox": "₹${auditedStats ? auditedStats.price.toFixed(2) : '0.00'} (NSE Live)",
  "lastUpdated": "${new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })}",

  "section1": {
    "title": "1. Executive Overview & Business Anatomy",
    "whatDoesCompanyDo": [
      "Key bullet 1 on core operational engine",
      "Key bullet 2 on manufacturing & product reach",
      "Key bullet 3 on market positioning"
    ],
    "numberOfSectorsOperated": 4,
    "sectorsList": ["Segment A", "Segment B", "Segment C", "Segment D"],
    "whereDoesRevenueComeFrom": "Concise summary of revenue engines",
    "revenueMix": [
      { "segment": "Core Segment", "percentage": "45.0%", "value": "₹..." },
      { "segment": "Growth Segment", "percentage": "30.0%", "value": "₹..." }
    ],
    "customerMix": [
      { "category": "Retail Consumers (B2C)", "share": "70%" },
      { "category": "Enterprise & Institutional (B2B)", "share": "30%" }
    ],
    "geographyMix": [
      { "region": "Domestic India", "percentage": "85%" },
      { "region": "Global Exports", "percentage": "15%" }
    ],
    "marketShareEstimates": [
      "Market position in key product categories"
    ]
  },

  "section2": {
    "title": "2. Financial Performance & Health Overview",
    "keyMetrics": {
      "revenueLatest": "₹... Cr",
      "revenueGrowthYoY": "+...%",
      "ebitdaMargin": "...%",
      "netProfitPAT": "₹... Cr",
      "patGrowthYoY": "+...%",
      "roce": "...%",
      "roe": "...%",
      "debtToEquity": "... / 0.00 (Zero Debt)",
      "peRatio": "...x",
      "pbRatio": "...x",
      "evEbitda": "...x",
      "dividendYield": "...%"
    },
    "detailedStatement": {
      "periods": ["FY22", "FY23", "FY24", "LTM / FY25 (E)"],
      "revenue": { "line": "Gross Revenue", "values": ["₹...", "₹...", "₹...", "₹..."], "yoyGrowth": "+...%", "pctOfRev": "100.0%" },
      "cogs": { "line": "Cost of Goods Sold (COGS)", "values": ["₹...", "₹...", "₹...", "₹..."], "yoyGrowth": "+...%", "pctOfRev": "...%", "note": "Direct raw materials & input expenses" },
      "grossProfit": { "line": "Gross Profit (GP)", "values": ["₹...", "₹...", "₹...", "₹..."], "margin": "...% GP Margin", "yoyGrowth": "+...%" },
      "opex": { "line": "Operating & Admin Opex", "values": ["₹...", "₹...", "₹...", "₹..."], "yoyGrowth": "+...%", "pctOfRev": "...%" },
      "ebitda": { "line": "Operating EBITDA", "values": ["₹...", "₹...", "₹...", "₹..."], "margin": "...% EBITDA Margin", "yoyGrowth": "+...%" },
      "depreciation": { "line": "Depreciation & Amortization (D&A)", "values": ["₹...", "₹...", "₹...", "₹..."], "pctOfRev": "...%" },
      "ebit": { "line": "Operating Profit (EBIT)", "values": ["₹...", "₹...", "₹...", "₹..."], "margin": "...% EBIT Margin", "yoyGrowth": "+...%" },
      "financeCosts": { "line": "Finance Costs", "values": ["₹...", "₹...", "₹...", "₹..."], "note": "..." },
      "otherIncome": { "line": "Other Income & Treasury", "values": ["₹...", "₹...", "₹...", "₹..."] },
      "pbt": { "line": "Profit Before Tax (PBT)", "values": ["₹...", "₹...", "₹...", "₹..."], "margin": "...% PBT Margin", "yoyGrowth": "+...%" },
      "taxExpense": { "line": "Tax Expense", "values": ["₹...", "₹...", "₹...", "₹..."], "effectiveTaxRate": "25.1%" },
      "pat": { "line": "Net Profit (PAT)", "values": ["₹...", "₹...", "₹...", "₹..."], "margin": "...% PAT Margin", "yoyGrowth": "+...%" },
      "eps": { "line": "Diluted EPS (₹ / share)", "values": ["₹...", "₹...", "₹...", "₹..."], "yoyGrowth": "+...%" },
      "cfo": { "line": "Cash Flow from Operations (CFO)", "values": ["₹...", "₹...", "₹...", "₹..."], "cashConversionRate": "...% Cash Conversion" },
      "capex": { "line": "Capital Expenditure (Capex)", "values": ["₹...", "₹...", "₹...", "₹..."], "reinvestmentRate": "...% of Rev" },
      "fcff": { "line": "Free Cash Flow to Firm (FCFF)", "values": ["₹...", "₹...", "₹...", "₹..."], "margin": "...% FCF Margin", "formula": "CFO + Interest*(1-t) - Capex" },
      "fcfe": { "line": "Free Cash Flow to Equity (FCFE)", "values": ["₹...", "₹...", "₹...", "₹..."], "margin": "...% Payout", "formula": "CFO - Capex + Net Debt" }
    },
    "financialHealthBullets": [
      "Key bullet on solvency, cash reserves, and debt levels",
      "Key bullet on return ratios (ROCE / ROE)",
      "Key bullet on cash flow generation"
    ],
    "balanceSheetStrength": [
      "Key point on balance sheet robustness",
      "Key point on working capital cycle"
    ],
    "quarterlyHighlights": [
      "Recent quarterly performance and margin trend",
      "Segmental performance insights"
    ]
  },

  "section3": {
    "title": "3. Management Discussion & Future Outlook",
    "managementVision": [
      "Strategic roadmap and core focus areas",
      "Long term value creation"
    ],
    "growthGuidance": [
      "Targeted growth metrics",
      "Capacity additions or expansions"
    ],
    "capexAndExpansionPlans": [
      "Upcoming capital expenditure projects",
      "Timeline and outlay"
    ],
    "strategicPivots": [
      "Strategic shifts, de-mergers or new verticals"
    ]
  },

  "section4": {
    "title": "4. Top Strengths & Competitive Moats",
    "strengths": [
      {
        "title": "Moat / Strength 1",
        "bulletPoints": ["Point 1", "Point 2"],
        "moatType": "Distribution / Brand / Cost Advantage / Scale"
      },
      {
        "title": "Moat / Strength 2",
        "bulletPoints": ["Point 1", "Point 2"],
        "moatType": "Brand"
      }
    ]
  },

  "section5": {
    "title": "5. Top Weaknesses & Vulnerabilities",
    "weaknesses": [
      {
        "title": "Vulnerability 1",
        "bulletPoints": ["Point 1", "Point 2"],
        "riskCategory": "Margin Pressure / Regulatory / Cyclicality"
      }
    ]
  },

  "section6": {
    "title": "6. Competitive Rivalry & Peer Benchmarking",
    "directPeersNSEBSE": [
      {
        "peerName": "Competitor 1",
        "peerTicker": "TICKER1",
        "marketPosition": "Market standing",
        "keyDifference": "Key differentiator"
      }
    ],
    "rivalryDynamics": ["Competitive dynamic 1", "Competitive dynamic 2"],
    "pricingPowerAndMoatAssessment": ["Pricing power bullet 1"]
  },

  "section7": {
    "title": "7. Sector Correlation & Macro Dynamics",
    "sectorCorrelationAndExternalDependencies": "Summary under 60 words on macroeconomic and regulatory dependencies.",
    "macroHeadwinds": ["Headwind 1", "Headwind 2"],
    "macroTailwinds": ["Tailwind 1", "Tailwind 2"]
  },

  "section8": {
    "title": "8. Real-World Consumer Touchpoints",
    "realWorldCaseNarrative": "Narrative under 100 words showing consumer or B2B presence in daily life.",
    "relatableTouchpoints": [
      {
        "actionOrProduct": "Product / Service",
        "brandOrDivision": "Brand Name",
        "dailyLifeContext": "How consumers or businesses interact with it"
      }
    ]
  }
}

Return ONLY valid JSON. Do not include markdown preamble.`;

    const userPrompt = `Perform a comprehensive, latest-data grounded 8-section fundamental equity analysis for the Indian listed company: "${companyQuery}".
Look up the latest annual filings, recent quarterly earnings reports (FY24-FY26), BSE/NSE announcements, and credible financial research. Ensure the data is up-to-date and formatted in short easy-to-read bullet points across all 8 mandatory sections.`;

    // Call Gemini with search grounding
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }
      ],
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.1,
      },
    });

    const responseText = response.text || '';
    
    // Extract search grounding metadata if available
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

    // Repair and parse JSON safely using jsonrepair
    const parsedData: CompanyAnalysis = safeParseAnalysisJson(responseText);

    // Reconcile and guarantee 0% hallucination on live market numbers
    if (auditedStats) {
      parsedData.tickerSymbol = auditedStats.symbol;
      parsedData.currentPriceApprox = `₹${auditedStats.price.toFixed(2)} (${auditedStats.exchange} Live)`;
      parsedData.exchange = 'NSE/BSE';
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
        error: error?.message || 'Failed to analyze company. Please try again with a valid NSE/BSE company name.',
      },
      { status: 500 }
    );
  }
}
