import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { jsonrepair } from 'jsonrepair';
import { CompanyAnalysis } from '@/lib/types';
import { resolveIndianTicker, fetchAuditedMarketData } from '@/lib/market-data';

const apiKey = process.env.GEMINI_API_KEY;

function safeParseAnalysisJson(rawText: string): CompanyAnalysis {
  let cleaned = rawText.trim();

  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/```\s*$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/```\s*$/, '');
  }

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
        { error: 'GEMINI_API_KEY is not configured in server environment (.env)' },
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
`;

    const userPrompt = `Perform a comprehensive, latest-data grounded 8-section fundamental equity analysis for the Indian listed company: "${companyQuery}".
Look up the latest annual filings, recent quarterly earnings reports (FY24-FY26), BSE/NSE announcements, and credible financial research. Ensure the data is up-to-date and formatted in short easy-to-read bullet points across all 8 mandatory sections.`;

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

    const parsedData: CompanyAnalysis = safeParseAnalysisJson(responseText);

    if (auditedStats) {
      parsedData.tickerSymbol = auditedStats.symbol;
      parsedData.currentPriceApprox = `₹${auditedStats.price.toFixed(2)} (${auditedStats.exchange} Live)`;
      parsedData.exchange = 'NSE/BSE';
    }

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
